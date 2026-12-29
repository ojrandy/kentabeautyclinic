-- The clinic's services: makeup, spa and massage, hair and nails. They are
-- booked on WhatsApp, never sold online, so nothing else points at them.

create type public.service_category as enum (
  'makeup', 'spa-massage', 'hair', 'nails'
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category public.service_category not null,
  name_en text not null check (not private.is_blank(name_en)),
  name_fr text,
  description_en text,
  description_fr text,
  -- Null is "price on request": the client has not given one.
  price_xaf integer check (price_xaf between 1 and 10000000),
  -- Shows the price as "from", for services priced by length or style.
  price_from boolean not null default false,
  duration_minutes integer check (duration_minutes between 5 and 720),
  photo_path text unique,
  photo_alt_en text,
  photo_alt_fr text,
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint active_needs_both_names
    check (status <> 'active' or not private.is_blank(name_fr)),
  constraint from_needs_price check (not price_from or price_xaf is not null),
  constraint photo_needs_alt check (
    photo_path is null
    or (not private.is_blank(photo_alt_en) and not private.is_blank(photo_alt_fr))
  )
);
create index services_category on public.services (category, sort_order);

create trigger set_updated_at before update on public.services
  for each row execute function private.set_updated_at();
-- Price changes are audited, as for products and sets.
create trigger audit_price after update on public.services
  for each row when (old.price_xaf is distinct from new.price_xaf)
  execute function private.write_audit_log();

alter table public.services enable row level security;
grant select on public.services to anon, authenticated;
grant insert, update, delete on public.services to authenticated;

create policy "Anyone reads active services" on public.services
  for select to anon, authenticated using (status = 'active');
create policy "Staff manage services" on public.services
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- Saves a service's words, price and duration as the caller. A new service
-- starts as a draft. The photo and the status change through their own
-- updates, so an open editor never overwrites them.
create function public.save_service(p_service jsonb)
returns table (id uuid, updated_at timestamptz)
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_service ->> 'id', '')::uuid;
begin
  if not public.is_staff() then
    raise exception using message = 'unauthorised';
  end if;

  begin
    if v_id is null then
      insert into public.services (
        slug, category, name_en, name_fr, description_en, description_fr,
        price_xaf, price_from, duration_minutes, status, sort_order
      ) values (
        p_service ->> 'slug',
        (p_service ->> 'category')::public.service_category,
        p_service ->> 'name_en', p_service ->> 'name_fr',
        p_service ->> 'description_en', p_service ->> 'description_fr',
        (p_service ->> 'price_xaf')::integer,
        coalesce((p_service ->> 'price_from')::boolean, false),
        (p_service ->> 'duration_minutes')::integer,
        'draft',
        -- New services go last in their category.
        coalesce((
          select max(s.sort_order) from public.services s
          where s.category = (p_service ->> 'category')::public.service_category
        ), 0) + 10
      )
      returning services.id into v_id;
    else
      update public.services s set
        category = (p_service ->> 'category')::public.service_category,
        name_en = p_service ->> 'name_en',
        name_fr = p_service ->> 'name_fr',
        description_en = p_service ->> 'description_en',
        description_fr = p_service ->> 'description_fr',
        price_xaf = (p_service ->> 'price_xaf')::integer,
        price_from = coalesce((p_service ->> 'price_from')::boolean, false),
        duration_minutes = (p_service ->> 'duration_minutes')::integer
      where s.id = v_id
        and date_trunc('milliseconds', s.updated_at)
          = date_trunc('milliseconds', (p_service ->> 'updated_at')::timestamptz);
      if not found then
        if exists (select 1 from public.services s where s.id = v_id) then
          raise exception using message = 'edited_elsewhere';
        end if;
        raise exception using message = 'not_found';
      end if;
    end if;
  exception
    when unique_violation then
      raise exception using message = 'duplicate_slug';
    when check_violation or not_null_violation or invalid_text_representation
      or numeric_value_out_of_range then
      raise exception using message = 'invalid_input';
  end;

  return query select s.id, s.updated_at from public.services s where s.id = v_id;
end;
$$;

grant execute on function public.save_service to authenticated;
