-- The dashboard's sales overview and customer list (Prompt 4.6).
--
-- Every function here runs as the caller, so row level security decides what
-- it sees: active staff and owners see every order, anyone else sees none and
-- gets empty results.
--
-- A sale is an order that reached `confirmed` and has not been cancelled since.
-- It counts on the day it was confirmed, on the clinic's clock (Africa/Douala,
-- UTC+1 all year). Sales are the products only; delivery fees are summed apart.

create index order_events_confirmed on public.order_events (created_at, order_id)
  where to_status = 'confirmed';

-- Confirmed, uncancelled orders whose confirmation falls in a range of local
-- dates, both ends included. At most 367 days, so a typo cannot scan years.
create function public.confirmed_orders_between(p_from date, p_to date)
returns table (
  order_id uuid,
  confirmed_at timestamptz,
  subtotal_xaf integer,
  delivery_fee_xaf integer
)
language plpgsql stable security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'invalid_range';
  end if;

  return query
  select o.id, c.first_confirmed, o.subtotal_xaf, coalesce(o.delivery_fee_xaf, 0)
  from (
    select e.order_id as id, min(e.created_at) as first_confirmed
    from public.order_events e
    where e.to_status = 'confirmed'
      and e.created_at >= (p_from::timestamp at time zone 'Africa/Douala')
      and e.created_at < ((p_to + 1)::timestamp at time zone 'Africa/Douala')
    group by e.order_id
  ) c
  join public.orders o on o.id = c.id
  where o.status <> 'cancelled';
end;
$$;

create function public.sales_totals(p_from date, p_to date)
returns table (orders bigint, sales_xaf bigint, delivery_xaf bigint)
language sql stable security invoker
set search_path = ''
as $$
  select
    count(*),
    coalesce(sum(c.subtotal_xaf), 0)::bigint,
    coalesce(sum(c.delivery_fee_xaf), 0)::bigint
  from public.confirmed_orders_between(p_from, p_to) c;
$$;

-- Sales per hour, day or week, with empty buckets filled in, so a chart never
-- skips a quiet day. `bucket` is the local start of each one.
create function public.sales_series(p_from date, p_to date, p_bucket text)
returns table (bucket timestamp, orders bigint, sales_xaf bigint)
language plpgsql stable security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if p_bucket is null or p_bucket not in ('hour', 'day', 'week')
    or (p_bucket = 'hour' and p_to - p_from > 6) then
    raise exception 'invalid_range';
  end if;

  return query
  with sold as (
    select
      date_trunc(p_bucket, c.confirmed_at at time zone 'Africa/Douala') as b,
      count(*) as n,
      sum(c.subtotal_xaf)::bigint as xaf
    from public.confirmed_orders_between(p_from, p_to) c
    group by 1
  )
  select g.b, coalesce(sold.n, 0), coalesce(sold.xaf, 0)
  from generate_series(
    date_trunc(p_bucket, p_from::timestamp),
    p_to::timestamp + interval '23 hours',
    ('1 ' || p_bucket)::interval
  ) as g (b)
  left join sold on sold.b = g.b
  order by g.b;
end;
$$;

-- What sold most, by units, then by money. A size or a set is one line; the
-- name is the one on its latest order, since products can be renamed.
create function public.best_sellers(p_from date, p_to date, p_limit integer default 10)
returns table (
  variant_id uuid,
  set_id uuid,
  name_en text,
  name_fr text,
  size_label_en text,
  size_label_fr text,
  units bigint,
  sales_xaf bigint,
  orders bigint
)
language sql stable security invoker
set search_path = ''
as $$
  select
    i.variant_id,
    i.set_id,
    (array_agg(i.name_en order by c.confirmed_at desc))[1],
    (array_agg(i.name_fr order by c.confirmed_at desc))[1],
    (array_agg(i.size_label_en order by c.confirmed_at desc))[1],
    (array_agg(i.size_label_fr order by c.confirmed_at desc))[1],
    sum(i.quantity)::bigint,
    sum(i.line_total_xaf)::bigint,
    count(distinct i.order_id)
  from public.confirmed_orders_between(p_from, p_to) c
  join public.order_items i on i.order_id = c.order_id
  group by i.variant_id, i.set_id
  order by 7 desc, 8 desc, 3
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- Customers have no accounts, so a customer is a phone number. The name and
-- email are the latest given. `bought_xaf` follows the sales rule: products in
-- confirmed orders that were not cancelled. `total` is the number of matching
-- customers before paging. `p_phone` picks one customer exactly.
create function public.customer_list(
  p_q text default '',
  p_limit integer default 20,
  p_offset integer default 0,
  p_phone text default null
)
returns table (
  phone text,
  name text,
  email text,
  orders bigint,
  bought_orders bigint,
  bought_xaf bigint,
  first_order_at timestamptz,
  last_order_at timestamptz,
  total bigint
)
language sql stable security invoker
set search_path = ''
as $$
  with term as (
    select
      btrim(coalesce(p_q, '')) as q,
      regexp_replace(coalesce(p_q, ''), '\D', '', 'g') as digits
  ),
  grouped as (
    select
      o.customer_phone as phone,
      (array_agg(o.customer_name order by o.created_at desc))[1] as name,
      (array_agg(o.customer_email order by o.created_at desc)
        filter (where o.customer_email is not null))[1] as email,
      count(*) as orders,
      count(*) filter (where o.status in
        ('confirmed', 'preparing', 'out_for_delivery', 'delivered')) as bought_orders,
      coalesce(sum(o.subtotal_xaf) filter (where o.status in
        ('confirmed', 'preparing', 'out_for_delivery', 'delivered')), 0)::bigint
        as bought_xaf,
      min(o.created_at) as first_order_at,
      max(o.created_at) as last_order_at
    from public.orders o, term t
    where p_phone is null or o.customer_phone = p_phone
    group by o.customer_phone, t.q, t.digits
    -- Any name the customer has used matches, not only the latest.
    having t.q = ''
      or bool_or(strpos(lower(o.customer_name), lower(t.q)) > 0)
      or (length(t.digits) >= 3 and strpos(o.customer_phone, t.digits) > 0)
  )
  select g.*, count(*) over ()
  from grouped g
  order by g.last_order_at desc, g.phone
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke execute on function
  public.confirmed_orders_between, public.sales_totals, public.sales_series,
  public.best_sellers, public.customer_list
  from public, anon;
grant execute on function
  public.confirmed_orders_between, public.sales_totals, public.sales_series,
  public.best_sellers, public.customer_list
  to authenticated;
