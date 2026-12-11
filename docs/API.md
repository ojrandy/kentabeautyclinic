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
| `createOrder` | Items as kind, ID and quantity; name, phone, optional email, zone ID, address, optional note, method, idempotency key, locale, and the `website` honeypot | Order number and the order link's token; the page is `/[locale]/order/[token]` |
| `createProofUpload` | Order token, file type (`image/jpeg`, `image/png`, `image/webp`), file size up to 5 MB | Signed upload URL and the path `<order id>/<random id>.<ext>` |
| `submitPaymentProof` | Order token, transaction ID, path | New order status; the response also carries the refreshed order page |

- `createOrder` ignores any price sent by the client: the schema has no price field, and the database prices every line.
- Phone numbers are stored in E.164 (`+237675527368`). Nine digits starting with 6 or 2, with or without 237, +237 or 00237, are read as Cameroon; other countries need their code (`features/checkout/phone.ts`).
- A filled honeypot returns `invalid_input` and creates nothing.
- The browser keeps one idempotency key per order (in `sessionStorage`, with the draft) until an order succeeds, including after a refusal, because a refused attempt never creates an order. A double tap or a retry after a lost reply returns the first order. When the address is over its limit, a retry whose key already has an order still gets that order.
- Field problems come back as `fieldErrors` with keys from `checkout.errors`. When the database names an item (`out_of_stock`, `unavailable_product`), its ID is in `itemId`.
- The address for rate limiting is the first `x-forwarded-for` entry, which Vercel sets. Only an HMAC of it is stored.
- The order token is `HMAC-SHA256(ORDER_LINK_SECRET, idempotency key)`, and the database stores only its SHA-256 hash. A retry and a later email can then rebuild the same link without storing it. Add `ORDER_LINK_SECRET` in 3.5.
- Cash on delivery is refused where the zone does not allow it. Mobile money is refused if the method has no active account.
- Screenshots go directly to private storage, so they do not pass through the server function's body limit. The browser checks that the file decodes as an image and shrinks anything over 1.5 MB or 2000 px on its longest side to a JPEG, uploading with `XMLHttpRequest` for progress.
- `submitPaymentProof` downloads the stored file and reads its first bytes (`sniffImage` in `features/orders/proof.ts`). A file over 5 MB, or one that is not JPEG, PNG or WebP whatever its name, is deleted and refused with `invalid_file`. Only then does it call `submit_payment_proof`, and it calls `refresh()` so the page updates in the same response.
- Both proof actions work only while the order is `awaiting_payment` by mobile money (`invalid_transition` otherwise). Sending the same proof again after a lost reply returns the order's current status. A file already uploaded is not uploaded again when only the details are resent.
- Transaction IDs need at least four letters or digits once spaces and symbols are removed, as in the database.
- The three order actions are rate limited. Limits are in [SECURITY.md](SECURITY.md). `loadCartLines` needs no limit: it changes nothing and reads only the cached catalogue.

## Admin actions

| Area | Actions | Role |
|---|---|---|
| Session | `signIn`, `signOut`, `requestPasswordReset`, `setPassword` | Any |
| Orders | `advanceOrder`, `cancelOrder`, `setDeliveryQuote`, `addOrderNote`, `resendOrderEmail` | Staff |
| Payments | `approvePayment`, `rejectPayment`, `getProofUrl` | Staff |
| Catalogue | `saveProduct`, `setProductStatus`, `saveVariant`, `adjustStock`, `uploadProductImage`, `reorderImages`, `saveSet` | Staff |
| Delivery | `saveDeliveryZone` | Owner |
| Payment accounts | `savePaymentAccount` | Owner |
| Settings and staff | `saveSettings`, `inviteStaff`, `setStaffRole`, `deactivateStaff` | Owner |

Rejecting a payment needs a reason, which the customer sees. Approving needs a ticked statement that the money was seen in the clinic's account.

The order desk's actions are in `features/order-desk/server/actions.ts`. Each takes an object, checks it with Zod, calls `requireStaffAction()`, then one database function as the signed-in person, and returns `{ ok: true, data }` or `{ ok: false, code, fieldErrors? }`. A success re-renders the page in the same response (`refresh()`).

| Action | Input | Calls |
|---|---|---|
| `advanceOrder` | `orderId`, `from` (the status the page showed) | `advance_order`. A double tap or a colleague's earlier move gets `invalid_transition` |
| `cancelOrder` | `orderId`, optional `reason` (up to 1,000) | `cancel_order`, then refreshes the `catalogue` tag, since reserved stock went back on sale |
| `setDeliveryQuote` | `orderId`, `feeXaf` (digits or a whole number, 0 to 10,000,000; an empty field is refused, not read as 0) | `set_delivery_quote` |
| `addOrderNote` | `orderId`, `note` (1 to 1,000) | `add_order_note` |
| `approvePayment` | `proofId`, `seenMoney: true` | `review_payment_proof` approving. Without the tick it is refused before the database |
| `rejectPayment` | `proofId`, `reason` (1 to 500, shown to the customer) | `review_payment_proof` rejecting |
| `getProofUrl` | `proofId` | A fresh 60-second signed link to the screenshot; changes nothing |

- `invalid_transition` also re-renders the page, so it shows what the colleague did. The second of two simultaneous approvals gets it, because `review_payment_proof` re-reads the proof under the order's lock.
- `duplicate_transaction` means that transaction ID was already approved for the same method on another order.
- A database message outside the list becomes `server_error`.

**Live orders.** The dashboard subscribes to Realtime changes on `orders` with the browser client, after handing it the session (`features/order-desk/realtime.ts`). Without that, a channel can join before supabase-js passes the session on, join as a visitor, and receive nothing under row level security. `OrdersLive` (in the dashboard layout) shows a notice for each new order on any dashboard page, with an optional chime, and refreshes the order list on any change. After a lost connection it says so, retries after 2, 5, 10 and then every 30 seconds, or at once when the browser is back online, and refreshes when it reconnects, because changes made while it was away send no event. `OrderWatch` refreshes an open order page when the order changes and says so, unless this browser made the change in the last 8 seconds.

Every staff action starts with `requireStaffAction()` and every owner action with `requireOwnerAction()` (`features/admin/server/auth.ts`), and returns their `unauthorised` refusal as its result. See [SECURITY.md](SECURITY.md), "Staff accounts".

The session actions are in `features/admin/server/auth-actions.ts`. They take `FormData` for `useActionState` and return `{ ok: true }` or `{ ok: false, code, fieldErrors? }`; success redirects instead where it moves on.

| Action | Input | Result |
|---|---|---|
| `signIn` | `email`, `password` | Redirect to `/admin`. `invalid_credentials`, `unauthorised` (no active profile: signed straight out), `rate_limited` |
| `signOut` | None | Redirect to `/admin/sign-in` |
| `requestPasswordReset` | `email` | `{ ok: true }` whether or not the address has an account. Supabase emails the link. `rate_limited` |
| `setPassword` | `password`, `confirm`, and from an email link `tokenHash` and `type` (`invite`, `recovery`) | Redirect to `/admin`. `link_expired`, `weak_password`, `same_password`, `unauthorised`. When the link was used but the password was refused, `linkUsed: true` tells the form to retry without it |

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

Session only: `invalid_credentials`, `link_expired`, `weak_password`, `same_password`.
