-- The only ways to create an order or change its status.
--
-- Errors are raised with a code from docs/API.md as the message, so the server
-- can translate them. Every function locks the order first and then the sizes
-- in id order, so two calls can never wait for each other.

-- Helpers ------------------------------------------------------------------

create function private.require_staff()
returns uuid
language plpgsql stable
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception using message = 'unauthorised';
  end if;
  return (select auth.uid());
end;
$$;

create function private.is_allowed_move(
  p_from public.order_status,
  p_to public.order_status,
  p_method public.payment_method
)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case
    when p_to = 'cancelled' then p_from not in ('delivered', 'cancelled')
    when p_from = 'new' then
      p_to = 'confirmed' and p_method = 'cash_on_delivery'
    when p_from = 'awaiting_quote' then p_to = 'awaiting_payment'
    when p_from = 'awaiting_payment' then p_to = 'payment_review'
    when p_from = 'payment_review' then p_to in ('confirmed', 'awaiting_payment')
    when p_from = 'confirmed' then p_to = 'preparing'
    when p_from = 'preparing' then p_to = 'out_for_delivery'
    when p_from = 'out_for_delivery' then p_to = 'delivered'
    else false
  end;
$$;

create function private.lock_order(p_order_id uuid)
returns public.orders
language plpgsql
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using message = 'not_found';
  end if;
  return v_order;
end;
$$;

create function private.change_status(
  p_order public.orders,
  p_to public.order_status,
  p_type public.order_event_type,
  p_actor uuid default null,
  p_note text default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_allowed_move(p_order.status, p_to, p_order.payment_method)
  then
    raise exception using message = 'invalid_transition',
      detail = format('%s to %s', p_order.status, p_to);
  end if;
  update public.orders set status = p_to where id = p_order.id;
  insert into public.order_events
    (order_id, type, from_status, to_status, actor_id, note)
  values (p_order.id, p_type, p_order.status, p_to, p_actor, p_note);
end;
$$;

create function private.queue_clinic_email(
  p_order public.orders, p_template public.email_template, p_key text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.email_outbox (dedupe_key, template, order_id, locale)
  values (p_template || ':' || p_key, p_template, p_order.id, 'en')
  on conflict (dedupe_key) do nothing;
$$;

create function private.queue_customer_email(
  p_order public.orders,
  p_template public.email_template,
  p_key text,
  p_payload jsonb default '{}'
)
returns void
language sql
set search_path = ''
as $$
  insert into public.email_outbox
    (dedupe_key, template, order_id, recipient, locale, payload)
  select p_template || ':' || p_key, p_template, p_order.id,
    p_order.customer_email, p_order.locale, p_payload
  where p_order.customer_email is not null
  on conflict (dedupe_key) do nothing;
$$;

-- Customer functions: only the server may call these -----------------------

create function public.create_order(
  p_idempotency_key uuid,
  p_access_token_hash text,
  -- [{"variant_id": "…", "quantity": 2}, {"set_id": "…", "quantity": 1}]
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_locale text,
  p_zone_id uuid,
  p_address text,
  p_payment_method public.payment_method,
  p_customer_email text default null,
  p_customer_note text default null
)
returns table (
  order_id uuid,
  order_number text,
  order_status public.order_status,
  subtotal_xaf integer,
  delivery_fee_xaf integer,
  total_xaf integer,
  -- False when the key was used before and this is the first order again.
  is_new boolean
)
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_order public.orders;
  v_zone public.delivery_zones;
  v_variant_ids uuid[];
  v_variant_quantities integer[];
  v_set_ids uuid[];
  v_set_quantities integer[];
  v_needed_ids uuid[];
  v_needed_quantities integer[];
  v_subtotal bigint;
  v_problem uuid;
begin
  if p_idempotency_key is null then
    raise exception using message = 'invalid_input', detail = 'idempotency_key';
  end if;

  -- A repeated request waits here until the first has finished, then finds it.
  perform pg_advisory_xact_lock(
    hashtextextended('create_order:' || p_idempotency_key, 0)
  );
  select * into v_order
  from public.orders o where o.idempotency_key = p_idempotency_key;
  if found then
    return query select v_order.id, v_order.number, v_order.status,
      v_order.subtotal_xaf, v_order.delivery_fee_xaf, v_order.total_xaf, false;
    return;
  end if;

  -- Read the basket. Only ids and quantities are used; a price is ignored.
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using message = 'invalid_input', detail = 'items';
  elsif jsonb_array_length(p_items) not between 1 and 50 then
    raise exception using message = 'invalid_input', detail = 'items';
  end if;

  begin
    if exists (
      select 1
      from jsonb_to_recordset(p_items)
        as i (variant_id uuid, set_id uuid, quantity integer)
      where num_nonnulls(i.variant_id, i.set_id) <> 1
        or i.quantity is null
        or i.quantity not between 1 and 50
    ) then
      raise exception using message = 'invalid_input', detail = 'items';
    end if;

    select array_agg(l.id), array_agg(l.quantity)
    into v_variant_ids, v_variant_quantities
    from (
      select i.variant_id as id, sum(i.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as i (variant_id uuid, quantity integer)
      where i.variant_id is not null
      group by i.variant_id
    ) l;

    select array_agg(l.id), array_agg(l.quantity)
    into v_set_ids, v_set_quantities
    from (
      select i.set_id as id, sum(i.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as i (set_id uuid, quantity integer)
      where i.set_id is not null
      group by i.set_id
    ) l;
  exception when data_exception then
    -- A malformed id or number.
    raise exception using message = 'invalid_input', detail = 'items';
  end;

  if 50 < any (v_variant_quantities) or 50 < any (v_set_quantities) then
    raise exception using message = 'invalid_input', detail = 'quantity';
  end if;

  -- Delivery and payment.
  select * into v_zone
  from public.delivery_zones z where z.id = p_zone_id and z.active for share;
  if not found then
    raise exception using message = 'invalid_input', detail = 'zone';
  end if;

  if p_payment_method is null then
    raise exception using message = 'invalid_input', detail = 'payment_method';
  elsif p_payment_method = 'cash_on_delivery' then
    if not v_zone.cod_allowed then
      raise exception using message = 'cod_not_allowed';
    end if;
  elsif not exists (
    select 1 from public.payment_accounts a
    where a.method = p_payment_method and a.active
  ) then
    raise exception using message = 'payment_method_unavailable';
  end if;

  -- Hold each set still, then add up every size the order needs, including the
  -- sizes inside sets.
  perform 1 from public.sets s
  where s.id = any (v_set_ids) order by s.id for share;

  select requested.id into v_problem
  from unnest(v_set_ids) as requested (id)
  left join public.sets s on s.id = requested.id
  where s.status is distinct from 'active'
    or s.price_xaf is null
    or not exists (select 1 from public.set_items c where c.set_id = s.id)
  limit 1;
  if found then
    raise exception using message = 'unavailable_product', detail = v_problem;
  end if;

  select array_agg(n.id), array_agg(n.quantity)
  into v_needed_ids, v_needed_quantities
  from (
    select needed.id, sum(needed.quantity)::integer as quantity
    from (
      select v.id, v.quantity
      from unnest(v_variant_ids, v_variant_quantities) as v (id, quantity)
      union all
      select c.variant_id, c.quantity * s.quantity
      from unnest(v_set_ids, v_set_quantities) as s (id, quantity)
      join public.set_items c on c.set_id = s.id
    ) needed
    group by needed.id
  ) n;

  -- Simultaneous orders for the same size queue here.
  perform 1 from public.product_variants v
  where v.id = any (v_needed_ids) order by v.id for update;

  select needed.id into v_problem
  from unnest(v_needed_ids) as needed (id)
  left join public.product_variants v on v.id = needed.id
  left join public.products p on p.id = v.product_id
  where v.id is null
    or not v.available
    or p.status <> 'active'
    or (v.price_xaf is null and needed.id = any (v_variant_ids))
  limit 1;
  if found then
    raise exception using message = 'unavailable_product', detail = v_problem;
  end if;

  select v.id into v_problem
  from unnest(v_needed_ids, v_needed_quantities) as needed (id, quantity)
  join public.product_variants v on v.id = needed.id
  where v.track_stock and v.stock < needed.quantity
  limit 1;
  if found then
    raise exception using message = 'out_of_stock', detail = v_problem;
  end if;

  select sum(line.total) into v_subtotal
  from (
    select v.price_xaf::bigint * i.quantity as total
    from unnest(v_variant_ids, v_variant_quantities) as i (id, quantity)
    join public.product_variants v on v.id = i.id
    union all
    select s.price_xaf::bigint * i.quantity
    from unnest(v_set_ids, v_set_quantities) as i (id, quantity)
    join public.sets s on s.id = i.id
  ) line;
  if v_subtotal > 1000000000 then
    raise exception using message = 'invalid_input', detail = 'total';
  end if;

  begin
    insert into public.orders (
      idempotency_key, access_token_hash, customer_name, customer_phone,
      customer_email, locale, zone_id, zone_name_en, zone_name_fr,
      delivery_mode, address, customer_note, subtotal_xaf, delivery_fee_xaf,
      payment_method, status
    ) values (
      p_idempotency_key, p_access_token_hash, btrim(p_customer_name),
      p_customer_phone, nullif(btrim(p_customer_email), ''), p_locale,
      v_zone.id, v_zone.name_en, v_zone.name_fr, v_zone.mode,
      btrim(p_address), nullif(btrim(p_customer_note), ''), v_subtotal,
      v_zone.fee_xaf, p_payment_method,
      case
        when p_payment_method = 'cash_on_delivery' then 'new'
        when v_zone.mode = 'quote' then 'awaiting_quote'
        else 'awaiting_payment'
      end::public.order_status
    )
    returning * into v_order;
  exception when check_violation or not_null_violation then
    raise exception using message = 'invalid_input', detail = 'customer';
  end;

  insert into public.order_items (
    order_id, variant_id, name_en, name_fr, size_label_en, size_label_fr,
    unit_price_xaf, quantity
  )
  select v_order.id, v.id, p.name_en, p.name_fr, v.size_label_en,
    v.size_label_fr, v.price_xaf, i.quantity
  from unnest(v_variant_ids, v_variant_quantities) as i (id, quantity)
  join public.product_variants v on v.id = i.id
  join public.products p on p.id = v.product_id;

  insert into public.order_items
    (order_id, set_id, name_en, name_fr, unit_price_xaf, quantity)
  select v_order.id, s.id, s.name_en, s.name_fr, s.price_xaf, i.quantity
  from unnest(v_set_ids, v_set_quantities) as i (id, quantity)
  join public.sets s on s.id = i.id;

  with taken as (
    update public.product_variants v
    set stock = v.stock - needed.quantity
    from unnest(v_needed_ids, v_needed_quantities) as needed (id, quantity)
    where v.id = needed.id and v.track_stock
    returning v.id, needed.quantity
  )
  insert into public.stock_reservations (order_id, variant_id, quantity)
  select v_order.id, taken.id, taken.quantity from taken;

  insert into public.order_events (order_id, type, to_status)
  values (v_order.id, 'created', v_order.status);

  perform private.queue_clinic_email(
    v_order, 'order-received-clinic', v_order.id::text);
  perform private.queue_customer_email(
    v_order, 'order-received-customer', v_order.id::text);

  return query select v_order.id, v_order.number, v_order.status,
    v_order.subtotal_xaf, v_order.delivery_fee_xaf, v_order.total_xaf, true;
end;
$$;

-- The order is found by its link token, so a caller cannot name another order.
create function public.submit_payment_proof(
  p_access_token_hash text,
  p_transaction_id text,
  p_storage_path text
)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_proof_id uuid;
begin
  select * into v_order from public.orders
  where access_token_hash = p_access_token_hash for update;
  if not found then
    raise exception using message = 'not_found';
  end if;

  -- The same submission again, for example after a lost reply.
  if v_order.status = 'payment_review' and exists (
    select 1 from public.payment_proofs
    where order_id = v_order.id and status = 'pending'
      and storage_path = p_storage_path
  ) then
    return v_order.status;
  end if;

  if v_order.status <> 'awaiting_payment' then
    raise exception using message = 'invalid_transition';
  end if;
  if p_storage_path is null
    or not starts_with(p_storage_path, v_order.id || '/')
  then
    raise exception using message = 'invalid_file';
  end if;

  begin
    insert into public.payment_proofs
      (order_id, method, transaction_id, storage_path)
    values
      (v_order.id, v_order.payment_method, btrim(p_transaction_id), p_storage_path)
    returning id into v_proof_id;
  exception
    when check_violation or not_null_violation then
      raise exception using message = 'invalid_input', detail = 'transaction_id';
    when unique_violation then
      raise exception using message = 'invalid_file';
  end;

  perform private.change_status(v_order, 'payment_review', 'proof_submitted');
  perform private.queue_clinic_email(
    v_order, 'payment-proof-clinic', v_proof_id::text);
  return 'payment_review';
end;
$$;

-- Staff functions ----------------------------------------------------------

create function public.review_payment_proof(
  p_proof_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
  v_order public.orders;
  v_proof public.payment_proofs;
  v_to public.order_status;
begin
  if p_approve is null or (not p_approve and private.is_blank(p_reason)) then
    raise exception using message = 'invalid_input', detail = 'reason';
  end if;

  select * into v_proof from public.payment_proofs where id = p_proof_id;
  if not found then
    raise exception using message = 'not_found';
  end if;
  v_order := private.lock_order(v_proof.order_id);

  -- Read again: a colleague may have reviewed it while we waited for the lock.
  select * into v_proof from public.payment_proofs where id = p_proof_id;
  if v_proof.status <> 'pending' or v_order.status <> 'payment_review' then
    raise exception using message = 'invalid_transition';
  end if;

  begin
    update public.payment_proofs set
      status = case when p_approve then 'approved' else 'rejected'
        end::public.proof_status,
      rejection_reason = case when not p_approve then btrim(p_reason) end,
      reviewed_by = v_actor,
      reviewed_at = now()
    where id = v_proof.id;
  exception
    when unique_violation then
      raise exception using message = 'duplicate_transaction';
    when check_violation then
      raise exception using message = 'invalid_input', detail = 'reason';
  end;

  if p_approve then
    v_to := 'confirmed';
    perform private.change_status(v_order, v_to, 'payment_approved', v_actor);
    perform private.queue_customer_email(
      v_order, 'payment-confirmed', v_proof.id::text);
  else
    v_to := 'awaiting_payment';
    perform private.change_status(
      v_order, v_to, 'payment_rejected', v_actor, btrim(p_reason));
    perform private.queue_customer_email(
      v_order, 'payment-rejected', v_proof.id::text,
      jsonb_build_object('reason', btrim(p_reason)));
  end if;
  return v_to;
end;
$$;

create function public.set_delivery_quote(p_order_id uuid, p_fee_xaf integer)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
  v_order public.orders := private.lock_order(p_order_id);
begin
  if p_fee_xaf is null or p_fee_xaf not between 0 and 10000000 then
    raise exception using message = 'invalid_input', detail = 'fee';
  end if;
  if v_order.status <> 'awaiting_quote' then
    raise exception using message = 'invalid_transition';
  end if;

  update public.orders set delivery_fee_xaf = p_fee_xaf where id = v_order.id;
  perform private.change_status(
    v_order, 'awaiting_payment', 'quote_set', v_actor, p_fee_xaf::text);
  perform private.queue_customer_email(v_order, 'quote-ready', v_order.id::text);
  return 'awaiting_payment';
end;
$$;

-- p_from is the status the caller was looking at. Without it, a double tap or
-- two colleagues would move the order two steps.
create function public.advance_order(
  p_order_id uuid,
  p_from public.order_status
)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
  v_order public.orders := private.lock_order(p_order_id);
  v_to public.order_status;
begin
  v_to := case v_order.status
    when 'new' then 'confirmed'
    when 'confirmed' then 'preparing'
    when 'preparing' then 'out_for_delivery'
    when 'out_for_delivery' then 'delivered'
  end::public.order_status;

  -- Quotes and payments have their own functions, so they have no next step here.
  if v_order.status is distinct from p_from or v_to is null then
    raise exception using message = 'invalid_transition';
  end if;

  perform private.change_status(v_order, v_to, 'status_changed', v_actor);
  if v_to in ('out_for_delivery', 'delivered') then
    perform private.queue_customer_email(
      v_order, 'order-status', v_order.id || ':' || v_to,
      jsonb_build_object('status', v_to));
  end if;
  return v_to;
end;
$$;

create function public.cancel_order(p_order_id uuid, p_reason text default null)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
  v_order public.orders := private.lock_order(p_order_id);
begin
  if length(p_reason) > 1000 then
    raise exception using message = 'invalid_input', detail = 'reason';
  end if;
  perform private.change_status(
    v_order, 'cancelled', 'cancelled', v_actor, nullif(btrim(p_reason), ''));

  perform 1 from public.product_variants v
  where v.id in (
    select r.variant_id from public.stock_reservations r
    where r.order_id = v_order.id
  )
  order by v.id for update;

  with returned as (
    delete from public.stock_reservations r
    where r.order_id = v_order.id
    returning r.variant_id, r.quantity
  )
  update public.product_variants v
  set stock = v.stock + returned.quantity
  from returned where v.id = returned.variant_id;

  perform private.queue_customer_email(
    v_order, 'order-status', v_order.id || ':cancelled',
    jsonb_build_object('status', 'cancelled'));
  return 'cancelled';
end;
$$;

create function public.add_order_note(p_order_id uuid, p_note text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
begin
  if private.is_blank(p_note) or length(p_note) > 1000 then
    raise exception using message = 'invalid_input', detail = 'note';
  end if;
  insert into public.order_events (order_id, type, actor_id, note)
  select id, 'note', v_actor, btrim(p_note)
  from public.orders where id = p_order_id;
  if not found then
    raise exception using message = 'not_found';
  end if;
end;
$$;

-- Rate limits --------------------------------------------------------------

-- Counts this attempt. Returns false once the limit for the window is passed.
create function public.check_rate_limit(
  p_key text, p_limit integer, p_window_seconds integer
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_window_seconds <= 0 or p_limit <= 0 then
    raise exception using message = 'invalid_input';
  end if;

  insert into public.rate_limits as r (key, window_start, count)
  values (
    p_key,
    to_timestamp(
      floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
    ),
    1
  )
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  -- Tidy a few old rows each time, so no separate job is needed.
  delete from public.rate_limits where (key, window_start) in (
    select old.key, old.window_start from public.rate_limits old
    where old.window_start < now() - interval '2 days'
    limit 20 for update skip locked
  );
  return v_count <= p_limit;
end;
$$;
