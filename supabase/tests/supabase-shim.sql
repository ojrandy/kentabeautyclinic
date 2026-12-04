-- The parts of a new Supabase project that our migrations rely on, for tests
-- only. The generous default grants are copied on purpose: the migrations must
-- close them.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role postgres login createrole bypassrls password 'test';
grant anon, authenticated, service_role to postgres;

alter database migrated owner to postgres;
alter schema public owner to postgres;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to postgres, anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
grant all on auth.users to postgres;
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(
    current_setting('request.jwt.claims', true), ''
  )::jsonb ->> 'sub')::uuid;
$$;

create schema storage;
grant usage on schema storage to postgres, anon, authenticated, service_role;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id), name text
);
alter table storage.objects enable row level security;
alter table storage.objects owner to postgres;
alter table storage.buckets owner to postgres;
grant all on storage.objects, storage.buckets
  to anon, authenticated, service_role;

create publication supabase_realtime;
alter publication supabase_realtime owner to postgres;
