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
| Catalogue | `saveProduct`, `setProductStatus`, `deleteProduct`, `adjustStock`, `setVariantAvailable`, `addProductImage`, `updateImageAlt`, `reorderImages`, `deleteImage`, `saveSet`, `setSetStatus`, `deleteSet` | Staff |
| Services | `saveService`, `setServiceStatus`, `deleteService`, `setServicePhoto`, `updateServicePhotoAlt`, `removeServicePhoto` | Staff |
| Delivery | `saveDeliveryZone`, `orderDeliveryZones` | Owner |
| Payment accounts | `savePaymentAccount` | Owner |
| Settings and staff | `saveClinicDetails`, `inviteStaff`, `makeSignInLink`, `setStaffRole`, `setStaffActive` | Owner |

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
| `resendOrderEmail` | `emailId` (one of the order's emails) | `resend_order_email`: queues a fresh copy, to the order's current customer address or the clinic's current order address. `already_queued` while a copy of that email waits; `no_recipient` if the customer has no address |

Every desk action that succeeds also calls `sendEmailsAfterResponse()`, so an email the move queued goes out a moment later (see "Emails").

- `invalid_transition` also re-renders the page, so it shows what the colleague did. The second of two simultaneous approvals gets it, because `review_payment_proof` re-reads the proof under the order's lock.
- `duplicate_transaction` means that transaction ID was already approved for the same method on another order.
- A database message outside the list becomes `server_error`.

**Catalogue.** The editor's actions are in `features/catalogue-editor/server/actions.ts`. Each checks the input with Zod, calls `requireStaffAction()`, writes as the signed-in person, and then calls `updateTag("catalogue")`, so the next visit to the shop, showroom or cart reads the change instead of the five-minute cache.

| Action | Input | Does |
|---|---|---|
| `saveProduct` | optional `id` and `updatedAt` (the version the editor loaded), and the form's `values`: names, text, ingredients, adults only, category and sizes | `save_product`: the product and all its sizes in one transaction. A new product is a draft whose address comes from its English name (a number is added on a clash). `edited_elsewhere` if a colleague saved since `updatedAt`; `size_in_use` if a removed size was ordered or is in a set; `duplicate_size` |
| `setProductStatus` | `id`, `status` (`draft`, `active`, `archived`) | Publishing first returns `cannot_publish` with `problems` (`nameFr`, `price`) instead of letting the database refuse |
| `deleteProduct` | `id` | Deletes a never-ordered product and its photo files; `in_use` if an order or a set uses it |
| `adjustStock` | `variantId`, `delta` (a whole number, not 0) | `adjust_stock`: adds or removes, never below 0, so a count never overwrites stock an order just reserved. Returns the new stock |
| `setVariantAvailable` | `variantId`, `available` | The list's quick switch. Also marks the product changed, so an editor open elsewhere cannot save the old switch back |
| `addProductImage` | `productId`, `stagingPath` (`staging/<uuid>.<jpg|png|webp>`), `altEn`, `altFr` | The browser shrinks the photo below 5 MB and uploads it to `product-images/staging/` with the staff session. The server checks its first bytes, makes the 1200 × 1500 WebP (`lib/images/product-photo.ts`, the seed's treatment), stores it at `products/<slug>/<uuid>.webp`, lists it last, and always deletes the staged file, along with any staged file older than an hour (a page that closed mid-upload). `invalid_file` otherwise |
| `updateImageAlt`, `reorderImages`, `deleteImage` | photo id and descriptions; `productId` and every photo id in order; photo id | Descriptions are required in both languages; deleting removes the file too |
| `saveSet`, `setSetStatus`, `deleteSet` | as for products; a set's `values` are names, descriptions, price and items (size id and quantity, 1 to 20) | `save_set` replaces the contents whole. Publishing needs `nameFr`, a price and items |
| `saveService`, `setServiceStatus`, `deleteService` | as for sets; a service's `values` are category, names, descriptions, price (empty for "price on request"), `priceFrom` and duration (5 to 720 minutes, or empty) | In `features/catalogue-editor`, beside products and sets. `save_service` saves the words, price and duration only, never the photo or status. Publishing needs `nameFr`. Services are never ordered, so any of them can be deleted, with its photo. Each expires the `services` cache tag, so `/services` and the showroom show the change on the next request |
| `setServicePhoto`, `updateServicePhotoAlt`, `removeServicePhoto` | `serviceId` and `stagingPath`; `id`, `altEn`, `altFr`; `id` | One photo per service, staged and processed like a product photo, stored at `services/<slug>/<uuid>.webp` in `product-images`. A new photo replaces the old one, whose file is deleted, and is described by the service's names. Each saves the service's row, which reloads the editor, so the editor holds them until its own changes are saved |

Field errors come back as `fieldErrors` keyed by path, such as `sizes.0.price`, with keys from `admin.catalogue.errors`.

**Settings.** In `features/settings/server/actions.ts`. Each checks its input with Zod, calls `requireOwnerAction()`, then saves, expires the cache the public pages read, and calls `refresh()`. A save over a colleague's newer one gets `edited_elsewhere` and the page refreshes to show theirs.

| Action | Input | Does |
|---|---|---|
| `savePaymentAccount` | `values` (`method` `mtn_momo` or `orange_money`, `number`, `accountName`, `active`), `updatedAt` (the version shown, or null when there was no account), `password` | Counts the attempt (5 per 15 minutes per owner, `rate_limited`), checks the password by signing in on a separate cookie-less client and ending only that session (`wrong_password`), then calls `save_payment_account` with the secret key and the owner's id. The number is stored as 9 digits starting with 6. Returns `changed` (false when nothing differed: no alert, no log entry). Expires `payment-accounts`, so checkout offers or drops the method at once |
| `saveDeliveryZone` | optional `id` and `updatedAt`, `values` (`nameEn`, `nameFr`, `mode` `fixed` or `quote`, `fee` as typed, `codAllowed`, `active`) | `save_delivery_zone`. A quoted zone is stored with no fee and no cash on delivery. Expires `catalogue`, which carries the zones |
| `orderDeliveryZones` | `ids`, every zone in the new order | `order_delivery_zones`; `edited_elsewhere` if the list misses a zone |
| `saveClinicDetails` | `updatedAt`, `values` (`orderEmail` or empty, `whatsapp` up to 5 numbers in any usual form, `announcementEn` and `announcementFr` up to 160 characters, both or neither) | `save_site_settings`, numbers in E.164. Expires `clinic`, which the site layout reads for WhatsApp links, the phone number and the announcement bar |

Field error keys are in `admin.settings.errors`; settings codes add `wrong_password` to the list below.

**Staff.** In `features/staff/server/actions.ts`, each after `requireOwnerAction()`.

| Action | Input | Does |
|---|---|---|
| `inviteStaff` | `fullName`, `email`, `role` | Makes the login with `auth.admin.generateLink` (an invitation, or a reset link for an address that has a login but no profile), adds the profile as the owner, and returns a one-time link to `/[locale]/admin/set-password?token_hash=…&type=…`. No email is sent: the owner passes the link on, and it works once within an hour. `already_staff` if the address has a profile |
| `makeSignInLink` | `id` | A fresh reset link for an active colleague whose invitation expired |
| `setStaffRole`, `setStaffActive` | `id`, and `role` or `active` | Updates the profile as the owner. `own_account` for the owner's own row; `last_owner` from the database if no active owner would be left |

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
| `POST /api/cron/emails` (also `GET`, which Vercel Cron uses) | Scheduled job every five minutes | `Authorization: Bearer CRON_SECRET`, compared in constant time. Without a `CRON_SECRET` of at least 32 characters every call gets 401 |
| `GET /api/health` | Uptime monitor | None; reveals only `ok` |
| `GET /[locale]/admin/orders/export?range=…` | Staff, from the dashboard home | `getStaffMember()` in the handler (layouts do not run for routes): 401 with an empty body otherwise. Every order placed in the period, whatever its status, read as the caller in pages of 1,000, one row each, headings and statuses in the URL's language. `private, no-store` and `X-Robots-Tag`. Cells are quoted, and text starting with `=`, `+`, `-`, `@`, a tab or a return (after spaces) gets a leading apostrophe; UTF-8 with a byte order mark |

## Emails

Each is written in English and French, as HTML and plain text, and sent through `email_outbox`. The templates are in `src/emails` (`render.tsx`, with shared parts in `parts.tsx`); their words are under `emails` in the messages files. They use no images, so they read the same with images off, and keep to one column. `npm run emails:preview -- <folder>` writes every template in both languages to HTML and text files without sending anything.

| Template | To | When |
|---|---|---|
| `order-received-clinic` | Clinic order address | Order created |
| `order-received-customer` | Customer, if email given | Order created; includes the order link |
| `payment-proof-clinic` | Clinic | Proof submitted |
| `quote-ready` | Customer | Delivery fee set |
| `payment-confirmed`, `payment-rejected` | Customer | Proof reviewed |
| `payment-account-clinic` | Clinic | A payment account changed; the payload holds the method, who changed it, and the number, name and on/off before and after |
| `order-status` | Customer | Out for delivery, delivered, cancelled |

Customer emails are in the order's language; clinic emails are in English, and the payment account alert in the language the owner used. Customer emails link to the private order page (rebuilt from the order's idempotency key) and never show the clinic's payment number: that stays on the order page. Clinic emails link to the order in the dashboard.

Email is optional for customers. For those without one, the order screen offers "Save this link" and the dashboard offers a ready-written WhatsApp message.

**Sending.** `src/lib/email`. The database functions queue rows in the same transaction as the change; nothing sends during the request, so a Resend failure never fails an order.

1. After the response, the action that queued an email calls `sendEmailsAfterResponse()` (`after()`), which tries up to 10 due emails.
2. `/api/cron/emails` runs every five minutes and tries up to 50, for at most about 40 seconds.
3. Each run claims rows with `claim_emails` (`for update skip locked`, status `sending`, a five-minute lease and one more attempt), so overlapping runs never take the same row. Only the run holding the claim can record the result (`finish_email`); a run whose lease ran out is ignored.
4. Every attempt at one row sends the Resend idempotency key `outbox-<id>`, so a run that died after Resend accepted the email cannot send it twice when the row is claimed again.
5. A failure waits 1, 5, 15, 60, 180, 360 and then 720 minutes before the next try. After the eighth attempt the email is `failed` and staff can send a fresh copy from the order page. Resend refusing the message itself (`validation_error` and similar) fails it at once.
6. Content is read when sending, so a retry shows the order as it is then. Clinic emails go to the order email in Settings at that moment; without one they wait and retry (`no_clinic_address`).

`last_error` holds only a code (`resend:<name>`, `network`, `no_clinic_address`, `unexpected`), never a message that could contain customer details.

**Where it sends.** `emailConfig()` in `lib/email/config.ts`. Only Vercel production (`VERCEL_ENV=production`) sends to real recipients. Everywhere else, including `next start` locally and preview deployments, every email goes to `EMAIL_TEST_TO`, with "[Test]" before the subject and a line naming the real recipient. Without `RESEND_API_KEY`, or outside production without `EMAIL_TEST_TO`, nothing is claimed or sent: the emails wait as `queued`, and the order page says sending is not set up.

**On the order page.** Staff see each of the order's emails: what it is, who it goes to, waiting, sending, sent (with the time) or not sent, how many tries, and the problem in words they can act on. "Send again" is offered for sent and failed emails.

## Error codes

`invalid_input`, `unauthorised`, `not_found`, `rate_limited`, `out_of_stock`, `unavailable_product`, `cod_not_allowed`, `payment_method_unavailable`, `invalid_transition`, `invalid_file`, `duplicate_transaction`, `server_error`

Order emails only: `already_queued`, `no_recipient`.

Session only: `invalid_credentials`, `link_expired`, `weak_password`, `same_password`.

Settings only: `wrong_password`. Staff only: `already_staff`, `own_account`, `last_owner`.

Catalogue and services only: `edited_elsewhere`, `duplicate_slug` (handled inside the action), `duplicate_size`, `duplicate_item`, `size_in_use`, `in_use`, `cannot_publish`.
