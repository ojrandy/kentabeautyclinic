-- Categories, products, sizes, photos and sets.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null check (not private.is_blank(name_en)),
  name_fr text not null check (not private.is_blank(name_fr)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id uuid not null references public.categories (id) on delete restrict,
  name_en text not null check (not private.is_blank(name_en)),
  name_fr text,
  description_en text,
  description_fr text,
  benefits_en text,
  benefits_fr text,
  usage_en text,
  usage_fr text,
  precautions_en text,
  precautions_fr text,
  ingredients text,
  status public.publish_status not null default 'draft',
  adults_only boolean not null default false,
  showroom_key text unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint active_needs_both_names
    check (status <> 'active' or not private.is_blank(name_fr))
);
create index products_category on public.products (category_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  size_label_en text not null check (not private.is_blank(size_label_en)),
  size_label_fr text not null check (not private.is_blank(size_label_fr)),
  price_xaf integer check (price_xaf between 1 and 10000000),
  is_default boolean not null default false,
  available boolean not null default true,
  track_stock boolean not null default false,
  stock integer not null default 0 check (stock >= 0),
  low_stock_at integer check (low_stock_at >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, size_label_en)
);
create unique index product_variants_one_default
  on public.product_variants (product_id) where is_default;

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null unique,
  alt_en text not null check (not private.is_blank(alt_en)),
  alt_fr text not null check (not private.is_blank(alt_fr)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product
  on public.product_images (product_id, sort_order);

create table public.sets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null check (not private.is_blank(name_en)),
  name_fr text,
  description_en text,
  description_fr text,
  price_xaf integer check (price_xaf between 1 and 10000000),
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint active_needs_names_and_price check (
    status <> 'active'
    or (not private.is_blank(name_fr) and price_xaf is not null)
  )
);

create table public.set_items (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.sets (id) on delete cascade,
  variant_id uuid not null
    references public.product_variants (id) on delete restrict,
  quantity integer not null default 1 check (quantity between 1 and 20),
  unique (set_id, variant_id)
);
create index set_items_variant on public.set_items (variant_id);

-- An active product needs a price and an active set needs contents. These run
-- at commit, so one transaction may add the product and its sizes in any order.
create function private.check_product_sellable()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
  v_status public.publish_status;
begin
  if tg_table_name = 'products' then
    v_product_id := new.id;
  else
    v_product_id := old.product_id;
  end if;

  -- The lock stops two people removing the last two prices at once.
  select status into v_status
  from public.products where id = v_product_id for no key update;

  if v_status = 'active' and not exists (
    select 1 from public.product_variants
    where product_id = v_product_id and price_xaf is not null
  ) then
    raise exception using message = 'active_product_needs_price';
  end if;
  return null;
end;
$$;

create constraint trigger check_sellable
  after insert or update of status on public.products
  deferrable initially deferred
  for each row execute function private.check_product_sellable();
create constraint trigger check_sellable
  after update of price_xaf, product_id or delete on public.product_variants
  deferrable initially deferred
  for each row execute function private.check_product_sellable();

create function private.check_set_sellable()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_set_id uuid;
  v_status public.publish_status;
begin
  if tg_table_name = 'sets' then
    v_set_id := new.id;
  else
    v_set_id := old.set_id;
  end if;

  select status into v_status
  from public.sets where id = v_set_id for no key update;

  if v_status = 'active' and not exists (
    select 1 from public.set_items where set_id = v_set_id
  ) then
    raise exception using message = 'active_set_needs_items';
  end if;
  return null;
end;
$$;

create constraint trigger check_sellable
  after insert or update of status on public.sets
  deferrable initially deferred
  for each row execute function private.check_set_sellable();
create constraint trigger check_sellable
  after update of set_id or delete on public.set_items
  deferrable initially deferred
  for each row execute function private.check_set_sellable();

-- Price changes are audited. Stock moves with every order, so it is not.
create trigger audit_price after update on public.product_variants
  for each row when (old.price_xaf is distinct from new.price_xaf)
  execute function private.write_audit_log();
create trigger audit_price after update on public.sets
  for each row when (old.price_xaf is distinct from new.price_xaf)
  execute function private.write_audit_log();

create trigger set_updated_at before update on public.categories
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.products
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.sets
  for each row execute function private.set_updated_at();
