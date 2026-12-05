# Testing

Test what would cost the clinic an order, money or trust.

## Commands

| Command | Runs |
|---|---|
| `npm run check` | Lint, types, unit tests and production build. Required before a task is done. |
| `npm run test:db` | Database tests in `supabase/tests`, on a temporary local Postgres. Run it after any change in `supabase`. |
| `npm run test` | Unit tests beside the code, named `*.test.ts` |
| `npm run test:e2e` | Playwright on desktop and mobile sizes. On a Mac it uses the GPU; elsewhere the 3D view renders in software and is slow. |
| `npm run format` | Formats the code |

On a new machine, run `npx playwright install chromium` once.

## Must be covered

**Unit**
- Money formatting and cart totals
- Order status moves, allowed and refused
- Validation schemas, including Cameroon phone numbers
- Showroom focus states, including interruption

**Database, with `npm run test:db`**
- `create_order` ignores client prices, handles stock races and respects the idempotency key
- Row level security for visitor, staff and owner

**End to end**
1. Order by MoMo, upload proof, staff approve, customer sees Confirmed
2. Reject proof, customer uploads again
3. Cash on delivery in Buea works, and is not offered elsewhere
4. Quoted zone: staff set the fee, then the customer pays
5. Staff cannot open owner settings
6. Open a showroom product, close it each way, scroll position unchanged
7. The static tier can still buy a product
8. Both languages render with no missing strings

Test data uses obviously fake names. Tests never send real email or run against production.

## Checked by eye

Automated tests cannot judge realism. Take screenshots of every station at 390px and 1440px wide, look at them, and compare them with the reference photos.

## Real devices before launch

- [ ] Mid-range Android on mobile data, in Chrome
- [ ] iPhone, in Safari
- [ ] Inside the Instagram, Facebook and TikTok in-app browsers, where much traffic will start
- [ ] Laptop in Chrome, Safari and Firefox

Emulators do not reproduce phone GPUs, so record frame rate and load time from the real Android phone.

## Accessibility

Keyboard-only purchase, visible focus, screen reader names, reduced motion, 200% zoom, and contrast as listed in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
