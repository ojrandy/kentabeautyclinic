-- Shared types, helpers, people and settings.

-- Supabase may grant every new table and function to the public API roles.
-- Start closed, then grant each thing on purpose.
alter default privileges in schema public
  revoke all on tables from anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges in schema public
  revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- Helpers the API must never expose.
create schema private;
revoke all on schema private from public, anon, authenticated;

create type public.staff_role as enum ('owner', 'staff');
create type public.publish_status as enum ('draft', 'active', 'archived');
create type public.delivery_mode as enum ('fixed', 'quote');
create type public.payment_method as enum (
  'mtn_momo', 'orange_money', 'cash_on_delivery'
);

create function private.is_blank(value text)
returns boolean
language sql immutable parallel safe
set search_path = ''
as $$ select value is null or btrim(value) = '' $$;
-- Check constraints run as whoever writes the row.
grant execute on function private.is_blank to authenticated, service_role;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- People -------------------------------------------------------------------

-- A login without an active profile can do nothing. Deactivate people instead
-- of deleting them, so the order history keeps its names.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null check (not private.is_blank(full_name)),
  role public.staff_role not null default 'staff',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active
  );
$$;

create function public.is_owner()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active and role = 'owner'
  );
$$;

-- Without this, the last owner could lock everyone out of the settings.
create function private.keep_one_owner()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.active
    and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active)
  then
    perform pg_advisory_xact_lock(hashtextextended('keep_one_owner', 0));
    if not exists (
      select 1 from public.profiles
      where role = 'owner' and active and id <> old.id
    ) then
      raise exception using message = 'last_owner';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger keep_one_owner
  before update or delete on public.profiles
  for each row execute function private.keep_one_owner();

-- Operations ---------------------------------------------------------------

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (not private.is_blank(name_en)),
  name_fr text not null check (not private.is_blank(name_fr)),
  mode public.delivery_mode not null,
  fee_xaf integer check (fee_xaf between 0 and 10000000),
  cod_allowed boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_matches_mode check ((mode = 'fixed') = (fee_xaf is not null)),
  -- Nobody can agree to pay cash before the total is known.
  constraint cod_needs_fixed_fee check (not cod_allowed or mode = 'fixed')
);

create table public.payment_accounts (
  id uuid primary key default gen_random_uuid(),
  method public.payment_method not null check (method <> 'cash_on_delivery'),
  number text not null check (not private.is_blank(number)),
  account_name text not null check (not private.is_blank(account_name)),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index payment_accounts_one_active
  on public.payment_accounts (method) where active;

create table public.site_settings (
  id boolean primary key default true check (id),
  order_email text check (order_email like '%_@_%'),
  whatsapp_numbers text[] not null default '{}',
  announcement_en text,
  announcement_fr text,
  updated_at timestamptz not null default now()
);
insert into public.site_settings default values;

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_recent on public.audit_log (created_at desc);
create index audit_log_entity on public.audit_log (entity, entity_id);

create function private.write_audit_log()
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
    (select auth.uid()), lower(tg_op), tg_table_name,
    coalesce(v_after, v_before) ->> 'id', v_before, v_after
  );
  return null;
end;
$$;

create trigger audit after insert or update or delete on public.profiles
  for each row execute function private.write_audit_log();
create trigger audit after insert or update or delete on public.delivery_zones
  for each row execute function private.write_audit_log();
create trigger audit after insert or update or delete on public.payment_accounts
  for each row execute function private.write_audit_log();
create trigger audit after update on public.site_settings
  for each row execute function private.write_audit_log();

create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.delivery_zones
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.payment_accounts
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.site_settings
  for each row execute function private.set_updated_at();
