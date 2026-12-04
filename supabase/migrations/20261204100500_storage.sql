-- Product photos are public. Payment screenshots are private.

insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 5242880,
    array['image/jpeg', 'image/png', 'image/webp']);

-- A public bucket serves its files by address without a policy. These let staff
-- list and replace them.
create policy "Staff read product images" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_staff()));
create policy "Staff add product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_staff()));
create policy "Staff replace product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_staff()))
  with check (bucket_id = 'product-images' and (select public.is_staff()));
create policy "Staff delete product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_staff()));

-- Customers upload through a signed address made by the server, so there is no
-- insert policy. Staff need read access to create their short links.
create policy "Staff read payment proofs" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and (select public.is_staff()));
