-- Orders, payment proofs, history, the email queue and rate limits.

create type public.order_status as enum (
  'new', 'awaiting_quote', 'awaiting_payment', 'payment_review', 'confirmed',
  'preparing', 'out_for_delivery', 'delivered', 'cancelled'
);
create type public.proof_status as enum ('pending', 'approved', 'rejected');
create type public.order_event_type as enum (
  'created', 'quote_set', 'proof_submitted', 'payment_approved',
  'payment_rejected', 'status_changed', 'cancelled', 'note'
);
create type public.email_status as enum ('queued', 'sending', 'sent', 'failed');
create type public.email_template as enum (
  'order-received-clinic', 'order-received-customer', 'payment-proof-clinic',
  'quote-ready', 'payment-confirmed', 'payment-rejected', 'order-status'
);

create sequence public.order_number_seq;

create function private.next_order_number()
returns text
language sql volatile
set search_path = ''
as $$
  -- lpad would cut numbers longer than six digits.
  select 'KBC-' || lpad(n::text, greatest(6, length(n::text)), '0')
  from nextval('public.order_number_seq') as n;
$$;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default private.next_order_number(),
  access_token_hash text not null unique
    check (access_token_hash ~ '^[0-9a-f]{64}$'),
  idempotency_key uuid not null unique,
  customer_name text not null check (
    not private.is_blank(customer_name) and length(customer_name) <= 120
  ),
  customer_phone text not null check (customer_phone ~ '^\+[1-9][0-9]{7,14}$'),
  customer_email text check (
    customer_email like '%_@_%' and length(customer_email) <= 254
  ),
  locale text not null check (locale in ('en', 'fr')),
  zone_id uuid not null references public.delivery_zones (id) on delete restrict,
  zone_name_en text not null,
  zone_name_fr text not null,
  delivery_mode public.delivery_mode not null,
  address text not null check (
    not private.is_blank(address) and length(address) <= 500
  ),
  customer_note text check (length(customer_note) <= 1000),
  subtotal_xaf integer not null check (subtotal_xaf > 0),
  delivery_fee_xaf integer check (delivery_fee_xaf between 0 and 10000000),
  -- Empty until the delivery fee is known. Nothing can set it by hand.
  total_xaf integer generated always as (subtotal_xaf + delivery_fee_xaf) stored,
  payment_method public.payment_method not null,
  status public.order_status not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_known_after_quote check (
    delivery_fee_xaf is not null or status in ('awaiting_quote', 'cancelled')
  )
);
create index orders_by_status on public.orders (status, created_at desc);
create index orders_recent on public.orders (created_at desc);
create index orders_phone on public.orders (customer_phone);
create index orders_zone on public.orders (zone_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete restrict,
  set_id uuid references public.sets (id) on delete restrict,
  name_en text not null,
  name_fr text not null,
  size_label_en text,
  size_label_fr text,
  unit_price_xaf integer not null check (unit_price_xaf > 0),
  quantity integer not null check (quantity between 1 and 50),
  line_total_xaf integer generated always as (unit_price_xaf * quantity) stored,
  constraint one_product_or_set check (num_nonnulls(variant_id, set_id) = 1),
  unique (order_id, variant_id),
  unique (order_id, set_id)
);
create index order_items_variant on public.order_items (variant_id);
create index order_items_set on public.order_items (set_id);

-- Exactly what an order took from stock. A set's contents, or whether a size is
-- tracked, can change before the order is cancelled.
create table public.stock_reservations (
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid not null
    references public.product_variants (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  primary key (order_id, variant_id)
);
create index stock_reservations_variant
  on public.stock_reservations (variant_id);

create table public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  method public.payment_method not null check (method <> 'cash_on_delivery'),
  transaction_id text not null check (length(transaction_id) <= 100),
  -- "mp24-1204 a1" and "MP241204A1" are the same payment.
  transaction_key text not null generated always as (
    upper(regexp_replace(transaction_id, '[^a-zA-Z0-9]', '', 'g'))
  ) stored check (length(transaction_key) >= 4),
  storage_path text not null unique,
  status public.proof_status not null default 'pending',
  rejection_reason text check (length(rejection_reason) <= 500),
  reviewed_by uuid references public.profiles (id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint review_is_complete check (
    (status = 'pending') = (reviewed_by is null)
    and (reviewed_by is null) = (reviewed_at is null)
  ),
  constraint rejection_has_reason check (
    (status = 'rejected') = (not private.is_blank(rejection_reason))
  )
);
create unique index payment_proofs_one_pending
  on public.payment_proofs (order_id) where status = 'pending';
create unique index payment_proofs_approved_once
  on public.payment_proofs (method, transaction_key) where status = 'approved';
create index payment_proofs_order on public.payment_proofs (order_id);
create index payment_proofs_transaction
  on public.payment_proofs (method, transaction_key);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  type public.order_event_type not null,
  from_status public.order_status,
  to_status public.order_status,
  -- Empty when the customer or the system did it.
  actor_id uuid references public.profiles (id) on delete restrict,
  note text check (length(note) <= 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index order_events_order on public.order_events (order_id, created_at);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  template public.email_template not null,
  order_id uuid references public.orders (id) on delete cascade,
  -- Empty for clinic emails: the sender reads the current order address, so an
  -- order placed before the address is set still reaches the clinic.
  recipient text,
  locale text not null check (locale in ('en', 'fr')),
  payload jsonb not null default '{}',
  status public.email_status not null default 'queued',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint customer_emails_have_recipient check (
    recipient is not null
    or template in ('order-received-clinic', 'payment-proof-clinic')
  )
);
create index email_outbox_due on public.email_outbox (next_attempt_at)
  where status in ('queued', 'sending');
create index email_outbox_order on public.email_outbox (order_id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null,
  primary key (key, window_start)
);
create index rate_limits_old on public.rate_limits (window_start);

create trigger set_updated_at before update on public.orders
  for each row execute function private.set_updated_at();
