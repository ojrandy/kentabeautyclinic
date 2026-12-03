# Database

Supabase Postgres. This is the target design. Migrations in `supabase/migrations` become the truth once written, and this file must match them.

## Conventions

- Money is a whole number of FCFA in columns ending `_xaf`. Never use floats.
- Primary keys are `uuid`. Times are `timestamptz`.
- Translated text uses paired columns, `name_en` and `name_fr`.
- Every table has row level security enabled.
- Never edit a migration that has been pushed. Add a new one.

## Tables

**Catalogue**

| Table | Main columns |
|---|---|
| `categories` | `slug`, `name_en`, `name_fr`, `sort_order` |
| `products` | `slug`, `category_id`, names, descriptions, benefits, usage and precautions in both languages, `ingredients`, `status` (`draft`, `active`, `archived`), `adults_only`, `showroom_key`, `sort_order` |
| `product_variants` | `product_id`, `size_label`, `price_xaf` (null until known), `is_default`, `available`, `track_stock`, `stock`, `low_stock_at` |
| `product_images` | `product_id`, `path`, `alt_en`, `alt_fr`, `sort_order` |
| `sets` | `slug`, names and descriptions, `price_xaf`, `status`, `sort_order` |
| `set_items` | `set_id`, `variant_id`, `quantity` |

A product cannot become `active` without at least one priced variant and both names. Stock starts untracked, because the client has not supplied counts; `available` then works as a simple on/off switch.

**Orders**

| Table | Main columns |
|---|---|
| `orders` | `number` (`KBC-000123`), `access_token_hash`, `idempotency_key` (unique), customer name, phone, optional email, `locale`, zone and address snapshot, `subtotal_xaf`, `delivery_fee_xaf` (null until quoted), `total_xaf`, `payment_method`, `status`, `customer_note` |
| `order_items` | `order_id`, `variant_id` or `set_id`, name and size snapshot, `unit_price_xaf`, `quantity` |
| `payment_proofs` | `order_id`, `transaction_id`, `storage_path`, `status` (`pending`, `approved`, `rejected`), `rejection_reason`, `reviewed_by`, `reviewed_at` |
| `order_events` | `order_id`, `type`, `from_status`, `to_status`, `actor_id`, `note`, `created_at` |

**Operations**

| Table | Main columns |
|---|---|
| `profiles` | `id` (auth user), `full_name`, `role` (`owner`, `staff`), `active` |
| `delivery_zones` | names, `mode` (`fixed`, `quote`), `fee_xaf`, `cod_allowed`, `active`, `sort_order` |
| `payment_accounts` | `method` (`mtn_momo`, `orange_money`), `number`, `account_name`, `active` |
| `site_settings` | One row: order email, WhatsApp numbers, announcement text |
| `email_outbox` | `dedupe_key` (unique), `template`, `recipient`, `locale`, `payload`, `status`, `attempts`, `next_attempt_at`, `last_error` |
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

## Functions

| Function | Does |
|---|---|
| `create_order` | Prices, reserves stock, creates order, items, event and emails in one transaction. Repeating an idempotency key returns the first order. |
| `submit_payment_proof` | Adds a proof and moves the order to `payment_review` |
| `review_payment_proof` | Approves or rejects. Approval records who did it. |
| `set_delivery_quote` | Sets the fee and total, then moves to `awaiting_payment` |
| `advance_order` | Makes the next allowed status change |
| `cancel_order` | Cancels and returns reserved stock |
| `is_staff`, `is_owner` | Used by security policies |

- Tracked stock is reserved when the order is created and returned on cancellation. A set reserves each item inside it.
- Transaction IDs are normalised before comparison. A reused one raises a warning during review, and the same ID cannot be approved twice for one method.
- Only the server may call `create_order` and `submit_payment_proof`. `execute` is revoked from public roles.

## Access

| Data | Visitor | Staff | Owner |
|---|---|---|---|
| Active catalogue, active zones | Read | Read and write catalogue, read zones | All |
| Payment accounts | None; the server shows them on the order page | Read | All |
| Orders, proofs, customers | None; the server checks the order token | Read, change through functions | Same |
| Profiles, settings | None | Read own profile and settings | All |
| Audit log | None | None | Read |

## Storage

| Bucket | Access |
|---|---|
| `product-images` | Public read, staff write |
| `payment-proofs` | Private. Server-issued signed upload, short signed links for staff. |

## Workflow

Docker is not installed, so there is no local Supabase stack. Use a separate development project in the cloud.

```bash
npx supabase login
npx supabase link --project-ref <dev-ref>
npx supabase migration new <name>
npm run db:push
npm run db:types
```
