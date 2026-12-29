# Database

Supabase Postgres. The migrations in `supabase/migrations` are the truth, and this file must match them. They are tested locally and pushed to the linked project.

## Conventions

- Money is a whole number of FCFA in columns ending `_xaf`. Never use floats.
- Primary keys are `uuid`. Times are `timestamptz`.
- Translated text uses paired columns, `name_en` and `name_fr`.
- Every table has row level security enabled.
- New tables and functions start closed. Grant access on purpose in the migration that adds them.
- Helpers that the API must never expose live in the `private` schema.
- Never edit a migration that has been pushed. Add a new one.

## Tables

**Catalogue**

| Table | Main columns |
|---|---|
| `categories` | `slug`, `name_en`, `name_fr`, `sort_order` |
| `products` | `slug`, `category_id`, names, descriptions, benefits, usage and precautions in both languages, `ingredients`, `status` (`draft`, `active`, `archived`), `adults_only`, `showroom_key`, `sort_order` |
| `product_variants` | `product_id`, `size_label_en`, `size_label_fr`, `price_xaf` (null until known), `is_default`, `available`, `track_stock`, `stock`, `low_stock_at` |
| `product_images` | `product_id`, `path`, `alt_en`, `alt_fr`, `sort_order` |
| `sets` | `slug`, names and descriptions, `price_xaf`, `status`, `sort_order` |
| `set_items` | `set_id`, `variant_id`, `quantity` |
| `services` | `slug`, `category` (`makeup`, `spa-massage`, `hair`, `nails`), names and descriptions in both languages, `price_xaf` (null is "price on request"), `price_from`, `duration_minutes` (5 to 720), `photo_path` with `photo_alt_en` and `photo_alt_fr`, `status`, `sort_order` |

`benefits_en` and `benefits_fr` hold one benefit per line. `ingredients` is one column, because ingredient names are printed in one language.

`showroom_key` is set only on products shown in the showroom renders. It matches the product's name in the hall layout and tap areas. Which hall a product sits in comes from the showroom layout in code, so categories have no showroom column. A product without a key appears only in the shop.

A service is booked on WhatsApp and never ordered, so nothing points at it. It cannot be `active` without its French name; `price_from` needs a price, and a photo needs a description in both languages. Its category list is the `service_category` type, matched by `SERVICE_CATEGORIES` in `src/config/services.ts`.

A product cannot become or stay `active` without at least one priced variant and both names. A set needs a price, both names and contents. Products, sizes and sets that were ordered cannot be deleted; archive them. Stock starts untracked, because the client has not supplied counts; `available` then works as a simple on/off switch.

**Orders**

| Table | Main columns |
|---|---|
| `orders` | `number` (`KBC-000123`), `access_token_hash`, `idempotency_key` (unique), customer name, phone, optional email, `locale`, zone and address snapshot, `subtotal_xaf`, `delivery_fee_xaf` (null until quoted), `total_xaf` (calculated column), `payment_method`, `status`, `customer_note` |
| `order_items` | `order_id`, `variant_id` or `set_id`, name and size snapshot in both languages, `unit_price_xaf`, `quantity`, `line_total_xaf` |
| `stock_reservations` | `order_id`, `variant_id`, `quantity`: exactly what the order took, so cancelling returns the right amount even if a set has changed |
| `payment_proofs` | `order_id`, `method`, `transaction_id`, `transaction_key` (the ID in capitals without spaces or symbols), `storage_path`, `status` (`pending`, `approved`, `rejected`), `rejection_reason`, `reviewed_by`, `reviewed_at` |
| `order_events` | `order_id`, `type`, `from_status`, `to_status`, `actor_id`, `note`, `created_at` |

**Operations**

| Table | Main columns |
|---|---|
| `profiles` | `id` (auth user), `full_name`, `role` (`owner`, `staff`), `active` |
| `delivery_zones` | names, `mode` (`fixed`, `quote`), `fee_xaf` (fixed only), `cod_allowed` (fixed only), `active`, `sort_order` |
| `payment_accounts` | `method` (`mtn_momo`, `orange_money`), `number`, `account_name`, `active` |
| `site_settings` | One row: order email, WhatsApp numbers, announcement text |
| `email_outbox` | `dedupe_key` (unique), `template`, `order_id`, `recipient` (null for clinic emails: the sender uses the current order address), `locale`, `payload`, `status`, `attempts`, `next_attempt_at` (when due, or when a claim's lease ends), `claim_id` (the sending run holding it), `last_error` (a code), `sent_at` |
| `audit_log` | `actor_id`, `action`, `entity`, `entity_id`, `before`, `after` |
| `rate_limits` | `key`, `window_start`, `count` |

## Order status

```
Cash on delivery   new ─────────────────────────────► confirmed
Mobile money       awaiting_payment ► payment_review ► confirmed
                          ▲  proof rejected  │
                          └──────────────────┘
Quoted zone        awaiting_quote ► awaiting_payment
All                confirmed ► preparing ► out_for_delivery ► delivered
                   any status before delivered ► cancelled
```

Status changes only through database functions that check the caller, the current status and the allowed move, then write an `order_events` row.

**Sales** are the products (`subtotal_xaf`) of orders that reached `confirmed` and are not cancelled. Each counts on the local date of its confirmation event, in Africa/Douala (UTC+1, no summer time). Delivery fees are summed apart. A sale cancelled later leaves the past totals.

## Functions

| Function | Does |
|---|---|
| `create_order` | Prices, reserves stock, creates order, items, event and emails in one transaction. Repeating an idempotency key returns the first order. |
| `submit_payment_proof` | Adds a proof and moves the order to `payment_review` |
| `review_payment_proof` | Approves or rejects. Approval records who did it. |
| `set_delivery_quote` | Sets the fee and total, then moves to `awaiting_payment` |
| `advance_order` | Makes the next allowed status change. The caller passes the status it was showing, so a double tap moves one step. |
| `cancel_order` | Cancels and returns reserved stock |
| `add_order_note` | Adds a staff note to the history |
| `check_rate_limit` | Counts an attempt and says whether it is allowed |
| `is_staff`, `is_owner` | Used by security policies |
| `staff_names` | Ids to names, for the order history. Only active staff and owners get rows, because staff may read only their own profile |
| `save_service` | As the caller, staff only. Saves a service's category, names, descriptions, price, `price_from` and duration. A new one is a draft placed last in its category. Never changes the photo or status. `edited_elsewhere` as for sets, `duplicate_slug`, `invalid_input` |
| `save_product`, `save_set` | Save a product with all its sizes, or a set with its contents, in one transaction as the caller. Refuse a save over a newer one (`edited_elsewhere`, compared to the millisecond). Never change stock; never remove an ordered size |
| `adjust_stock` | Adds or removes stock by a difference, never below 0 |
| `order_status_counts` | Orders per status, for the order desk's tabs. Runs as the caller, so row level security decides what is counted |
| `confirmed_orders_between` | As the caller. Orders whose first move to `confirmed` falls between two local dates in Africa/Douala, both included, and that are not cancelled now, with their products total and delivery fee. `invalid_range` when reversed, empty or over 367 days. A partial index on `order_events (created_at, order_id) where to_status = 'confirmed'` serves it |
| `sales_totals`, `sales_series`, `best_sellers` | As the caller, built on `confirmed_orders_between`. Totals (orders, products, delivery apart); one row per hour, day or week with empty ones filled (`hour` only up to 7 days); and sizes and sets ranked by units, then money, named as on their latest order |
| `customer_list` | As the caller. Orders grouped by phone: latest name and email, orders, confirmed orders and their products total, first and last order, and the number of matches for paging. Matches any name used or at least three phone digits; `p_phone` picks one customer |
| `save_payment_account` | Server only (`service_role`). Takes the owner's id after the server has checked their password, checks they are an active owner, updates the method's account (or adds the first), refuses a stale save (`edited_elsewhere`), and queues `payment-account-clinic`. Saving the same values changes nothing |
| `save_delivery_zone`, `order_delivery_zones` | As the caller, owners only. A new zone goes last; a quoted zone gets no fee and no cash on delivery. Reordering writes only rows whose place changes |
| `save_site_settings` | As the caller, owners only, with a version check |
| `claim_emails` | Server only. Claims up to `p_limit` due emails for one sending run (`for update skip locked`), marks them `sending` with a lease (`next_attempt_at`, default five minutes), counts the attempt and gives them one `claim_id`. A row whose run died is due again when its lease ends; one that died on its last attempt becomes `failed` |
| `finish_email` | Server only. Records one attempt for the run holding the claim: `sent`, back to `queued` after the next wait (1, 5, 15, 60, 180, 360, 720 minutes), or `failed` after the eighth attempt or a permanent refusal. Returns false if another run took the row over |
| `resend_order_email` | Staff. Queues a fresh copy of one of an order's emails to the current address. `already_queued` while a copy of that email waits; `no_recipient` without a customer address |

- Tracked stock is reserved when the order is created and returned on cancellation. A set reserves each item inside it.
- Transaction IDs are normalised before comparison. A reused one raises a warning during review, and the same ID cannot be approved twice for one method.
- Functions raise the codes in [API.md](API.md) as their error message. The detail may name the field or the item.
- The database also refuses to remove the last owner (`last_owner`), the last price of an active product (`active_product_needs_price`) and the contents of an active set (`active_set_needs_items`).
- Changes to payment accounts, zones, settings, profiles and prices (sizes, sets and services) are written to `audit_log` automatically. The actor is the signed-in user, or for `save_payment_account` the owner it names (in the transaction setting `kenta.actor_id`).
- Nobody writes `payment_accounts` directly, owners included: a stolen session must not be able to change where customers send money.
- `site_settings` holds up to 5 WhatsApp numbers in E.164, and the announcement in both languages or neither, up to 160 characters each.
- Orders copy the zone's fee when placed, so a new fee applies to new orders only.
- Only the server may call `create_order`, `submit_payment_proof` and `check_rate_limit`. `execute` is revoked from public roles.

## Access

| Data | Visitor | Staff | Owner |
|---|---|---|---|
| Active catalogue, active zones, active services | Read | Read and write catalogue and services, read zones | All |
| Payment accounts | None; the server shows them on the order page | Read | Read; change only through the server (`save_payment_account`) |
| Orders, proofs, customers | None; the server checks the order token | Read, change through functions | Same |
| Profiles, settings | None | Read own profile and settings; colleagues' names through `staff_names` | All |
| Audit log | None | None | Read |
| Email queue | None | Read an order's emails (some columns), through `resend_order_email` | Same |
| Rate limits | None | None | None; server only |

## Storage

| Bucket | Access |
|---|---|
| `product-images` | Public read, staff write |
| `payment-proofs` | Private. Server-issued signed upload, short signed links for staff. |

## Workflow

`npm run test:db` applies every migration to an empty, temporary Postgres 17 and tests it. It needs no Docker, account or keys. `supabase/tests/supabase-shim.sql` stands in for the parts of Supabase that the migrations use.

Docker is not installed, so there is no local Supabase stack. The cloud project `kentabeautyclinic` (`tshatuguepzicqatbbtg`, West EU) is linked and serves as the development database until launch, then becomes production. Everything in it before launch is test data and is wiped in [DEPLOYMENT](DEPLOYMENT.md) step 3. See PROGRESS, 2026-12-09.

The Supabase command line tool (version 3) targets a local stack by default, so `db:push` and `db:types` pass `--remote`. Check the target line it prints before confirming a push. `src/types/database.ts` is generated from the linked project.

Public sign-up must be off in the project's Auth settings: staff accounts are created by the owner.

```bash
npx supabase login
npx supabase link --project-ref tshatuguepzicqatbbtg
npx supabase migration new <name>
npm run db:push
npm run db:types
```

## Seed

`npm run seed` loads the launch catalogue, its photos and the delivery zones into the linked project. It only adds rows, so running it again changes nothing and never overwrites a dashboard edit. `supabase/tests/seed.db.test.ts` checks every price against the price list, the set totals, a second run and an edit surviving it. Details in [supabase/seed/README.md](../supabase/seed/README.md).
