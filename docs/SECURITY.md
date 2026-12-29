# Security

The assets that matter most are the payment account numbers, customers' personal details and the payment screenshots.

## Roles

| Can | Staff | Owner |
|---|---|---|
| Handle orders and verify payments | Yes | Yes |
| Edit products, sets, stock and services | Yes | Yes |
| Change payment accounts, delivery fees, settings or staff | No | Yes |
| Read the audit log | No | Yes |

- Accounts are by invitation. Public sign-up is off.
- A deactivated account loses access on its next request, because policies check `profiles.active`.
- `proxy.ts` is not a security layer. Pages, actions and database policies each check access.

## Staff accounts

The helpers are in `src/features/admin/server/auth.ts`. Every dashboard page and action calls one first.

| Helper | Use in | Refuses with |
|---|---|---|
| `requireStaff()` | Pages | Redirect to `/admin/sign-in` |
| `requireOwner()` | Owner pages | Redirect to sign-in for visitors; a 404 that names nothing for staff |
| `requireStaffAction()`, `requireOwnerAction()` | Server actions | `{ ok: false, code: "unauthorised" }` |

- They read the session with `getClaims()` and the person's own profile with row level security, so an inactive profile is not even visible to its owner. The dashboard layout checks too, but layouts do not re-run on every navigation, so each page checks again.
- Owner sections are left out of a staff member's menu and refused on the server. The settings layout calls `requireOwner` as well as each page, because a page's 404 is drawn inside its layout and staff must not see the settings menu around it.
- Staff are added from Staff in the dashboard. Inviting makes the login with the secret key and gives the owner a one-time link to the set-password page (one hour) to pass on privately; it is shown once and never stored. The owner cannot change their own role or access, and the database keeps at least one active owner (`last_owner`). Reading colleagues' email addresses and sign-in times uses the secret key on the owner's page only.
- `proxy.ts` refreshes an expiring Supabase session on `/admin` paths only, because Server Components cannot save cookies. Without that, the session rotates on the server, the browser keeps the old refresh token, and staff are signed out. It never decides access.
- Sign-in signs a login without an active profile straight out again and says the account has no access. A wrong email or password gets one message that does not say which was wrong.
- "Forgot your password?" gives the same answer whether or not the address has an account.
- Passwords are 10 to 72 bytes (bcrypt reads 72). Supabase Auth enforces the same minimum.
- Invitation and reset emails link to `/[locale]/admin/set-password?token_hash=…&type=invite|recovery`. The token is checked only when the form is sent, so a mail scanner opening the link does not spend it. Our own checks run first, so a typo does not spend it either. A used or expired link gets `link_expired` and a way to ask for a new one. After the link signs someone in, a retry is sent without it: falling back to a session already in the browser could change another person's password.
- Our templates are `supabase/templates/invite.html` and `recovery.html`, in both languages. Supabase refuses template changes on the free plan while its built-in sender is used, so they are commented out in `supabase/config.jsonc`, with the Resend SMTP sender beside them, until the sending domain is verified (DEPLOYMENT, "Dashboard login emails"). Until then the default reset email goes through Supabase's own page, which spends the token when opened, and arrives with a one-time `?code=`. The page accepts that too, and the code is exchanged only when the form is sent, but it works only in the browser that asked for the reset (Supabase keeps a matching secret in that browser's cookie). The `npm run owner` link does not depend on templates.
- `supabase/config.jsonc` matches the live auth settings; change them there and push with `npx supabase config push` after reading `npx supabase config diff`. The redirect allow list holds `http://localhost:3000/**` and the production domain.
- `npm run owner -- --email … --name "…"` creates the first owner. It chooses no password and prints none: it prints a one-time link to the set-password page, valid for one hour, and refuses to run once an active owner exists.
- Admin pages are `force-dynamic` (so `Cache-Control: no-store`), carry robots `noindex, nofollow` in their metadata, and get `X-Robots-Tag: noindex, nofollow, noarchive` and `Referrer-Policy: no-referrer` from `next.config.ts`, since set-password addresses hold a token.

## Payment fraud

- A screenshot is a claim, not proof. Approval requires staff to confirm they saw the money in the clinic's account.
- Changing a payment account needs the owner's password again, is written to the audit log, and queues an alert to the clinic's order address (`payment-account-clinic`, sent right after the save). The password is checked on a separate client with no cookies, whose new session is then ended alone, so the owner's own session is untouched. Five attempts per 15 minutes per owner.
- The password check is enforced in the database too: `authenticated` cannot write `payment_accounts` at all, and `save_payment_account` runs only with the secret key, after the check. It still verifies the named person is an active owner.
- The review screen warns about reused transaction IDs.
- Totals are always calculated in the database.

## Order links

- The link holds a 256-bit token, `HMAC-SHA256(ORDER_LINK_SECRET, idempotency key)` in base64url. Only its SHA-256 hash is stored, and a malformed token is refused before any lookup.
- Order pages are not indexed or cached, and send `Referrer-Policy: no-referrer`. `next.config.ts` adds that header and `X-Robots-Tag: noindex, nofollow, noarchive` for `/:locale/order/:token`; the page is `force-dynamic`, so it is sent with `Cache-Control: no-store`, and its metadata repeats the robots and referrer rules.
- A wrong, malformed or missing token gives the same 404, which names no order.
- The clinic's payment number is read with the secret key and shown only on the page of an order whose mobile money payment is due.
- An order number alone never opens an order.

## Uploads

- Accept JPEG, PNG and WebP up to 5 MB. Check the file's contents, not its name. The bucket, the browser and the server each refuse other files; the server's check of the stored bytes is the one that counts.
- Use random file names in a private bucket: `<order id>/<random UUID>.<ext>`. There is no read policy for visitors, so neither the public address nor a key-only request opens a screenshot (checked in `e2e/order.spec.ts`).
- Staff view screenshots through links that expire in 60 seconds.

## Limits

| Action | Limit |
|---|---|
| Create order | 5 per 10 minutes per IP |
| Request an upload or submit proof | 10 per hour per order (key `proof:` plus the order's token hash) |
| Admin sign-in | 5 per 15 minutes per account and IP (key `admin_sign_in:` plus an HMAC of the address and IP), so a stranger cannot lock the owner out |
| Password reset request | 5 per 15 minutes per IP (key `password_reset:`), on top of Supabase's own email limit |
| Password check before a payment account change | 5 per 15 minutes per owner (key `reauthenticate:` plus an HMAC of the owner's id) |

Store a hash of the IP address, not the address: rate-limit keys are `create_order:` plus an HMAC of the address with `ORDER_LINK_SECRET`. Checkout has a hidden `website` honeypot field.

## Secrets

- Real values live in `.env.local` and in Vercel. `.env.example` holds names only.
- `SUPABASE_SECRET_KEY` bypasses row level security. Use it only in `server-only` files, for order functions and system jobs. Admin features use the signed-in user's session, with three exceptions, each after `requireOwner`: `save_payment_account` (after the password check), staff logins and email addresses (Supabase Auth's admin API), and the public read of WhatsApp numbers and the announcement (`lib/clinic/contact.ts`, which returns nothing else from the settings row).
- Never print secrets, tokens or customer data in logs.
- If a secret is ever committed, replace it at the provider. Deleting the commit is not enough.

## Email

- The outbox is server only. Staff can read a few columns of an order's emails (template, recipient, status, attempts, last error code, times) for the order page; not the payload or the claim, and not payment account alerts, which have no order. Visitors can read nothing.
- `claim_emails` and `finish_email` run only with the secret key; `resend_order_email` checks for active staff.
- `/api/cron/emails` needs `Authorization: Bearer CRON_SECRET` (at least 32 characters, compared in constant time) and is closed when the secret is missing. It returns only counts.
- Outside production every email goes to `EMAIL_TEST_TO`, so a preview deployment on the shared database never writes to a real customer.
- Errors are stored as codes, never as messages that could hold an address or a name.
- Customer emails never contain the clinic's payment number; they link to the order page, which shows it only while payment is due.

## Headers and privacy

- Set a Content Security Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, and framing protection.
- Collect only what delivery needs. Publish a privacy page in both languages.
- The order export is for staff only and checks the session itself. A customer can type a name a spreadsheet would run (`=HYPERLINK(…)`), so every text cell that could start a formula is written with a leading apostrophe (`features/sales/csv.ts`). Phone numbers therefore show as `'+237…`.
- A customer's page shows their number in the address but never their name in the tab title, which others may see.
- Agree with the client how long to keep screenshots. Suggest 90 days after delivery.

## Before launch

- [ ] Every table has row level security, tested as visitor, staff and owner
- [ ] No secret appears in the browser bundle
- [ ] Every admin action refuses a visitor, and every owner action refuses staff (the helpers are tested in `features/admin/server/auth.test.ts`; check each new action calls one)
- [ ] A payment screenshot cannot be opened without a signed link
- [ ] Development accounts and test orders are removed from production
