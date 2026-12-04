-- Who can read and write what. Row level security is on for every table.
-- Visitors are `anon`. Staff and owners are both `authenticated`, and their
-- profile decides the rest, so a login alone gives nothing extra.

alter table public.profiles enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.payment_accounts enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.sets enable row level security;
alter table public.set_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.stock_reservations enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.order_events enable row level security;
alter table public.email_outbox enable row level security;
alter table public.rate_limits enable row level security;

-- Functions ----------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_staff, public.is_owner to authenticated;
grant execute on function
  public.review_payment_proof,
  public.set_delivery_quote,
  public.advance_order,
  public.cancel_order,
  public.add_order_note
to authenticated;
grant execute on function
  public.create_order,
  public.submit_payment_proof,
  public.check_rate_limit
to service_role;

-- The server's secret key ---------------------------------------------------

grant select, insert, update, delete on all tables in schema public
  to service_role;

-- Catalogue ----------------------------------------------------------------

grant select on
  public.categories, public.products, public.product_variants,
  public.product_images, public.sets, public.set_items, public.delivery_zones
to anon, authenticated;
grant insert, update, delete on
  public.categories, public.products, public.product_variants,
  public.product_images, public.sets, public.set_items
to authenticated;

create policy "Anyone reads categories" on public.categories
  for select to anon, authenticated using (true);
create policy "Anyone reads active products" on public.products
  for select to anon, authenticated using (status = 'active');
create policy "Anyone reads sizes of active products" on public.product_variants
  for select to anon, authenticated using (exists (
    select 1 from public.products p
    where p.id = product_id and p.status = 'active'
  ));
create policy "Anyone reads photos of active products" on public.product_images
  for select to anon, authenticated using (exists (
    select 1 from public.products p
    where p.id = product_id and p.status = 'active'
  ));
create policy "Anyone reads active sets" on public.sets
  for select to anon, authenticated using (status = 'active');
create policy "Anyone reads contents of active sets" on public.set_items
  for select to anon, authenticated using (exists (
    select 1 from public.sets s where s.id = set_id and s.status = 'active'
  ));

create policy "Staff manage categories" on public.categories
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage products" on public.products
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage sizes" on public.product_variants
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage photos" on public.product_images
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage sets" on public.sets
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff manage set contents" on public.set_items
  for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- Orders: staff read here and change through functions ----------------------

grant select on
  public.orders, public.order_items, public.stock_reservations,
  public.payment_proofs, public.order_events
to authenticated;

create policy "Staff read orders" on public.orders
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read order items" on public.order_items
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read reservations" on public.stock_reservations
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read payment proofs" on public.payment_proofs
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read order history" on public.order_events
  for select to authenticated using ((select public.is_staff()));

-- Settings and people -------------------------------------------------------

grant insert, update, delete on public.delivery_zones to authenticated;
grant select, insert, update, delete on
  public.profiles, public.payment_accounts
to authenticated;
grant select, update on public.site_settings to authenticated;
grant select on public.audit_log to authenticated;

create policy "Anyone reads active zones" on public.delivery_zones
  for select to anon, authenticated using (active);
create policy "Staff read all zones" on public.delivery_zones
  for select to authenticated using ((select public.is_staff()));
create policy "Owners manage zones" on public.delivery_zones
  for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Staff read payment accounts" on public.payment_accounts
  for select to authenticated using ((select public.is_staff()));
create policy "Owners manage payment accounts" on public.payment_accounts
  for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Staff read their own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) and (select public.is_staff()));
create policy "Owners manage profiles" on public.profiles
  for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Staff read settings" on public.site_settings
  for select to authenticated using ((select public.is_staff()));
create policy "Owners change settings" on public.site_settings
  for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Owners read the audit log" on public.audit_log
  for select to authenticated using ((select public.is_owner()));

-- email_outbox and rate_limits have no policies on purpose: server only.

-- New orders appear in the dashboard live. Realtime applies the policy above.
alter publication supabase_realtime add table public.orders;
