# Server interface

Server actions are for our own UI. Route handlers are for other callers. This is the target contract; update it whenever a signature changes.

## Rules for every action

1. Validate input with a Zod schema.
2. Check the session and role inside the action. A protected page does not protect its actions.
3. Return `{ ok: true, data }` or `{ ok: false, code, fieldErrors? }`. The UI translates `code`. Never return raw database errors.
4. Revalidate only what changed.

## Public actions

| Action | Input | Result |
|---|---|---|
| `loadCartLines` | Cart lines as kind (`variant` or `set`) and ID, at most 30 | Each line's status (`available`, `sold_out`, `unpriced`, `gone`), name, size, price and photo, from the cached public catalogue |
| `createOrder` | Items as variant or set ID and quantity, customer, zone ID, address, method, idempotency key, locale | Order number and private order link |
| `createProofUpload` | Order token, file type, file size | Signed upload URL and path |
| `submitPaymentProof` | Order token, transaction ID, path | New order status |

- `createOrder` ignores any price sent by the client.
- The order token is `HMAC-SHA256(ORDER_LINK_SECRET, idempotency key)`, and the database stores only its SHA-256 hash. A retry and a later email can then rebuild the same link without storing it. Add `ORDER_LINK_SECRET` in 3.5.
- Cash on delivery is refused where the zone does not allow it. Mobile money is refused if the method has no active account.
- Screenshots go directly to private storage, so they do not pass through the server function's body limit. The server then checks the real file type and size before accepting the proof.
- The three order actions are rate limited. Limits are in [SECURITY.md](SECURITY.md). `loadCartLines` needs no limit: it changes nothing and reads only the cached catalogue.

## Admin actions

| Area | Actions | Role |
|---|---|---|
| Session | `signIn`, `signOut` | Any |
| Orders | `advanceOrder`, `cancelOrder`, `setDeliveryQuote`, `addOrderNote`, `resendOrderEmail` | Staff |
| Payments | `approvePayment`, `rejectPayment`, `getProofUrl` | Staff |
| Catalogue | `saveProduct`, `setProductStatus`, `saveVariant`, `adjustStock`, `uploadProductImage`, `reorderImages`, `saveSet` | Staff |
| Delivery | `saveDeliveryZone` | Owner |
| Payment accounts | `savePaymentAccount` | Owner |
| Settings and staff | `saveSettings`, `inviteStaff`, `setStaffRole`, `deactivateStaff` | Owner |

Rejecting a payment needs a reason, which the customer sees. Approving needs a ticked statement that the money was seen in the clinic's account.

## Route handlers

| Route | Caller | Protection |
|---|---|---|
| `POST /api/cron/emails` | Scheduled job every five minutes | `Authorization: Bearer CRON_SECRET` |
| `GET /api/health` | Uptime monitor | None; reveals only `ok` |

## Emails

Each is written in English and French and sent through `email_outbox`.

| Template | To | When |
|---|---|---|
| `order-received-clinic` | Clinic order address | Order created |
| `order-received-customer` | Customer, if email given | Order created; includes the order link |
| `payment-proof-clinic` | Clinic | Proof submitted |
| `quote-ready` | Customer | Delivery fee set |
| `payment-confirmed`, `payment-rejected` | Customer | Proof reviewed |
| `order-status` | Customer | Out for delivery, delivered, cancelled |

Email is optional for customers. For those without one, the order screen offers "Save this link" and the dashboard offers a ready-written WhatsApp message.

## Error codes

`invalid_input`, `unauthorised`, `not_found`, `rate_limited`, `out_of_stock`, `unavailable_product`, `cod_not_allowed`, `payment_method_unavailable`, `invalid_transition`, `invalid_file`, `duplicate_transaction`, `server_error`
