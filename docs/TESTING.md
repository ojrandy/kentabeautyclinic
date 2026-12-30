# Testing

Test what would cost the clinic an order, money or trust.

## Commands

| Command | Runs |
|---|---|
| `npm run check` | Lint, types, unit tests and production build. Required before a task is done. |
| `npm run test:db` | Database tests in `supabase/tests`, on a temporary local Postgres. Run it after any change in `supabase`. |
| `npm run test` | Unit tests beside the code, named `*.test.ts` |
| `npm run test:e2e` | Playwright on desktop and mobile sizes. On a Mac it uses the GPU; elsewhere the live product renders in software and is slow. |
| `npm run format` | Formats the code |

On a new machine, run `npx playwright install chromium` once.

The checkout and order tests (`e2e/checkout.spec.ts`, `e2e/order.spec.ts`) write orders and screenshots to the linked development project, under customer names starting `E2E Test`. Each file deletes its own afterwards, and `e2e/global-teardown.ts` sweeps any such order and its files after every run, in case a cleanup hook was interrupted. They need `.env.local` with the secret key.

## Must be covered

**Unit**
- Money formatting and cart totals
- Order status moves, allowed and refused
- Validation schemas, including Cameroon phone numbers
- Showroom focus states, including interruption
- Showroom levels and tour position: entering, leaving, switching halls, rejoining the tour, and interruption mid-clip
- Emails: every template renders in both languages, as HTML and text, with no image and no missing string (`src/emails/render.test.ts`); delivery keeps a failed email for later, sends each email once when runs overlap, and sends only to the test address outside production (`src/lib/email/deliver.test.ts`)

**Database, with `npm run test:db`**
- `create_order` ignores client prices, handles stock races and respects the idempotency key
- Row level security for visitor, staff and owner
- The email outbox: overlapping claims never share a row, the retry waits, a run whose lease ran out cannot overwrite the next, and staff resend (`email-delivery.db.test.ts`)
- Services: visitors read published ones only, staff write, strangers and former staff cannot; `save_service` refuses a stale save and bad values, and never touches the photo or status (`services.db.test.ts`)
- Sales against a hand calculation on known orders: one day, a week, a confirmation at 23:30 UTC landing on the next Buea day, cancelled and unconfirmed orders left out, filled hours and days, best sellers and customers grouped by phone (`sales.db.test.ts`)

**End to end**
1. Order by MoMo, upload proof, staff approve, customer sees Confirmed
2. Reject proof, customer uploads again
3. Cash on delivery in Buea works, and is not offered elsewhere
4. Quoted zone: staff set the fee, then the customer pays
5. Staff cannot open owner settings
6. Enter a hall and open a product, then go back each way: the view and scroll position are unchanged, and focus is back on the product
7. A `?hall=` or `?product=` link opens at that level, and Back leaves it
8. The still tier, and a clip that refuses to play, can still reach every hall and buy a product
9. A showcased product that is out of stock shows "Back soon", and a hidden one cannot be opened
10. Both languages render with no missing strings
11. The dashboard home shows today's sales equal to a sum made in the test from raw order rows, the export defuses a formula name, and customers group by phone (`e2e/overview.spec.ts`)
12. A service made, priced and published in the dashboard shows on `/services` in both languages on the next request, a price change too, and archiving takes it off (`e2e/services.spec.ts`)
13. The home page (`e2e/home.spec.ts`, at its preview address): every section in both languages with live prices and services, the hero's links, "Pause motion" lasting the visit, reduced motion, and the whole page with JavaScript off. The live hero fades in over the still, goes when paused, closes its renderer past "What we do" and comes back above it, and reduced motion downloads no 3D files. Budgets: `npx tsx scripts/measure-home.mts` against a staging build (HOME.md, "Live hero, as built")
14. The service pages (`e2e/service-pages.spec.ts`): the overview's cards lead to each category in both languages, a category page shows only its services and books on WhatsApp, its structured data names exactly the services shown with no price where none is shown, its canonical and French alternate, a 404 for an unknown category, and the sitemap's category pages

Test data uses obviously fake names. Tests never send real email or run against production: unit tests use a fake sender, and browser tests run without a Resend key, so their emails stay queued.

`e2e/admin.spec.ts` creates its own dashboard logins (`e2e-…@example.com`, profiles named "E2E Test …") with the secret key, and invitation links with `generateLink`, which sends no email. Each test uses fresh logins so the sign-in limit never carries over; the global teardown removes any left behind. The owner test skips until a real owner exists, because the database refuses to remove the last owner, so a test owner could not be cleaned up.

## Checked by eye

Automated tests cannot judge realism. Take screenshots of the showroom view and every hall at 390px and 1440px wide, look at them, and compare them with the reference photos. Check that tap areas sit on their products, and watch every clip for jumps between the clip and the still it lands on.

Emails: run `npm run emails:preview -- <folder>`, open each file at 390 px and about 1000 px, and read the `.txt` versions. Before launch, send each template once to real inboxes (Gmail on Android, iPhone Mail, Outlook) through a preview deployment with `EMAIL_TEST_TO`.

## Real devices before launch

- [ ] Mid-range Android on mobile data, in Chrome
- [ ] iPhone, in Safari
- [ ] Inside the Instagram, Facebook and TikTok in-app browsers, where much traffic will start. Clips must play inline there
- [ ] iPhone in Low Power Mode, where clips do not autoplay
- [ ] Laptop in Chrome, Safari and Firefox

Emulators do not reproduce phone GPUs, so record frame rate and load time from the real Android phone.

## Accessibility

Keyboard-only purchase, visible focus, screen reader names, reduced motion, 200% zoom, and contrast as listed in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
