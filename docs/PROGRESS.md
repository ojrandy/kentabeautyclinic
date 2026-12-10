# Progress

The project's memory between sessions. Read it first and update it last.

## Now

- **Stage:** Day 3 started. The home page showroom works end to end: the closed building, the roof lift, the showroom with hall cards, nine halls with pins and drift, the live product over its render, the scroll tour, the address and the still tier. See "Levels and tour, as built" in [SHOWROOM_3D.md](SHOWROOM_3D.md).
- **Next:** Day 4, Prompt 4.1 (admin access and shell). The customer side is complete: cart, checkout, and the private order page with payment details and proof upload. No payment account exists in the database yet, so mobile money cannot be chosen at checkout and the two quoted zones offer only WhatsApp until the owner adds accounts (4.4). The Day 1 and Day 2 gates are still open: show the client the home page at 390 and 1440 px.
- **Changed on 5 December:** the home page is now a flagship showroom with nine halls, three levels (showroom, hall, product) and a guided scroll tour, built from renders with only the focused product live. Day 2 and Day 3 prompts are rewritten. See [SHOWROOM_3D.md](SHOWROOM_3D.md).
- **Changed on 9 December:** each hall now opens a live 3D display shelf ("Hold the shelf in 3D"), because the products in the hall renders were too small to read and could not be turned. Seven of the ten priced showcase products now have descriptions. See "3D display shelf, as built" in [SHOWROOM_3D.md](SHOWROOM_3D.md).
- **Database:** the Supabase project `kentabeautyclinic` is linked, migrated and checked. It is the live project, used for development until launch and wiped before it (DEPLOYMENT step 3). It holds the seeded catalogue: 28 products (26 for sale), 4 sets, 3 zones and 14 photos. Public sign-up is off.

## Tasks

`[ ]` not started, `[~]` in progress, `[x]` done and checked, `[!]` blocked

**Setup**
- [x] 0.1 Dependencies, structure, documentation

**Day 1: prove the showroom**
- [x] 1.1 Design foundation
- [x] 1.2 Database
- [x] 1.3 Catalogue seed
- [x] 1.4 Blender pipeline and three products
- [x] 1.5 Shelf section and product focus
- [ ] Gate: client approves realism (user chose to continue without waiting)

**Day 2: build the showroom**
- [x] 2.1 Remaining containers, labels and showcase list
- [x] 2.2 Showroom and halls
- [ ] Gate: client approves showroom
- [x] 2.3 Final renders, clips and tap areas

**Day 3: showroom and shop**
- [x] 3.1 Showroom levels and tour
- [x] 3.2 Hall content, sets, treatments and editorial page
- [x] 3.3 Shop and product pages
- [x] 3.4 Cart
- [x] 3.5 Checkout
- [x] 3.6 Order page and payment proof

**Day 4: dashboard**
- [ ] 4.1 Admin access and shell
- [ ] 4.2 Orders and payment review
- [ ] 4.3 Catalogue management
- [ ] 4.4 Settings
- [ ] 4.5 Emails
- [ ] 4.6 Sales overview and customers

**Day 5: launch**
- [ ] 5.1 Content, French and SEO
- [ ] 5.2 Performance
- [ ] 5.3 Accessibility and security
- [ ] 5.4 End-to-end tests
- [ ] 5.5 Production deployment
- [ ] 5.6 Handover

## Decisions

| Date | Decision | Reason |
|---|---|---|
| 2026-12-03 | The whole home page is a 3D clinic walk | User's direction |
| 2026-12-03 | Manual payment proof instead of a payment API | User's direction; no provider approval to wait for |
| 2026-12-03 | Payment accounts are entered in the dashboard | User's direction |
| 2026-12-03 | Buea delivery 500 to 1,000 FCFA; other places quoted | User confirmed the range |
| 2026-12-03 | Four packaging names matched to the price list | User confirmed |
| 2026-12-03 | Cash on delivery only in Buea at launch | Proposed to limit refused long-distance parcels; editable per zone |
| 2026-12-03 | Admin sits under `/[locale]/admin` | Gives the dashboard both languages |
| 2026-12-03 | Cache Components off | Simpler with next-intl on a five-day schedule |
| 2026-12-03 | Cloud development database | Docker is not installed |
| 2026-12-04 | On light backgrounds the logo uses ink and leaf, not lime | Matches the product labels; lime on paper is only 1.26:1 |
| 2026-12-04 | Added neutral, danger and warning colours | Forms and statuses need them; the brand has none |
| 2026-12-04 | The development design page is in English only | It is never shipped |
| 2026-12-04 | Phone number from the flyers sits in `src/config/site.ts` | Needed in the footer before dashboard settings exist (4.4) |
| 2026-12-04 | Work that needs Supabase keys waits; design comes first | User's direction |
| 2026-12-04 | Logo colours: dark version as on the live site, light version as on the labels | User pointed to the live site and accepted the recommendation |
| 2026-12-04 | Database tests run on `embedded-postgres` with `pg` (development only) | Real simultaneous connections without Docker or keys; about 300 MB installed, never shipped |
| 2026-12-04 | Size labels have English and French columns | "Big size" needs translating |
| 2026-12-04 | Order links are derived from a server secret | Retries and emails need the link, and only its hash may be stored |
| 2026-12-04 | `@gltf-transform/core`, `@gltf-transform/extensions` and `meshoptimizer` listed as development packages | The model script uses them; they were already installed by the command line tool |
| 2026-12-04 | Label text that no photo shows completely is left out | An ingredient list must not be guessed |
| 2026-12-05 | The shelf marble is lifted from a photo of the clinic's own drawer front | It is the real print; procedural veins looked generic |
| 2026-12-05 | Reduced motion, data saver and slow devices get a still view with tappable products | As specified; it downloads 0.5 MB and no 3D code |
| 2026-12-05 | The React Compiler "immutability" lint rule is off in three scene files | Three.js changes objects in place every frame |
| 2026-12-05 | Playwright runs two workers and uses the GPU on a Mac | Several software-rendered 3D pages at once starve the browser |
| 2026-12-05 | The home page is a flagship showroom: nine halls, three levels, scroll tour plus free clicking. Replaces the nine-station clinic walk | User's direction, from a reference video; recommended concept accepted |
| 2026-12-05 | Halls are Blender renders and short clips; only the focused product is live 3D | Film quality at any showroom size, and smooth on mid-range Android |
| 2026-12-05 | The showroom shows a curated 15 to 25 products; the shop shows all of them | About 50 products at launch and more from the admin; shelves need models and renders |
| 2026-12-05 | Adding a product to the showroom shelves is a developer re-render, not an admin task | Renders are fixed; names, prices and stock stay live |
| 2026-12-05 | Treatments get a hall and are booked through WhatsApp only | User's direction; no booking table or deposit |
| 2026-12-05 | No sound | User's direction; download size |
| 2026-12-05 | Treatments live in the messages files and `src/config/treatments.ts`, changed by a developer | They are booked on WhatsApp, not sold, so they need no tables or admin screens at launch |
| 2026-12-05 | Showroom clips are H.264 MP4 and fall back to a cut when they cannot play | Plays everywhere, including in-app browsers; iPhone Low Power Mode blocks autoplay |
| 2026-12-05 | Tour text uses the existing display font, not a serif | Keeps the recorded type system |
| 2026-12-05 | Continue to 2.1 before the client's Day 1 verdict | User's direction |
| 2026-12-05 | Coffee Scrub uses the newer Kenta label (`kt8`) | The older label says "100% pure & organic", which the claims rules ban |
| 2026-12-05 | Second sizes are separate models named `<showroom_key>--large` | `showroom_key` is unique per product |
| 2026-12-05 | Sets appear as glass cards on the routine table | Every set includes a product with no packaging photo |
| 2026-12-05 | Products without a price are modelled, with tap areas off | They are real packaging; prices are open questions 1 and 2 |
| 2026-12-06 | Hall keys and a loop layout: entrance, face care, body care, soap bar, glow oil, routine table, treatments, lounge, counter | Every hall shares a doorway with the next, so tour clips are short walks |
| 2026-12-06 | Certificates in the lounge are generic frames with no legible text | The photos do not show readable certificates |
| 2026-12-06 | The ceiling is visible from below and invisible from above | One scene serves the cut-away view, eye-level views and the fly-ins |
| 2026-12-06 | Marble prints 2.6 times larger, laid as separate slabs on walls | The real-size print repeated into a kaleidoscope on large surfaces |
| 2026-12-06 | The soap bar shows open bowls of paste and scrub, not open containers | No photo shows an open container; bowls invent no packaging |
| 2026-12-06 | The routine table only stands products that have models; set cards are blank | Sets include products with no packaging photo |
| 2026-12-06 | EEVEE clips: area fills cast no shadows, rays at half resolution | Cut frame time from 52 s to about 11 s with no visible change |
| 2026-12-06 | Long renders run under `caffeinate -i` | A preview took 6,101 s when the Mac slept |
| 2026-12-09 | Each hall opens a live 3D display shelf with label cards; the halls stay renders | User's direction: hall products were too small and could not be turned. A whole live hall was turned down as too heavy for the phones customers use |
| 2026-12-09 | The 3D shelf is offered wherever WebGL 2 works, including reduced motion and data saver | The visitor opens it and drives every movement |
| 2026-12-07 | 2.3 ran before the client's Day 2 verdict | User's direction |
| 2026-12-07 | Final stills at 96 Cycles samples, not 256 | 17 min a hall at 256 with no visible gain; 96 denoised shows no noise |
| 2026-12-07 | Clips start and end exactly on their Cycles stills, by adding the EEVEE-to-Cycles difference over six frames | Blending the still itself doubled moving objects |
| 2026-12-07 | A clip's poster is the still it starts on; no separate poster files | Its first frame is that still |
| 2026-12-07 | Walks turn steadily between the two halls' headings instead of facing their path | Several hall cameras face back towards the door they are entered from |
| 2026-12-07 | Hall views frame each hall's showcased products close up, gathered into one featured display per hall | User asked to enlarge the products; products were 3 to 26 px on a phone. Scaling the models would break realism and the live product's match |
| 2026-12-07 | Clips hold still for two frames at each end | The seam correction then lands on still frames and leaves no trace |
| 2026-12-07 | A development-only review page at `/[locale]/showroom-review` | Checking renders, tap areas, masks, clips and budgets in the browser |
| 2026-12-07 | Moved the treatments-to-lounge doorway to the east end; opened the glow oil room's lining at its doorway; moved the counter products to the end both shapes see | The doorway stood behind the sofa with certificates in it; the lining blocked a walk; the portrait counter view had no product |
| 2026-12-09 | The 3D shelf faces the products straight on and only slides sideways, settling on a product where the row is wider than the screen | User's direction: draggable "on the same horizontal plane", chosen as sliding along the shelf |
| 2026-12-09 | The 3D shelf frames 0.36 m of height, so a product fills about 45% of the view; the models keep their real size | User asked for bigger products; scaling models would break the match with the renders |
| 2026-12-09 | The public catalogue is cached five minutes under the `catalogue` tag; the dashboard must revalidate it on save (4.3) | Fast cached home page, with changes visible at once once 4.3 is built |
| 2026-12-09 | The routine table, treatment suite, lounge and counter open a side panel from a button in the hall's words | Text over the renders stays short and clear of the pins on phones |
| 2026-12-09 | The lounge shows the client's three videos, compressed to 540 × 960 and loaded only when played | The prompt asks for them; consent and claims are open question 22 |
| 2026-12-09 | Catalogue types live in `src/types/catalogue.ts`; the route passes the treatment list into the showroom | Features import only from shared folders (ARCHITECTURE) |
| 2026-12-09 | The earlier 3D shelf work was committed as it stood, on `task/3d-shelf`, then merged into 3.2 | User's choice |
| 2026-12-09 | Development uses the live Supabase project `kentabeautyclinic` until launch; its test data is wiped before launch | User's direction; replaces "development and production never share a database" until 5.5 |
| 2026-12-09 | `db:push` and `db:types` pass `--remote` | Supabase CLI 3 targets a local stack by default, and there is none |
| 2026-12-09 | The seed only adds rows, with fixed IDs and `on conflict do nothing`; sizes, photos and set contents only with a new product or set | Running it again changes nothing and never overwrites a dashboard edit |
| 2026-12-09 | "Big Size's" under glow oils and scrubs is a big size of every product in the group | The line sits under the group heading and is plural |
| 2026-12-09 | Mango Body Butter and Acne & Pimples Face Cream seeded under their price-list names, with no packaging photo or showroom key | Open question 17 is not answered |
| 2026-12-09 | Ingredients copied as printed; Whitening Face Cream ingredients hidden | Two sources disagree, and one is an "Example List" |
| 2026-12-09 | Product photos are 1200 × 1500 WebP, padded with a heavily blurred copy of the photo | A flat colour showed bands on uneven backdrops; cropping cut the products |
| 2026-12-09 | Coffee Body Scrub photo is a close-up from `mobile/kt8.jpg` | The studio shot shows the old label with a banned claim |
| 2026-12-09 | The tour's ScrollTrigger starts at the top of the page, not the top of the section | The header sits above the section, so the first stop needed extra scroll |
| 2026-12-09 | Product matrices in `taps.json` are converted as `TO_THREE @ M @ TO_THREE⁻¹` | The old conversion laid the live product on its side; a unit test now checks every product stands upright |
| 2026-12-09 | Ten priced products are in the showroom sample data; toner, face soap and the large black soap (no price) and mango and acne cream (names unconfirmed, question 17) are left out | Never invent prices or names |
| 2026-12-09 | The floor plan folds into a map button on phones | It covered the hall on a 360 px screen |
| 2026-12-09 | Hall text moves to the top, or shortens to its name and "See all", wherever it would cover a pin | Pins on the routine table sat under the text on phones |
| 2026-12-09 | Closing a product goes Back, and closes in place if no `popstate` arrives within 500 ms | A Back can be dropped when another history change lands at the same moment |
| 2026-12-09 | The pins and drift wait for the product panel's `close` event, which also touches the hall layer's style | Chrome kept the modal's inertness on the animated layer, so the pins could not take focus |

| 2026-12-10 | Shop filters, search and sort live in the address (`category`, `q`, `sort`); "Recommended" puts products for sale first | Shareable links and Back; nothing sold out at the top by default |
| 2026-12-10 | Search matches product and category names in both languages, ignoring accents and case | A French name works on /en, and "creme" finds "Crème" |
| 2026-12-10 | Product and set pages are prerendered; only the shop list has a loading skeleton | A loading boundary above them turned 404s and redirects into 200s |
| 2026-12-10 | Adults-only products show their precautions in a warning box above the benefits; a set lists the adults-only products it contains | Prompt 3.3: show precautions clearly; the Half-Cast set holds three such products |
| 2026-12-10 | Unpriced or sold-out sizes stay listed and selectable, with a WhatsApp link in place of the add button | Visitors see the full range and can still ask |
| 2026-12-10 | Browser tests press the buttons in a hall's words from the keyboard (`pressHallButton`), not with a click | The buttons drift with the render; Playwright's click waits for them to hold still, and on a busy machine it timed out or scrolled the page to another tour stop. Visitors are not affected: clicking or tabbing to them never scrolls |
| 2026-12-10 | `/shop/sets` redirects to `/shop?category=sets`; each set has `/shop/sets/<slug>` | Sets are a shop filter, as the routine table's "See all" link already assumed |
| 2026-12-10 | The stored cart line keeps `seenPriceXaf` beside the ID and quantity | Prompt 3.4 asks both to store only IDs and quantities and to say when a price changed; the second needs the price the visitor saw. It is never sent to the server or used in a total |
| 2026-12-10 | The cart store is in `lib/cart`, not `features/cart` | The shop, the showroom and checkout all add to or read it, and features may not import each other |
| 2026-12-10 | Adding says "Added" beside the button with "View cart", everywhere, instead of opening the drawer | Opening the drawer over the showroom would disturb the scene, and toasts are hidden under open dialogs; one behaviour everywhere |
| 2026-12-10 | At most 20 of one item and 30 different items in a cart | 20 matches the add buttons; 30 stays under `create_order`'s 50 lines |
| 2026-12-10 | Sold-out, unpriced and withdrawn items stay in the cart, marked, out of the subtotal, and block checkout until removed | The visitor sees what happened instead of an item vanishing |
| 2026-12-10 | The order page is `/[locale]/order/[token]`, with a 43-character base64url token | The docs named no path; the token is short enough to read out on WhatsApp |
| 2026-12-10 | The checkout keeps one idempotency key until an order succeeds, even after a refusal | A refused attempt creates nothing, so reusing the key is safe, and a lost reply never becomes a second order |
| 2026-12-10 | What the customer typed is kept in `sessionStorage` for the tab, with the key, and cleared once the order exists | Prompt 3.5: keep everything typed when something fails, including a reload |
| 2026-12-10 | A zone with only one way to pay selects it; a zone with none shows a WhatsApp link and no order button | Buea has only cash on delivery until accounts exist; the quoted zones have nothing |
| 2026-12-10 | Browser tests place real orders in the development project under unique "E2E Test" names and delete exactly those afterwards | Proves prices, double taps, lost replies and the cash-on-delivery rule against the real database; nothing is left behind |
| 2026-12-10 | No payment account was added to the development project for testing | A test number could reach real customers if forgotten; mobile money is covered by unit and database tests |
| 2026-12-10 | Proof tests insert mobile money orders directly, numbered `E2E-…`, and delete them and their files afterwards | Checkout cannot make one without an account; the real numbering function is private and test orders should not use real numbers |
| 2026-12-10 | Screenshots over 1.5 MB or 2000 px are shrunk to JPEG in the browser; smaller JPEG, PNG and WebP files go as they are | Fast on mobile data, text stays readable, and the 5 MB limit is met |
| 2026-12-10 | Without an active account for the order's method, the order page says the details are being updated and offers WhatsApp, and still accepts a proof | The customer may have the number from WhatsApp |
| 2026-12-10 | The order page refreshes itself every minute while visible, and on return to the tab | Visitors have no Realtime access; a confirmed payment or a fee should appear without a manual reload |
| 2026-12-10 | The hall focus reports ready from inside the model's own Suspense boundary, through one `Ready` component shared with the 3D shelf (`scene/ready.tsx`) | The model has its own boundary so a new product leaves the lighting alone; a signal in the outer boundary only waited for the lighting |
| 2026-12-10 | `e2e/global-teardown.ts` sweeps every "E2E Test" order and its files after each run | A cleanup hook that timed out under load left two test orders and a screenshot behind |
| 2026-12-10 | `submitPaymentProof` calls `refresh()` from `next/cache` | A `router.refresh()` in the browser right after the action was sometimes dropped, leaving "Proof sent" on an old page |

Questions for the client are listed in [CONTENT.md](CONTENT.md#open-questions).

## Known issues

- Header and footer links to Services, About and Contact return 404 until 5.1 builds those pages. Their prefetches also keep a page from reaching "network idle" in tests.
- In development, opening a draft product logs React's "cannot have a negative time stamp" performance error from `notFound()`. The production build is clean, and a test checks it.
- The live product looks a little paler than its render in the dark glow oil room. Elsewhere it matches.
- Opening a link with `?hall=` shows the closed building for a moment before the hall.
- The 3D shelf's marble shows stair-stepped gold veins up close: the baked shelf texture is 2048 px for the whole unit. A sharper bake would fix it.
- Not built yet: depth blur on capable desktops, and the copy flying into the bag. On wide screens the product panel covers the header's bag, so the flight needs a visible landing place first.
- Without JavaScript the cart page shows its loading state, because the cart lives in the browser. Nothing can be added without JavaScript either.
- Emails are queued with each order but nothing sends them until 4.5.
- Mobile money has not been ordered through checkout, and the order page's account box with its copy buttons has not been seen with a real account: none exists. Check both once the owner adds one (DEPLOYMENT step 9).
- The rejected-proof notice ("Your last proof was not accepted" with the reason) is untested in the browser: rejecting needs a staff account. Cover it in 4.2.
- From this machine a proof takes several seconds to send, because each server step is a round trip to the database in West EU. Measure again on Vercel.
- Local browser tests: Playwright reuses any server already on port 3000, including `next dev`, where the draft-product test fails on the known development-only error. Stop it, or run against `next start` on another port.
- `npm audit` reports 4 moderate issues under `@gltf-transform/cli`. It is a development tool and is not shipped. The suggested fix is a downgrade to an old major version.

## Log

Newest first. One short entry per task: what changed, how it was checked, what is left.

- **2026-12-10, fix, hall focus ready signal:** Reproduced it first with a new browser test that holds the product model back: the "Bringing it closer" notice disappeared after about 3 seconds while the model was still missing (6 of 6 runs, both devices). Probing the page showed the real cause: `FocusedProduct` loads the model inside its own Suspense boundary, and `Ready` sat in the outer one, so it fired once the environment map was in. Changing `Ready` from a render-time `useState` call to an effect alone did not help. Moved the signal into the model's boundary, keyed per product, and made `scene/ready.tsx` the one `Ready` for the hall focus and the 3D shelf. The notice now stays until the model arrives. Checked: the new test fails on the old code and passes on the fix (10 of 10 runs), `npm run check` (185 unit tests), and the full suite (118 passed, 4 skipped by device). The first full run also had the 3.6 proof-retry test hit its 30-second limit under load, and its cleanup timed out, leaving two test orders and one screenshot. Removed them, gave that test and both cleanup hooks more time, and added a teardown that sweeps any "E2E Test" order after every run; the database was empty after the next run. No new packages. Left: when the arrows move to another product, the live view still counts as ready while the next model loads (unchanged behaviour).

- **2026-12-10, 3.6:** Completed the private order page: status and next step for every status, the clinic's account name, number and exact total with copy buttons while a mobile money payment is due, the proof form (screenshot checked and shrunk in the browser, upload straight to private storage with progress, retry without losing what was typed, transaction ID checked as the database does), "Proof received" afterwards, the reason and a new upload after a rejection, "Copy the link" and sharing, a WhatsApp button with the order number, and a refresh every minute while visible. Added `createProofUpload` and `submitPaymentProof` (rate limited per order, the stored file's first bytes checked and a bad file deleted, then `submit_payment_proof`), the order-link headers in `next.config.ts`, and a copy button primitive. Checked: `npm run check` (185 unit tests, 15 new: file sniffing including a renamed text file, PDF, HTML, WAV and GIF, and the proof schemas), 5 new browser tests against the development database (headers, account fallback and a proof accepted with the database updated; a renamed text file refused by the browser, and image bytes swapped for a PDF on the way to storage refused by the server and deleted; a stopped upload retried in French; a 36 MB image shrunk and accepted; wrong and missing tokens showing nothing), the screenshot refused at its public address, by key and with an anonymous session while a signed link opens it, the order tests 3 times in parallel (30 passed), the full suite (116 passed, 4 skipped by device), the database confirmed empty of test orders and files afterwards, and screenshots of the payment, chosen-file and review states at 390 and 1440 px in both languages. No new packages. Left: the account box and a real mobile money order once accounts exist, the rejected notice in the browser (4.2), and sending the queued emails (4.5).

- **2026-12-10, 3.5:** Built checkout on one page: contact (phone required, email optional), delivery zone with its fee or "confirmed by the clinic", address and note, the payment methods each zone offers (cash on delivery where allowed, mobile money only with an active account, read by method name only), and a summary from server prices. Built `createOrder`: a shared Zod schema with no price field, phone numbers in any usual Cameroon or international form stored as E.164, the honeypot, 5 orders per 10 minutes per hashed address, the HMAC order token, the database errors mapped to messages, and the catalogue revalidated. The browser keeps one idempotency key and a draft per tab until the order exists. On success the cart empties and the minimal private order page opens (not indexed, no referrer, a real 404 that reveals nothing for a wrong token). Added `ORDER_LINK_SECRET` to `.env.example`, the env check and `.env.local`. Documented two one-way feature imports, including the one 3.4 added. Checked: `npm run check` (170 unit tests, 58 new: phone forms, methods per zone, the schema dropping prices, tokens and rate-limit keys), 9 new browser tests on the production build against the development database (a cash order in Buea with the stored phone and totals; a price changed in storage and in the request body; a double tap; a lost reply then a retry, one order each; cash on delivery sent for a quoted zone refused by the server; a quoted zone with no method; field errors and a reload keeping what was typed; an empty cart; no sideways scroll at 360 px), the checkout tests 3 times in parallel (54 passed), the full suite (106 passed, 4 skipped by device), the test orders confirmed deleted, and screenshots of errors, a quoted zone, a filled form and the order page at 360, 390 and 1440 px in both languages. No new packages. Left: the order page itself (3.6), sending the queued emails (4.5), and a real mobile money order once accounts exist.

- **2026-12-10, 3.4:** Built the cart. The browser stores only kinds, IDs, quantities and the price last seen (`lib/cart`); `loadCartLines` loads names, sizes, prices, photos and availability from the cached catalogue in the visitor's language. Added the cart drawer (mounted in the site layout), the `/cart` page (not indexed), a header cart link with a count, quantity steppers within 20, remove with undo in place, a subtotal from server prices only, a notice and "Was" price when a price changed, and marked lines for sold-out, unpriced and withdrawn items that stay out of the subtotal and hold back checkout. Connected add in the showroom panel, the 3D shelf, the set cards in the routine table and editorial page, product pages and set pages, each with "Added" and "View cart" beside the button. Removed the "coming soon" messages. Found and fixed a race in repeated test runs: an add pressed before the layout's sync ran was overwritten by the stored cart; every change now reads storage first and saves at once. Checked: `npm run check` (112 unit tests, 39 new: totals, limits, damaged and old stored data, blocked storage, the race, other tabs, the resolver and the input schema), 18 new browser tests on the production build (adding, quantities, undo, reload, language switch, a second tab, sets, a changed price, a withdrawn item, four kinds of damaged storage on three pages, and adding in the showroom without moving the address, view or scroll), the cart tests 8 times in parallel (144 passed), the full suite (88 passed, 4 skipped by device), and screenshots of the drawer, cart page, empty cart, undo, product page and showroom panel at 390 and 1440 px in both languages. No new packages. Left: the copy flying into the bag, and checkout (3.5).

- **2026-12-10, 3.3 shelf test:** Found why the 3D shelf test failed in full runs. Playwright's click on "Hold the shelf in 3D" waits for the button to hold still, but the hall text drifts with the render. On a busy machine Playwright then retried with the page scrolled to other positions, once from 2628 to 2188 px, which is the body-care stop, so the tour walked one hall back before the shelf opened. Reproduced it with a logging copy of the test. Checked that a visitor cannot hit it: tabbing to the button left the scroll unchanged in 5 of 5 runs, and the button is always on screen. The earlier timeouts in "the routine table shows the four sets" and the French panels test are the same flaw, since they click buttons in the same drifting text. Added `pressHallButton` (focus and Enter) for all six such presses. The shelf test now also checks that opening does not scroll. No app code changed. Checked: the shelf, hall content and shop tests 10 times each in parallel (330 passed, load average 15), and the full suite twice (70 passed, 4 skipped by device).

- **2026-12-10, 3.3:** Built `/shop` with category links that show the same counts as the halls' "See all" cards (`filterCounts`, now shared with the home page), search in both languages, four sorts, filters in the address, a GET form that works before the bundles load, and empty, loading, error and not-found states in both languages. Built `/shop/[slug]` (photos or a "Photo coming soon" space, sizes with their prices, sold-out and unpriced sizes with a WhatsApp link, quantity, details, related products) and `/shop/sets/[slug]` (photos of the contents, price, contents with links, adults-only warning). Moved the query to `features/catalogue/server/`, added per-item stock to set contents, moved the cart types to `src/types/cart.ts`, and made `ProductDetails` the one details block for the shop and the showroom panel, with the adults-only precautions in a warning box. Product photos are served through `next/image` from Supabase Storage (`next.config.ts`). Found and fixed two problems on the way: a loading boundary that made 404s answer 200, and a server-side not-found page that made every product page dynamic. Checked: `npm run check` (73 unit tests, 13 of them new), 22 new browser tests on the production build (no Three.js, real 404s for drafts and unknown sets in both languages, no missing strings, filters and Back, search and sort surviving a reload, size switching, adults-only notices, the `/shop/sets` redirect), and screenshots of every page and state at 390 and 1440 px in both languages. No new packages. Left: the shelf test under Known issues, photos for 16 products (question 8), and the cart (3.4).

- **2026-12-09, 3.2:** Connected the showroom to the database: a cached public catalogue query, showroom keys and `--large` sizes mapped from it, and the sample data deleted. Sold-out products say "Back soon" and offer others from the hall; "See all" counts come from the categories and sets. Added content panels for the routine table (four sets, contents, prices, add in one tap), the treatment suite (`features/treatments`, "Treatments coming soon" with a WhatsApp link in the visitor's language), the lounge (story and three compressed videos, `npm run videos`) and the counter (zones and fees, WhatsApp, phone, shop). Added the editorial page after the tour, and a keyboard and screen reader product list in every hall. At the user's request the 3D shelf now slides along one row at product height, settles on a product on narrow screens, keeps cards under their products, and frames products at about 45% of the view (from 25 to 29%). Checked: `npm run check` (60 unit tests), new browser tests (sets, French panels and WhatsApp link, lazy videos, keyboard list, editorial, a swipe that settles on the next product at the same height), the full Playwright suite (48 passed, 4 skipped by device), the tap-area tests at 360 to 1440 px in both languages run twice, and screenshots of every content hall, panel, the shelf and the editorial page at 390 and 1440 px in both languages. No new packages. Left: questions 22 and 23, the showroom shrinking into the editorial page, and the cart (3.4).

- **2026-12-09, 1.3:** Read the price list and all ten flyers at full size and wrote the catalogue in `supabase/seed/catalogue.ts`: 4 categories matching the hall links, 28 products with 33 sizes, 4 sets, 3 zones, and English and French text that follows the claims rules (UV, skin-condition, prevention and "lightens" claims rewritten; Example List ingredients left out). Chose 14 photos for 12 products from a contact sheet of all 118, made 1200 × 1500 WebP copies (811 KB in all) and uploaded them. `npm run seed` uploads, then runs one transaction that only adds rows. Checked: 10 new database tests (every price against the parsed price list, every list line used, set totals, drafts and unpriced sizes refused by `create_order`, drafts hidden from visitors, a second run identical, dashboard edits kept); `npm run test:db` 93 passed; on the live project a second run kept all 14 photos and left every table's fingerprint identical; a visitor sees 26 products, 4 sets and 3 zones and loads a photo. No new packages. Left: questions 17 to 21, photos for 16 products, and a fluent speaker's check of the French. Public sign-up was switched off afterwards and checked.

- **2026-12-09, 1.2 finished:** Linked `kentabeautyclinic` (`tshatuguepzicqatbbtg`, eu-west-1), re-ran the 83 database tests, and pushed the six migrations. Regenerated `src/types/database.ts` from the project: the public schema is identical to the 1.2 file; only Supabase's `graphql_public` and a version hint were added. Checked on the live project: Row Level Security on all 18 tables, `orders` in the Realtime publication and a visitor can subscribe, both buckets with the right limits, empty search path on every security definer function, a visitor refused on every private table, both buckets and every function, a signed proof upload working while the file stays unreadable to visitors and by public address, and a short signed link working. The check file was removed. Fixed the two database scripts for CLI 3. No new packages. Left: public sign-up is on (dashboard switch), and staff sign-in and Realtime delivery to staff are first checked with real accounts in 4.1 and 4.2.

- **2026-12-09, 3D shelf:** The user found the hall products too small and asked to hold the shelf in full 3D, with a description for each product. Added "Hold the shelf in 3D" to every hall with showcased products: a full-screen live view of the Blender shelf unit with the hall's products, orbit and zoom by drag, pinch, wheel or buttons, a label card per product (name, size, price, first sentence), and the product lifting over a dimmed shelf into the existing panel, which now takes an optional turn handler. Wrote descriptions, benefits, usage and precautions from the flyers for Stretch Mark Repair Cream, Coffee Scrub, the body lotion and Whitening Face Cream, and gave the large glow oil the small one's words. Ingredients marked "Example List" or unclear stay hidden (open questions 18 to 20). Checked: `npm run check` (51 unit tests), the full Playwright suite (39 passed, 3 skipped by device) with a new shelf test run 8 times, and screenshots at 390 and 1440 px in both languages of the shelf, a turned view and a lifted product. No new packages. Left: the stair-stepped marble close up, the hall focus's early ready signal, and the client's view of the shelf.
- **2026-12-09, 3.1:** Built the three levels over the renders: the closed building and roof lift, the showroom with gold hall glows and glass cards, halls with drift, Blender outlines and 44 px pins, the hall buttons and floor plan, and the live product lifting from its rendered copy with the render camera, environment map and exposure. Every move plays its clip or cuts; only the next likely clip is loaded, and a clip that is slow, fails or stalls becomes a fade. The GSAP and Lenis tour runs over nine stops; clicking leaves it and scrolling rejoins at the current hall. `?hall=` and `?product=` start the page at that level, and Back, Forward and refresh restore the view and scroll. Added the still tier with the same tap areas, "Skip to shop", "See all" per hall, previous and next arrows in the panel, and focus returning to the pin on close. Removed the 1.5 shelf scene and the old posters. Fixed the product matrices at the source and regenerated `taps.json`. Checked: `npm run check` (43 unit tests), the full Playwright suite (37 passed, 3 skipped by device), tap areas at 360, 390, 768 and 1440 px in both languages, every way back, mid-flight and double clicks, rotation, fast scrolling, reduced motion, aborted clips, the phone budgets (0.11 MB first, 0.24 MB a hall), the close test 100 times under five parallel workers, and screenshots at 390 and 1440 px in both languages. No new packages. Left: the known issues above, and the client's verdict.

- **2026-12-07, 2.3 fixes:** Enlarged the products in every hall view: each hall now gathers its showcased products into one featured display (two niche columns in face care, a featured bay in body care, a stepped display on the soap bar, both oil sizes on the glow oil plinth), and a new `npm run showroom -- fit` frames both camera shapes on it. Products went from 3 to 26 px to 11 to 47 px on a phone and from 5 to 60 px to 26 to 127 px at 1440, and every showcased product is now in frame in both shapes. Clips hold still for two frames at each end, so the seams leave no trace. Added the review page, `halls.ts`, one shared budget calculation for the page and the tests, and clip lengths read from the encoded files. Re-rendered everything (6 h 15 min). Checked clip paths on the frame sheet, seams frame by frame, the review page at 1440 and 390 px in both languages with a clip played through, and `npm run check` (23 tests). Every budget is met. No new packages. Left: the entrance stays smallest on a phone (11 to 18 px); walks are fast and brush past door frames; the body care walks are the largest clips at about 2 MB; the client has not seen the new hall views.

- **2026-12-07, 2.3:** Lit the showroom (smaller warm ceiling lights, cool daylight through the shopfront and skylight, warm LED strips under every shelf board, the glow oil room left dark), fixed three layout faults, and rendered everything the website shows: 22 Cycles stills, 18 EEVEE clips encoded both ways in both shapes (72 MP4s), 18 hover masks, 9 environment maps, and cameras and tap areas as JSON. `npm run showroom -- all` rebuilds it all, `hall <key>` one hall, `--resume` picks up a stopped run. Checked every clip path on a frame sheet, seams frame by frame, flicker (none), still compression against the PNGs, and tap outlines over the renders. Every budget is met with room: 0.29 MB first download, 0.46 to 0.99 MB a hall, 0.68 MB product focus, 7.2 MB for the whole tour. `renders.test.ts` enforces them. `npm run check` passes. No new packages. Left: products are tiny in the hall views (3 to 26 px on a phone), so 3.1 needs pins; a few products fall outside the portrait frames; walks are fast (8 to 18 m in 1.5 s) and brush past door frames; a faint trace of the seam correction for a frame or two; the client's verdict on the showroom.

- **2026-12-06, 2.2:** Built the flagship showroom from scripts: nine halls in a loop, the shell, a ceiling hidden from above, the closed roof with the logo on the skylight, the real marble, the 1.5 shelf (refactored into `kenta/fixtures.py` and checked pixel-identical) and the 15 product models as showcases and stock. Drew the banner, sign, skylight and screen from the real logo paths; certificates are generic. Rendered the labelled plan, previews of all 11 views in both shapes over two rounds of fixes, and the entrance fly-in in EEVEE: 8.4 to 9.2 s a frame, 453 to 620 KB at full size. The full set is estimated at about 5.5 hours overnight, inside every budget. No new packages. Left: the client's verdict, the lighting and wall detail in 2.3, products are small in the wide views, the treatments and lounge halls are sparse, and the roof-lift and hall-to-hall clips are not rendered yet.

- **2026-12-05, 2.1:** Went through all 95 photos and chose 15 showcase products. Built 12 new models, 8 new container shapes (rounded-square shapes, a dropper hood and a soap sleeve) and 12 labels. Compared each with its photo over three rounds and fixed proportions, colours, spacing and shapes. All 15 files open with both nodes and their label, and the 12 new ones total 1.9 MB. Left: the client's verdict, which packaging is current (question 15), the best sellers (question 16), and a look at the new models in the browser scene, which loads only the first three until 3.1.

- **2026-12-05, plan change:** Replaced the nine-station clinic walk with the flagship showroom after studying the user's reference video frame by frame. Updated SHOWROOM_3D, PRD, CONTENT (questions 13 and 14, treatments, showroom selection), ARCHITECTURE, DESIGN_SYSTEM (showroom overlays), DATABASE (`showroom_key`), TESTING, DEPLOYMENT (bandwidth), CLAUDE.md and the prompts for Days 2, 3 and 5.1. No code changed. Left: the showcase list (2.1), render time measured on one clip (2.2), and the treatment list and figures from the client.

- **2026-12-05, 1.5:** Built the shelf section from the real marble print, with baked light, instanced stock, the scroll move, product focus, the panel, history links and the still view. 18 browser tests cover every way of closing, exact scroll return, Back, shared links, double clicks, closing mid-flight, resizing, reduced motion and staying in 3D. All budgets are met on this Mac. Left: real phones, depth blur, and the client's verdict on realism.
- **2026-12-04, 1.4:** Built the label and model pipeline, and three products from three container families. Compared each render with its reference photo, and loaded the compressed files in Three.js from the front, side and back, in both detail levels, without errors. Left: label fonts are close matches, and the dimensions are estimates.
- **2026-12-04, 1.2:** Wrote six migrations, the order functions, access rules, storage buckets, three Supabase clients and the types. 83 database tests pass on an empty Postgres 17, covering visitor, former staff, staff and owner access, every status move, the last item, repeated keys and reused transaction IDs. Removing each lock on purpose made a test fail. Left: nothing has run on a real Supabase project yet, including Realtime and Storage.
- **2026-12-04, 1.1:** Traced the logo into three SVGs and built the icons and web manifest. Finished the tokens, 15 primitives, header, footer, language switch and the development page at `/design-system`. Typed the next-intl locale and message keys. Compared the logo with the banner, the animation and the flyers. Checked the page by keyboard, with axe, and by screenshot at 390px and 1440px in both languages. Left: a fluent speaker checks the French.
- **2026-12-03, 0.1:** Scaffolded the app, organised brand files under `brand/`, and wrote the documentation. Lint, types, unit tests, build and browser tests in both languages pass.
