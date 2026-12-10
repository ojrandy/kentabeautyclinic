# Security

The assets that matter most are the payment account numbers, customers' personal details and the payment screenshots.

## Roles

| Can | Staff | Owner |
|---|---|---|
| Handle orders and verify payments | Yes | Yes |
| Edit products, sets and stock | Yes | Yes |
| Change payment accounts, delivery fees, settings or staff | No | Yes |
| Read the audit log | No | Yes |

- Accounts are by invitation. Public sign-up is off.
- A deactivated account loses access on its next request, because policies check `profiles.active`.
- `proxy.ts` is not a security layer. Pages, actions and database policies each check access.

## Payment fraud

- A screenshot is a claim, not proof. Approval requires staff to confirm they saw the money in the clinic's account.
- Changing a payment number needs the owner's password again, is written to the audit log, and emails the clinic address.
- The review screen warns about reused transaction IDs.
- Totals are always calculated in the database.

## Order links

- The link holds a 256-bit token, `HMAC-SHA256(ORDER_LINK_SECRET, idempotency key)` in base64url. Only its SHA-256 hash is stored, and a malformed token is refused before any lookup.
- Order pages are not indexed or cached, and send `Referrer-Policy: no-referrer`.
- An order number alone never opens an order.

## Uploads

- Accept JPEG, PNG and WebP up to 5 MB. Check the file's contents, not its name.
- Use random file names in a private bucket.
- Staff view screenshots through links that expire in 60 seconds.

## Limits

| Action | Limit |
|---|---|
| Create order | 5 per 10 minutes per IP |
| Request an upload or submit proof | 10 per hour per order |
| Admin sign-in | 5 per 15 minutes per account and IP |

Store a hash of the IP address, not the address: rate-limit keys are `create_order:` plus an HMAC of the address with `ORDER_LINK_SECRET`. Checkout has a hidden `website` honeypot field.

## Secrets

- Real values live in `.env.local` and in Vercel. `.env.example` holds names only.
- `SUPABASE_SECRET_KEY` bypasses row level security. Use it only in `server-only` files, for order functions and system jobs. Admin features use the signed-in user's session.
- Never print secrets, tokens or customer data in logs.
- If a secret is ever committed, replace it at the provider. Deleting the commit is not enough.

## Headers and privacy

- Set a Content Security Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, and framing protection.
- Collect only what delivery needs. Publish a privacy page in both languages.
- Agree with the client how long to keep screenshots. Suggest 90 days after delivery.

## Before launch

- [ ] Every table has row level security, tested as visitor, staff and owner
- [ ] No secret appears in the browser bundle
- [ ] Every admin action refuses a visitor, and every owner action refuses staff
- [ ] A payment screenshot cannot be opened without a signed link
- [ ] Development accounts and test orders are removed from production
