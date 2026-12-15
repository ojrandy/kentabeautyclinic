-- The owner's settings: payment accounts, delivery zones, clinic details and
-- the audit log. Staff management uses the existing profile policies.

-- Who made a change -----------------------------------------------------------

-- Payment accounts are written by the server after it has checked the owner's
-- password again, so there is no signed-in user in that transaction. The
-- function names the owner in `kenta.actor_id` for the audit log.
create or replace function private.write_audit_log()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_before jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_after jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log
    (actor_id, action, entity, entity_id, before, after)
  values (
    coalesce(
      (select auth.uid()),
      nullif(current_setting('kenta.actor_id', true), '')::uuid
    ),
    lower(tg_op), tg_table_name,
    coalesce(v_after, v_before) ->> 'id', v_before, v_after
  );
  return null;
end;
$$;

-- Payment accounts ---------------------------------------------------------

-- A stolen owner session must not be able to change where customers send
-- money. Only the server writes accounts, through save_payment_account, and
-- only after the owner has typed their password again.
drop policy "Owners manage payment accounts" on public.payment_accounts;
revoke insert, update, delete on public.payment_accounts from authenticated;

-- Saves the account for one method: the newest row for it, or a new row.
-- Refuses a save over one made since the page loaded (edited_elsewhere), and
-- queues an alert to the clinic for any change.
create function public.save_payment_account(
  p_actor uuid,
  p_method public.payment_method,
  p_number text,
  p_account_name text,
  p_active boolean,
  -- The version the page showed; null when the page showed no account.
  p_updated_at timestamptz,
  p_locale text default 'en'
)
returns table (id uuid, updated_at timestamptz, changed boolean)
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_actor public.profiles;
  v_old public.payment_accounts;
  v_new public.payment_accounts;
begin
  select * into v_actor from public.profiles p
  where p.id = p_actor and p.active and p.role = 'owner';
  if not found then
    raise exception using message = 'unauthorised';
  end if;
  if p_method is null or p_method = 'cash_on_delivery'
    or private.is_blank(p_number) or private.is_blank(p_account_name)
    or p_active is null or p_locale not in ('en', 'fr')
  then
    raise exception using message = 'invalid_input';
  end if;

  perform set_config('kenta.actor_id', p_actor::text, true);
  perform pg_advisory_xact_lock(
    hashtextextended('save_payment_account:' || p_method, 0)
  );

  select * into v_old from public.payment_accounts a
  where a.method = p_method
  order by a.active desc, a.updated_at desc
  limit 1
  for update;

  if (v_old.id is null) <> (p_updated_at is null)
    or date_trunc('milliseconds', v_old.updated_at)
      <> date_trunc('milliseconds', p_updated_at)
  then
    raise exception using message = 'edited_elsewhere';
  end if;

  if v_old.id is not null
    and v_old.number = btrim(p_number)
    and v_old.account_name = btrim(p_account_name)
    and v_old.active = p_active
  then
    return query select v_old.id, v_old.updated_at, false;
    return;
  end if;

  if v_old.id is null then
    insert into public.payment_accounts (method, number, account_name, active)
    values (p_method, btrim(p_number), btrim(p_account_name), p_active)
    returning * into v_new;
  else
    update public.payment_accounts a
    set number = btrim(p_number),
      account_name = btrim(p_account_name),
      active = p_active
    where a.id = v_old.id
    returning * into v_new;
  end if;

  insert into public.email_outbox (dedupe_key, template, locale, payload)
  values (
    'payment-account-clinic:' || gen_random_uuid(),
    'payment-account-clinic',
    p_locale,
    jsonb_build_object(
      'method', p_method,
      'changedBy', v_actor.full_name,
      'changedAt', now(),
      'before', case when v_old.id is null then null else jsonb_build_object(
        'number', v_old.number,
        'accountName', v_old.account_name,
        'active', v_old.active
      ) end,
      'after', jsonb_build_object(
        'number', v_new.number,
        'accountName', v_new.account_name,
        'active', v_new.active
      )
    )
  );

  return query select v_new.id, v_new.updated_at, true;
end;
$$;

revoke execute on function public.save_payment_account from public;
grant execute on function public.save_payment_account to service_role;

-- The clinic alert has no order and no recipient: the sender uses the
-- current order address, as it does for the other clinic emails.
alter table public.email_outbox
  drop constraint customer_emails_have_recipient,
  add constraint customer_emails_have_recipient check (
    recipient is not null
    or template in (
      'order-received-clinic', 'payment-proof-clinic', 'payment-account-clinic'
    )
  );

-- Delivery zones -----------------------------------------------------------

-- Saves one zone as the caller, so only owners succeed. A new zone goes last.
-- Orders keep the fee they were placed with, so a new fee applies to new
-- orders only.
create function public.save_delivery_zone(p_zone jsonb)
returns table (id uuid, updated_at timestamptz)
language plpgsql security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_id uuid := nullif(p_zone ->> 'id', '')::uuid;
  v_mode public.delivery_mode := (p_zone ->> 'mode')::public.delivery_mode;
  v_fee integer := case when v_mode = 'fixed'
    then (p_zone ->> 'fee_xaf')::integer end;
  v_cod boolean := v_mode = 'fixed'
    and coalesce((p_zone ->> 'cod_allowed')::boolean, false);
  v_updated_at timestamptz;
begin
  if not (select public.is_owner()) then
    raise exception using message = 'unauthorised';
  end if;
  if v_mode is null or (v_mode = 'fixed' and v_fee is null) then
    raise exception using message = 'invalid_input', detail = 'fee_xaf';
  end if;

  if v_id is null then
    insert into public.delivery_zones as z
      (name_en, name_fr, mode, fee_xaf, cod_allowed, active, sort_order)
    values (
      btrim(p_zone ->> 'name_en'), btrim(p_zone ->> 'name_fr'), v_mode, v_fee,
      v_cod, coalesce((p_zone ->> 'active')::boolean, true),
      (select coalesce(max(sort_order), 0) + 1 from public.delivery_zones)
    )
    returning z.id, z.updated_at into v_id, v_updated_at;
    return query select v_id, v_updated_at;
    return;
  end if;

  update public.delivery_zones z
  set name_en = btrim(p_zone ->> 'name_en'),
    name_fr = btrim(p_zone ->> 'name_fr'),
    mode = v_mode,
    fee_xaf = v_fee,
    cod_allowed = v_cod,
    active = coalesce((p_zone ->> 'active')::boolean, z.active)
  where z.id = v_id
    and date_trunc('milliseconds', z.updated_at)
      = date_trunc('milliseconds', (p_zone ->> 'updated_at')::timestamptz)
  returning z.updated_at into v_updated_at;
  if not found then
    if exists (select 1 from public.delivery_zones z where z.id = v_id) then
      raise exception using message = 'edited_elsewhere';
    end if;
    raise exception using message = 'not_found';
  end if;
  return query select v_id, v_updated_at;
end;
$$;

-- Puts the zones in the order given. Only rows whose place changes are
-- written, so the audit log records real moves only.
create function public.order_delivery_zones(p_ids uuid[])
returns void
language plpgsql security invoker
set search_path = ''
as $$
begin
  if not (select public.is_owner()) then
    raise exception using message = 'unauthorised';
  end if;
  if (select count(*) from public.delivery_zones) <> cardinality(p_ids)
    or exists (
      select 1 from public.delivery_zones z where not (z.id = any (p_ids))
    )
  then
    -- A zone was added since the page loaded.
    raise exception using message = 'edited_elsewhere';
  end if;
  update public.delivery_zones z
  set sort_order = o.place
  from unnest(p_ids) with ordinality as o (id, place)
  where z.id = o.id and z.sort_order <> o.place;
end;
$$;

grant execute on function public.save_delivery_zone, public.order_delivery_zones
  to authenticated;

-- Clinic details -----------------------------------------------------------

create function public.save_site_settings(
  p_updated_at timestamptz,
  p_order_email text,
  p_whatsapp_numbers text[],
  p_announcement_en text,
  p_announcement_fr text
)
returns timestamptz
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_updated_at timestamptz;
begin
  if not (select public.is_owner()) then
    raise exception using message = 'unauthorised';
  end if;
  update public.site_settings s
  set order_email = nullif(btrim(p_order_email), ''),
    whatsapp_numbers = coalesce(p_whatsapp_numbers, '{}'),
    announcement_en = nullif(btrim(p_announcement_en), ''),
    announcement_fr = nullif(btrim(p_announcement_fr), '')
  where date_trunc('milliseconds', s.updated_at)
    = date_trunc('milliseconds', p_updated_at)
  returning s.updated_at into v_updated_at;
  if not found then
    raise exception using message = 'edited_elsewhere';
  end if;
  return v_updated_at;
end;
$$;

grant execute on function public.save_site_settings to authenticated;

-- A WhatsApp number is stored in E.164, and the announcement is short enough
-- for one line on a phone.
alter table public.site_settings
  add constraint whatsapp_numbers_e164 check (
    cardinality(whatsapp_numbers) <= 5
    and array_to_string(whatsapp_numbers, ',') ~ '^(\+[1-9][0-9]{7,14}(,|$))*$'
  ),
  add constraint announcement_length check (
    char_length(announcement_en) <= 160 and char_length(announcement_fr) <= 160
  ),
  add constraint announcement_in_both check (
    (announcement_en is null) = (announcement_fr is null)
  );
