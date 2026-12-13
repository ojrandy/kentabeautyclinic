-- Saving products and sets from the dashboard. Each runs as the caller, so
-- row level security applies, and saves a whole edit in one transaction: the
-- price and contents checks run at commit and see the finished edit.
--
-- Errors are codes from docs/API.md: unauthorised, not_found, invalid_input,
-- edited_elsewhere, duplicate_slug, duplicate_size, duplicate_item,
-- size_in_use. Status rules (active_product_needs_price,
-- active_set_needs_items) come from the existing triggers.

create function public.save_product(p_product jsonb, p_variants jsonb)
returns table (id uuid, updated_at timestamptz)
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_product ->> 'id', '')::uuid;
  v_variant jsonb;
  v_variant_id uuid;
  v_keep uuid[] := '{}';
  v_default uuid;
  v_index integer := 0;
begin
  if not public.is_staff() then
    raise exception using message = 'unauthorised';
  end if;
  if jsonb_typeof(p_variants) is distinct from 'array' then
    raise exception using message = 'invalid_input', detail = 'variants';
  end if;

  begin
    if v_id is null then
      -- New products start as drafts; publishing is a separate step.
      insert into public.products (
        slug, category_id, name_en, name_fr, description_en, description_fr,
        benefits_en, benefits_fr, usage_en, usage_fr, precautions_en,
        precautions_fr, ingredients, adults_only, status
      ) values (
        p_product ->> 'slug', (p_product ->> 'category_id')::uuid,
        p_product ->> 'name_en', p_product ->> 'name_fr',
        p_product ->> 'description_en', p_product ->> 'description_fr',
        p_product ->> 'benefits_en', p_product ->> 'benefits_fr',
        p_product ->> 'usage_en', p_product ->> 'usage_fr',
        p_product ->> 'precautions_en', p_product ->> 'precautions_fr',
        p_product ->> 'ingredients',
        coalesce((p_product ->> 'adults_only')::boolean, false), 'draft'
      )
      returning products.id into v_id;
    else
      -- updated_at is what the editor loaded. A colleague's save since then
      -- changes it, and this save would overwrite their work. Compared to the
      -- millisecond, because JavaScript dates keep no finer.
      update public.products p set
        category_id = (p_product ->> 'category_id')::uuid,
        name_en = p_product ->> 'name_en',
        name_fr = p_product ->> 'name_fr',
        description_en = p_product ->> 'description_en',
        description_fr = p_product ->> 'description_fr',
        benefits_en = p_product ->> 'benefits_en',
        benefits_fr = p_product ->> 'benefits_fr',
        usage_en = p_product ->> 'usage_en',
        usage_fr = p_product ->> 'usage_fr',
        precautions_en = p_product ->> 'precautions_en',
        precautions_fr = p_product ->> 'precautions_fr',
        ingredients = p_product ->> 'ingredients',
        adults_only = coalesce((p_product ->> 'adults_only')::boolean, false)
      where p.id = v_id
        and date_trunc('milliseconds', p.updated_at)
          = date_trunc('milliseconds', (p_product ->> 'updated_at')::timestamptz);
      if not found then
        if exists (select 1 from public.products p where p.id = v_id) then
          raise exception using message = 'edited_elsewhere';
        end if;
        raise exception using message = 'not_found';
      end if;
    end if;

    -- The one default size is set last, so the unique index never sees two.
    update public.product_variants v set is_default = false
    where v.product_id = v_id and v.is_default;

    for v_variant in select * from jsonb_array_elements(p_variants) loop
      v_index := v_index + 1;
      v_variant_id := nullif(v_variant ->> 'id', '')::uuid;
      if v_variant_id is null then
        insert into public.product_variants (
          product_id, size_label_en, size_label_fr, price_xaf, available,
          track_stock, stock, low_stock_at, sort_order
        ) values (
          v_id, v_variant ->> 'size_label_en', v_variant ->> 'size_label_fr',
          (v_variant ->> 'price_xaf')::integer,
          coalesce((v_variant ->> 'available')::boolean, true),
          coalesce((v_variant ->> 'track_stock')::boolean, false),
          coalesce((v_variant ->> 'stock')::integer, 0),
          (v_variant ->> 'low_stock_at')::integer, v_index * 10
        )
        returning product_variants.id into v_variant_id;
      else
        -- Stock is left alone: orders change it, so it moves only through
        -- adjust_stock, by a difference.
        update public.product_variants v set
          size_label_en = v_variant ->> 'size_label_en',
          size_label_fr = v_variant ->> 'size_label_fr',
          price_xaf = (v_variant ->> 'price_xaf')::integer,
          available = coalesce((v_variant ->> 'available')::boolean, true),
          track_stock = coalesce((v_variant ->> 'track_stock')::boolean, false),
          low_stock_at = (v_variant ->> 'low_stock_at')::integer,
          sort_order = v_index * 10
        where v.id = v_variant_id and v.product_id = v_id;
        if not found then
          raise exception using message = 'not_found', detail = v_variant_id;
        end if;
      end if;
      v_keep := v_keep || v_variant_id;
      if coalesce((v_variant ->> 'is_default')::boolean, false) then
        v_default := v_variant_id;
      end if;
    end loop;

    -- A size that was ordered, or is in a set, cannot go; it can be switched off.
    delete from public.product_variants v
    where v.product_id = v_id and not (v.id = any (v_keep));

    update public.product_variants v set is_default = true
    where v.id = coalesce(v_default, v_keep[1]);
  exception
    when unique_violation then
      if sqlerrm like '%slug%' then
        raise exception using message = 'duplicate_slug';
      end if;
      raise exception using message = 'duplicate_size';
    when foreign_key_violation then
      if sqlerrm like '%category%' then
        raise exception using message = 'invalid_input', detail = 'category';
      end if;
      raise exception using message = 'size_in_use';
    when check_violation or not_null_violation or invalid_text_representation
      or numeric_value_out_of_range then
      raise exception using message = 'invalid_input';
  end;

  return query select p.id, p.updated_at from public.products p where p.id = v_id;
end;
$$;

-- Adds or removes stock by a difference, so a count made in the shop never
-- overwrites stock an order reserved a moment earlier.
create function public.adjust_stock(p_variant_id uuid, p_delta integer)
returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_stock integer;
begin
  if not public.is_staff() then
    raise exception using message = 'unauthorised';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception using message = 'invalid_input', detail = 'delta';
  end if;
  update public.product_variants v set stock = v.stock + p_delta
  where v.id = p_variant_id and v.stock + p_delta >= 0
  returning v.stock into v_stock;
  if not found then
    if exists (select 1 from public.product_variants v where v.id = p_variant_id) then
      raise exception using message = 'invalid_input', detail = 'stock';
    end if;
    raise exception using message = 'not_found';
  end if;
  return v_stock;
end;
$$;

create function public.save_set(p_set jsonb, p_items jsonb)
returns table (id uuid, updated_at timestamptz)
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_set ->> 'id', '')::uuid;
begin
  if not public.is_staff() then
    raise exception using message = 'unauthorised';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using message = 'invalid_input', detail = 'items';
  end if;

  begin
    if v_id is null then
      insert into public.sets (
        slug, name_en, name_fr, description_en, description_fr, price_xaf,
        status
      ) values (
        p_set ->> 'slug', p_set ->> 'name_en', p_set ->> 'name_fr',
        p_set ->> 'description_en', p_set ->> 'description_fr',
        (p_set ->> 'price_xaf')::integer, 'draft'
      )
      returning sets.id into v_id;
    else
      update public.sets s set
        name_en = p_set ->> 'name_en',
        name_fr = p_set ->> 'name_fr',
        description_en = p_set ->> 'description_en',
        description_fr = p_set ->> 'description_fr',
        price_xaf = (p_set ->> 'price_xaf')::integer
      where s.id = v_id
        and date_trunc('milliseconds', s.updated_at)
          = date_trunc('milliseconds', (p_set ->> 'updated_at')::timestamptz);
      if not found then
        if exists (select 1 from public.sets s where s.id = v_id) then
          raise exception using message = 'edited_elsewhere';
        end if;
        raise exception using message = 'not_found';
      end if;
    end if;

    -- Contents are replaced whole. Orders keep their own copy of what a set
    -- held, so this never changes a past order.
    delete from public.set_items i where i.set_id = v_id;
    insert into public.set_items (set_id, variant_id, quantity)
    select v_id, (item ->> 'variant_id')::uuid, (item ->> 'quantity')::integer
    from jsonb_array_elements(p_items) as item;
  exception
    when unique_violation then
      if sqlerrm like '%slug%' then
        raise exception using message = 'duplicate_slug';
      end if;
      raise exception using message = 'duplicate_item';
    when foreign_key_violation then
      raise exception using message = 'invalid_input', detail = 'items';
    when check_violation or not_null_violation or invalid_text_representation
      or numeric_value_out_of_range then
      raise exception using message = 'invalid_input';
  end;

  return query select s.id, s.updated_at from public.sets s where s.id = v_id;
end;
$$;

grant execute on function
  public.save_product, public.adjust_stock, public.save_set
to authenticated;
