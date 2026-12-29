# Build prompts

The prompts that take this project from setup to launch, in order. Each one is a single task for one agent session.

## How to use this file

1. Start a new session in the project folder.
2. Send: `Run Prompt 1.1 from Prompt.md`. Change the number each time.
3. Review the result before starting the next prompt.
4. At a **Gate**, wait for the client's approval.

Run them in order unless **Needs** shows otherwise. Progress is tracked in [docs/PROGRESS.md](docs/PROGRESS.md).

| Doc | Covers |
|---|---|
| [PRD](docs/PRD.md) | What we are building |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Stack, folders, boundaries |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Colour, type, motion, components |
| [HOME](docs/HOME.md) | The home page, its 3D hero, service pages and services data |
| [SHOWROOM_3D](docs/SHOWROOM_3D.md) | The 3D clinic, pipeline, budgets |
| [DATABASE](docs/DATABASE.md) | Tables, statuses, functions, access |
| [API](docs/API.md) | Actions, routes, emails, errors |
| [CONTENT](docs/CONTENT.md) | Catalogue, claims, languages, open questions |
| [SECURITY](docs/SECURITY.md) | Roles, fraud, limits, secrets |
| [TESTING](docs/TESTING.md) | What to test and how |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | Environments, release, handover |
| [PROGRESS](docs/PROGRESS.md) | Status, decisions, log |

## Rules for every prompt

These apply to each prompt below, so they are not repeated.

**Before**
- Follow "Start every task" in [CLAUDE.md](CLAUDE.md), and read the docs the prompt lists.
- Check that everything under **Needs** is `[x]` in PROGRESS. If not, stop and say so.
- Run `npm run check`. If it already fails, report that before changing anything.
- Work on a branch named `task/<number>-<short-name>`, created from the latest approved work.

**During**
- Build only what the prompt asks for. Note other ideas in PROGRESS instead of building them.
- Keep finished features working. If you must change shared code, check every place that uses it.
- If a credential or client answer is missing, finish what does not depend on it, then mark the rest `[!]`. Never fake it.

**After**
- Meet every item under **Done when**, and show how you checked it.
- Follow "Finish every task" in CLAUDE.md, including the docs under **Update**. PROGRESS is always updated.
- Make one commit on the task branch with a clear message. Do not push or merge unless asked.

---

# Day 1: prove the showroom

### Prompt 1.1: Design foundation

**Needs:** 0.1 · **Read:** DESIGN_SYSTEM, ARCHITECTURE, CONTENT · **Update:** DESIGN_SYSTEM

```text
Build the visual foundation of the site.

1. Trace the logo from the sharpest source in brand/ into clean SVGs: symbol, full logo for light backgrounds, full logo for dark backgrounds. Compare each with the original side by side. Use the symbol to make the favicon and app icons.
2. Finish the tokens in src/app/globals.css: radii, shadows, motion durations and easings.
3. Build the primitives listed in DESIGN_SYSTEM in src/components/ui, with every state. Use accessible native elements where possible.
4. Build the public header, footer and language switch in src/components/layout. The switch keeps the visitor on the same page.
5. Add a page that shows every primitive and state, available only in development.

Do not build shop, cart or 3D features.
```

**Done when**
- The traced logo matches the original when compared by eye.
- The component page works by keyboard, and looks right at 390px and 1440px.
- Header, footer and switch work in both languages.

### Prompt 1.2: Database

**Needs:** 0.1, and a Supabase development project linked with keys in `.env.local` · **Read:** DATABASE, SECURITY, API · **Update:** DATABASE

```text
Create the database described in docs/DATABASE.md.

1. Confirm that the linked project is the development one before pushing anything.
2. Write ordered migrations for the tables, constraints, indexes, row level security, storage buckets and functions.
3. In every security definer function, set an empty search_path and revoke execute from roles that should not call it.
4. Make create_order safe under repeated and simultaneous requests.
5. Create the Supabase clients in src/lib/supabase: browser, server with the user's session, and a server-only client with the secret key. Validate environment variables with a clear error.
6. Generate the types with npm run db:types.
7. Write tests for access by visitor, staff and owner, for allowed and refused status moves, and for create_order.

Do not build any interface.
```

**Done when**
- Migrations apply cleanly to an empty project.
- Tests prove that a visitor cannot read orders, proofs or payment accounts.
- Two simultaneous orders for the last item produce one order.
- Repeating an idempotency key returns the first order.

### Prompt 1.3: Catalogue seed

**Needs:** 1.2 · **Read:** CONTENT, DATABASE · **Update:** CONTENT

```text
Load the real catalogue into the development database.

1. Read brand/copy/products-and-prices.txt, then every flyer in brand/flyers at full size.
2. Write a seed script in supabase/seed that can run repeatedly without creating duplicates or overwriting later dashboard edits.
3. Add categories, products, sizes, sets and their items, and the delivery zones from CONTENT.
4. Write English and French text that follows the claims rules. Do not publish ingredients from a flyer marked "Example List".
5. Make clean, optimised product images from the best photos, and upload them. Do not change the originals.
6. Keep products without a price in draft. Do not seed payment accounts; the owner enters those.

End with a table comparing every seeded price with the price list.
```

**Done when**
- Every price and set total matches the source.
- Products without prices cannot be bought.
- Running the seed twice changes nothing.

### Prompt 1.4: Blender pipeline and three products

**Needs:** 0.1 · **Read:** SHOWROOM_3D · **Update:** SHOWROOM_3D

```text
Build the product model pipeline and prove it on three products: Radiant Glow Oil (bottle-mist), Whitening Black Soap (jar-metal-lid) and Rejuvenating and Repair Black Soap (tub-white).

1. Study each product's photos at full size. Note proportions, lid ridges, wall thickness, label position, colour and surface finish.
2. Redraw the labels as high-resolution artwork that matches the packaging. Text must be exact and sharp.
3. Write Python scripts in blender/scripts that build geometry with real thickness and bevels, assign materials and export GLB. Make the container code reusable.
4. Render each product from the angle of its reference photo, and compare the two side by side. Keep refining until the proportions, metal, glass and label hold up.
5. Add a script that compresses the exports into public/models, and report file sizes and triangle counts.

Do not build the room.
```

**Done when**
- Side-by-side images show a convincing match.
- The models load in Three.js without errors.
- One command rebuilds each model from its script.

### Prompt 1.5: Shelf section and product focus

**Needs:** 1.1, 1.4 · **Read:** SHOWROOM_3D, DESIGN_SYSTEM, ARCHITECTURE · **Update:** SHOWROOM_3D

```text
Build one finished section of the showroom, good enough to judge the whole project by.

1. Model one bay of the real shelf: marble with gold veins, gold trim, three shelves. Bake its lighting.
2. Place the three products with natural spacing and stacking, using instances for repeated stock.
3. Build the React Three Fiber scene in src/features/showroom, loaded only on the home page, with a still image first.
4. Build the full product focus behaviour from SHOWROOM_3D: the states, drag to rotate, detail panel, every way to close, the ?product= link and exact scroll return.
5. Use seeded products if 1.3 is done. Otherwise use typed sample data from CONTENT, kept in one file that is easy to remove.
6. Add a short scroll move so the camera motion can be judged.
7. Test interruptions: double clicks, Escape mid-flight, Back, and resizing while focused.

Do not build other stations.
```

**Done when**
- Every way of closing returns to the exact scroll position.
- It works with mouse, touch and keyboard, and with reduced motion.
- Load size and frame rate are measured and reported against the budgets.
- Screenshots at 390px and 1440px are ready for the client.

> **Gate:** the client approves the realism. If they do not, refine 1.4 and 1.5 before Day 2.

---

# Day 2: build the showroom

### Prompt 2.1: Remaining containers, labels and showcase list

**Needs:** Day 1 gate · **Read:** SHOWROOM_3D, CONTENT · **Update:** SHOWROOM_3D, CONTENT

```text
Extend the pipeline from 1.4 and choose the products the showroom will show.

1. Go through every photo in brand/photos at full size. List each product with a clear packaging photo, its container family, its hall and its best reference photo.
2. Propose the showcase list: about 15 to 25 products, with the best sellers and the most photogenic, spread across the halls. Leave out products without packaging photos.
3. Extend the container code to every family needed. Vary size, lid, colour, contents and label.
4. Redraw each label exactly, correcting only "Cofee" to "Coffee".
5. Compare each result with its photo, and fix the weakest ones.
6. Match each product to its database showroom_key.
```

**Done when**
- The showcase list, with a reference photo per product, is in SHOWROOM_3D.
- One image shows every model beside its photo.
- All labels are readable and correct when focused.

### Prompt 2.2: Showroom and halls

**Needs:** 1.5, Day 1 gate · **Read:** SHOWROOM_3D, CONTENT · **Update:** SHOWROOM_3D

```text
Build the flagship showroom in Blender, as described in SHOWROOM_3D.

1. Plan the floor layout of the nine halls, with the walls and roof arranged so the cut-away view from above reads clearly. Show a top view.
2. Build every hall with scripts in blender/scripts, reusing the real marble, the shelf construction from 1.5 and the product models. Keep it recognisable as the clinic.
3. Build the closed roof with the logo on a glass skylight, and the roof lifting away.
4. Place the showcased products and their repeated stock. Put the real logo on the banner. Use the real certificates only if they are readable in the photos; otherwise keep them generic and unreadable.
5. Set up cameras for the showroom view and each hall, in landscape and portrait.
6. Render quick previews of every view in both shapes, and fix weak compositions.
7. Render one fly-in clip in EEVEE at full quality in both shapes. Report the time per frame and the file size, and estimate the full render.
```

**Done when**
- The showroom is recognisable beside the reference photos.
- Every view frames well at both shapes.
- The test clip's time and size are reported against the budgets, with a plan if they miss.

> **Gate:** the client approves the showroom from the preview renders and the test clip.

### Prompt 2.3: Final renders, clips and tap areas

**Needs:** 2.1, 2.2, Day 2 gate · **Read:** SHOWROOM_3D · **Update:** SHOWROOM_3D

```text
Produce everything the website shows from Blender.

1. Light the showroom like a bright premium clinic: soft daylight, warm shelf lights, gentle contact shadows, the darker glow oil room.
2. Render the stills in Cycles and the clips in EEVEE, in both shapes. Run long renders in the background, and check for noise, flicker and seams.
3. Render each hall's mask for the hover glow, and an environment map from each hall for the live product.
4. Export the tap area of every showcased product and the camera of every view as JSON.
5. Encode the clips and compress the images into public/, and keep raw renders out of it.
6. Make one command rebuild all of it, and one rebuild a single hall. Write the generated JSON and files to the places listed in SHOWROOM_3D.
7. Measure every file against the budgets.
```

**Done when**
- Every still, clip, mask and tap file exists in both shapes.
- Every budget is met, or the shortfall is reported with a proposed fix.

---

# Day 3: showroom and shop

### Prompt 3.1: Showroom levels and tour

**Needs:** 2.3 · **Read:** SHOWROOM_3D, DESIGN_SYSTEM, ARCHITECTURE · **Update:** SHOWROOM_3D

```text
Turn the renders into the showroom experience, replacing the live shelf scene from 1.5 on the home page.

1. Build the three levels: the showroom view with the roof lifting, hover glow and glass cards; the halls with drift, tap areas, hall buttons and the floor plan; and the product focus over the render, matched to the Blender camera.
2. Play the right clip for every move, forward and back, and load only the next likely clip ahead. If a clip cannot play or is slow to start, cut to the still.
3. Build the guided tour with GSAP ScrollTrigger and Lenis. Clicking leaves the tour, and scrolling rejoins it at the current hall.
4. Keep ?hall= and ?product= in the address, and start at that level when such a link is opened.
5. Build the still tier with the same tap areas, using cuts or fades instead of clips.
6. Add "Skip to shop" and the "See all" card at the end of each hall.
7. Handle fast scrolling, jumping, refresh part-way, rotating the phone, mobile address bars, and every interruption the 1.5 tests cover.
```

**Done when**
- Tap areas line up at 360px, 390px, 768px and 1440px.
- Every way back returns to the exact view and scroll position.
- Refreshing part-way restores the correct view.
- Downloads are measured against the budgets.

### Prompt 3.2: Hall content, sets, treatments and editorial page

**Needs:** 3.1, 1.3 · **Read:** SHOWROOM_3D, CONTENT, DESIGN_SYSTEM · **Update:** SHOWROOM_3D, CONTENT

```text
Fill every hall and the editorial page with real content.

1. Connect the showroom to the database catalogue through props, and remove any sample data. Show "Back soon" for showcased products that are out of stock.
2. Write short English and French copy for each hall, following the voice and claims rules.
3. Build the routine table with the four sets, their contents and prices.
4. Build the treatment suite as described in CONTENT, in src/features/treatments, with the WhatsApp booking message in the visitor's language. If the treatment list has not arrived, show "Treatments coming soon".
5. Build the lounge with the story, certificates and compressed videos that load only when played, and the counter with delivery, WhatsApp, contact and shop links.
6. Build the editorial page after the tour. Show the row of figures only if the client has supplied them (CONTENT question 14).
7. Add the HTML product list for each hall for keyboards and screen readers.

The cart arrives in 3.4, so define the add-to-cart callback but do not build the cart.
```

**Done when**
- A product hidden in the database loses its tap area, and the hall's "See all" count matches the shop.
- Text is readable over the renders in every hall and size.
- No text is missing in either language.

### Prompt 3.3: Shop and product pages

**Needs:** 1.1, 1.3 · **Read:** PRD, CONTENT, DESIGN_SYSTEM, ARCHITECTURE · **Update:** ARCHITECTURE

```text
Build the fast, non-3D way to browse and buy.

1. Build /shop with categories, search, sorting, and clear unavailable states. Keep filters in the address.
2. Build /shop/[slug] with images, sizes, price, details, precautions and related products.
3. Build pages for the sets.
4. Keep queries in src/features/catalogue/server, with caching and revalidation as described in ARCHITECTURE.
5. Share one product details component with the showroom panel.
6. Show the precautions clearly for adults-only products.
```

**Done when**
- These pages load no Three.js.
- Draft and archived products return not found.
- Empty, loading and error states work in both languages.

### Prompt 3.4: Cart

**Needs:** 3.2, 3.3 · **Read:** PRD, API, DESIGN_SYSTEM

```text
Build the cart.

1. Store only variant or set IDs and quantities in the browser. Load names, prices and availability from the server.
2. Build the cart drawer and the cart page: change quantity, remove, undo, subtotal.
3. Connect add to cart in the showroom, shop, product pages and sets.
4. Explain clearly when an item's price changed or it became unavailable.
5. Keep the cart when the language changes, the page reloads, or a second tab is open.
6. Unit test totals, limits, and damaged stored data.
```

**Done when**
- Adding from the showroom does not disturb the scene.
- Damaged or old stored data never breaks a page.

### Prompt 3.5: Checkout

**Needs:** 3.4, 1.2 · **Read:** PRD, API, DATABASE, SECURITY · **Update:** API

```text
Build checkout and order creation.

1. Use one page: contact, delivery zone and address, payment method, summary. No account. Phone is required and email is optional.
2. Accept the usual ways of writing Cameroon numbers, plus international numbers, and store one standard format.
3. Show fixed delivery fees in the total. For quoted zones, say that the clinic will confirm the fee before payment.
4. Offer only the payment methods available for that zone and configured by the owner.
5. Build createOrder as specified in API, with rate limiting, the honeypot and the idempotency key.
6. On success, empty the cart and open the private order page. Keep that page minimal; 3.6 completes it.
7. Keep everything the customer typed when something fails.
```

**Done when**
- Changing a price in the browser has no effect.
- A double tap or retry creates one order.
- Cash on delivery is refused by the server outside allowed zones.
- It is comfortable on a 360px screen.

### Prompt 3.6: Order page and payment proof

**Needs:** 3.5 · **Read:** PRD, API, SECURITY, DATABASE · **Update:** API, SECURITY

```text
Build the private order page and the payment proof upload.

1. Show status, items, totals, delivery and the next step for every order status, in both languages.
2. For MoMo and Orange Money, show the account name, number and exact total, with copy buttons.
3. Accept a screenshot and transaction ID. Shrink large images in the browser, show progress, and allow retry on poor connections.
4. Upload through a signed link to private storage, then check the real file on the server.
5. Show "Payment being checked" afterwards. If it is rejected, show the reason and allow another upload.
6. Add "Save this link" and a WhatsApp button that includes the order number.
7. Apply the order-link rules in SECURITY.
```

**Done when**
- A renamed non-image file is refused.
- A wrong or missing token shows nothing about the order.
- The screenshot cannot be opened without a signed link.
- A stopped upload can be retried.

---

# Day 4: dashboard

### Prompt 4.1: Admin access and shell

**Needs:** 1.1, 1.2 · **Read:** SECURITY, API, DESIGN_SYSTEM · **Update:** SECURITY

```text
Build admin sign-in and the dashboard frame.

1. Build sign-in, sign-out, password reset and invitation acceptance with Supabase Auth.
2. Write requireStaff and requireOwner helpers, and use them in every admin page and action.
3. Build the admin layout: sidebar on desktop, simple navigation on phones, language switch, account menu.
4. Hide owner pages from staff, and refuse them on the server as well.
5. Write a script that creates the first owner without a hard-coded password.
6. Keep admin pages out of search engines and shared caches.
```

**Done when**
- Visitors, deactivated users and staff are refused where they should be, including by calling actions directly.
- The frame works on a phone.

### Prompt 4.2: Orders and payment review

**Needs:** 4.1, 3.6 · **Read:** API, DATABASE, SECURITY · **Update:** API

```text
Build the order desk, the most used part of the dashboard.

1. List orders with status tabs, counts, search by number, name or phone, and paging.
2. Show new orders live, with a visible notice and an optional sound. Recover after a lost connection.
3. Build the order page: items, customer, delivery, timeline, notes, and only the actions allowed now.
4. Build payment review: screenshot, transaction ID and expected total together, the reused-ID warning, the "I saw this money in our account" tick box, and rejection with a reason.
5. Build the delivery quote form for quoted orders.
6. Add call and WhatsApp buttons, with a ready message in the customer's language.
7. Handle two staff members acting on the same order.
```

**Done when**
- A new order appears without refreshing.
- An order can go through every valid status, and invalid moves are refused.
- The second of two simultaneous approvals gets a clear message.
- All of it can be done on a phone.

### Prompt 4.3: Catalogue management

**Needs:** 4.1, 3.3 · **Read:** API, DATABASE, CONTENT · **Update:** API

```text
Let staff manage products without a developer.

1. List products with search, category, status, stock and quick availability switches.
2. Build the editor: English and French text side by side, sizes, prices, stock, precautions, status.
3. Build image upload with ordering, alt text and automatic optimisation.
4. Build the set editor. Show the sum of the items beside the set price.
5. Explain what is missing when a product cannot be published.
6. Archive instead of deleting anything that has been ordered.
7. Refresh the affected public pages after saving.
8. Warn before leaving with unsaved changes.
```

**Done when**
- A price change appears in the shop, showroom and cart.
- Past orders keep their original names and prices.
- A new product without a 3D model appears in the shop and does not break the showroom.

### Prompt 4.4: Settings

**Needs:** 4.1, 3.5 · **Read:** SECURITY, API, DATABASE · **Update:** SECURITY

```text
Build the owner's settings.

1. Payment accounts for MoMo and Orange Money: number, account name, on or off. Ask for the password again, log the change, and queue an alert email to the clinic.
2. Delivery zones: names, fixed fee or quote, cash on delivery, order, on or off.
3. Clinic details: order email address, WhatsApp numbers, announcement text.
4. Staff: invite, change role, deactivate. Never allow the last owner to be removed.
5. A readable audit log.
```

**Done when**
- Turning a payment method off removes it from checkout.
- Changing a fee affects new orders only.
- Staff cannot reach these settings by any route.

### Prompt 4.5: Emails

**Needs:** 3.6, 4.2, 4.4 · **Read:** API, SECURITY, DESIGN_SYSTEM · **Update:** API, DEPLOYMENT

```text
Build the email system.

1. Build every template in API, in English and French, with a plain text version. They must read well with images off.
2. Send queued emails after the response, and through POST /api/cron/emails with increasing delays between retries.
3. Make sure that overlapping runs cannot send the same email twice.
4. In development and preview, send only to the configured test address.
5. Show email status on the order page, with a resend button.
6. Write down the sending-domain DNS records and the scheduled job setup. Do not change live DNS.
```

**Done when**
- With Resend failing, the order still succeeds and the email goes out later.
- Running the job twice at once sends one email.
- Screenshots of every template have been checked.

### Prompt 4.6: Sales overview and customers

**Needs:** 4.2 · **Read:** PRD, DESIGN_SYSTEM, DATABASE

```text
Build the dashboard home and the customer list.

1. Put work waiting first: payments to check, orders to confirm, quotes to send, low stock.
2. Show confirmed sales, order count, average order and best sellers for today, 7 days, 30 days and a custom range.
3. Define sales as confirmed orders that are not cancelled. Show delivery fees separately. Use the Africa/Douala time zone.
4. Group customers by phone number, with their order history.
5. Export orders to CSV. Protect against spreadsheet formula injection.
6. Add readable charts with a text equivalent.
```

**Done when**
- Totals match a hand calculation on known test orders.
- It is useful with no orders, and with thousands.

---

# Day 5: launch

### Prompt 5.1: Content, French and SEO

**Needs:** Days 3 and 4 · **Read:** CONTENT, PRD · **Update:** CONTENT

```text
Make every page complete and easy to find.

1. Finish the about, services, contact, delivery and returns, privacy, terms and not-found pages. The services page lists the treatments from 3.2 with the same WhatsApp booking. Mark any business policy that the client must confirm.
2. Check every string in both languages for missing text, awkward French, and claims that break the rules in CONTENT.
3. Add titles, descriptions, canonical addresses, language alternates, a sitemap, robots rules and share images.
4. Add structured data for the business, products and breadcrumbs. Include only facts that appear on the page.
5. Work the keywords in brand/copy/brand-story.txt in naturally, without stuffing.
6. Produce a short list of text that a fluent French speaker and the client must approve.
```

**Done when**
- No placeholder text remains.
- Structured data validates.
- Order and admin pages are not indexed.

### Prompt 5.2: Performance

**Needs:** 5.1 · **Read:** SHOWROOM_3D, ARCHITECTURE · **Update:** SHOWROOM_3D

```text
Meet the budgets on ordinary phones.

1. Measure the production build first: home, shop, product, checkout and admin orders.
2. Fix the largest problems first, and measure after each change.
3. Check images, fonts, code splitting, third-party code, model loading, memory, and cleanup when leaving the home page.
4. Confirm that each quality tier is chosen correctly and steps down when needed.
5. List the checks a person must make on real phones, with exact steps.

Do not lower visual quality on high-end devices to help low-end ones.
```

**Done when**
- A before-and-after table covers every budget.
- Visiting and leaving the home page ten times does not keep increasing memory.

### Prompt 5.3: Accessibility and security

**Needs:** 5.1 · **Read:** SECURITY, TESTING, DATABASE · **Update:** SECURITY

```text
Review the whole product as someone trying to break it, then as someone who cannot use a mouse.

1. Work through "Before launch" in SECURITY, and test each item instead of only reading the code.
2. On the development system, try changed prices, guessed orders, direct calls to admin actions, bad files, repeated requests and script in text fields.
3. Add the security headers. Make sure the policy does not break 3D, video or uploads.
4. Work through the accessibility list in TESTING, including a full purchase by keyboard.
5. Fix what you find, and add a test for each serious problem.

Never run these tests against production.
```

**Done when**
- Every checklist item has evidence.
- No serious problem remains open.

### Prompt 5.4: End-to-end tests

**Needs:** 5.2, 5.3 · **Read:** TESTING · **Update:** TESTING

```text
Automate the eight end-to-end journeys in TESTING.

1. Use separate test data that cleans up after itself, and refuse to run against production.
2. Replace outgoing email with a test recorder.
3. Wait for real conditions, never fixed delays.
4. Run the suite three times in a row on desktop and mobile. Fix the cause of any unstable test.
5. If a test finds a product bug, fix the product, not the test.
```

**Done when**
- All eight journeys pass three times in a row.
- `npm run check` passes.

### Prompt 5.5: Production deployment

**Needs:** 5.4, the accounts in DEPLOYMENT, and the client's approval · **Read:** DEPLOYMENT, SECURITY · **Update:** DEPLOYMENT

```text
Release the site by following "First production release" in docs/DEPLOYMENT.md.

1. First, check that everything needed is ready: accounts, variables, approvals, open questions and real phone results. List anything missing, and stop if it blocks the launch.
2. Go one step at a time. Before each step that changes production data, DNS or email, say exactly what will change and wait for approval.
3. Never print secret values.
4. Complete the test orders on the temporary address before moving the domain.
5. After moving it, check both languages, checkout, upload, the dashboard, emails and HTTPS on the real address.
6. If a critical check fails, follow "Going back" and report it.
```

**Done when**
- A real order has passed through the live site for each payment method.
- The clinic received the email and confirmed the order.
- The previous DNS records are saved.

### Prompt 5.6: Handover

**Needs:** 5.5 · **Read:** DEPLOYMENT, PRD · **Update:** DEPLOYMENT, PROGRESS

```text
Hand the site over to the client.

1. Write a short dashboard guide in plain English and French for clinic staff: check a payment, move an order along, change a price, add a product, mark something unavailable. Use screenshots with fake customer data.
2. Complete the handover list in DEPLOYMENT.
3. Compare the live site with PRD, and list anything different or postponed.
4. Suggest what to do next, in order of value to the clinic.
5. Bring every document in line with what was built.
```

**Done when**
- Someone who has never seen the dashboard can follow the guide.
- The docs match the live product.

---

# Home page and services

Added on 29 December 2026 at the user's request: the showroom moves to `/showroom`, and a new home page presents the clinic's skincare and services with a live 3D hero. Specified in [docs/HOME.md](docs/HOME.md). The site is live, so the new home page is built at a preview address and switched only in H.7.

### Prompt H.1: Plan the home page and services

**Needs:** nothing · **Read:** PRD, SHOWROOM_3D, CONTENT · **Update:** PRD, HOME, SHOWROOM_3D, CONTENT, ARCHITECTURE, CLAUDE.md

```text
Write the agreed plan into the docs. No code.
```

**Done when**
- HOME.md specifies the sections, the hero, budgets, tiers, service pages and services data.
- The open questions for the client's service menu, photos and reviews are listed.

### Prompt H.2: Services in the database and dashboard

**Needs:** H.1 · **Read:** HOME, DATABASE, SECURITY, CONTENT, API · **Update:** DATABASE, API, CONTENT, ARCHITECTURE

```text
Move services into the database and let staff manage them.

1. Add a services table as specified in HOME.md "Services data", with paired English and French columns, row level security (public reads published rows, staff write), audit, and a new migration. Ask before pushing it.
2. Seed the services listed in CONTENT "Services", names only and price on request. Seed only adds rows.
3. Build /admin/services: a list by category, and an editor with the same patterns as the product editor (photos, draft and publish, unsaved guard). Revalidate a `services` cache tag on save.
4. Read published services with the cookie-free client, cached under that tag.
5. Point the services page and the showroom's treatment suite at the new reads, with "Book on WhatsApp" naming the service. Remove src/config/treatments.ts.
```

**Done when**
- Database tests cover the policies: visitors read only published services, staff write, nobody else.
- A service edited in the dashboard shows on /services within one request.

### Prompt H.3: Hero model and still

**Needs:** H.1 · **Read:** HOME, SHOWROOM_3D · **Update:** HOME

```text
Build the home page's hero scene in Blender, as described in HOME.md "3D hero".

1. Write blender/scripts/build_hero.py: the extruded leaf symbol in frosted glass with a gold edge, the marble plinth, and the existing product models.
2. Render the hero still in Cycles, landscape and portrait, and the camera data the live scene needs to match it.
3. Export one compressed GLB with baked light and an environment map. Measure it against the budgets.
4. Produce a contact sheet for the user to approve.
```

**Done when**
- The script rebuilds every hero file from nothing.
- Sizes and triangles are within the HOME.md budgets, measured.
- **Gate:** the user approves the hero still.

### Prompt H.4: Home page sections

**Needs:** H.2 · **Read:** HOME, DESIGN_SYSTEM, CONTENT · **Update:** HOME, ARCHITECTURE

```text
Build the home page's sections in features/home, at the preview address /[locale]/preview/home (development and staging only, 404 in production, kept out of search).

1. Build sections 1 to 10 of HOME.md "Sections" with the hero still in place of the live scene.
2. Read best sellers, sets and services from the cached catalogue and service reads.
3. Add the reveals, the progress rail and "Pause motion", with the still tier for reduced motion.
4. Write every string in both languages. Leave out any section whose facts the client has not given, as HOME.md says.
```

**Done when**
- The page works in full with JavaScript turned off, apart from motion.
- It passes at 390 px and 1440 px in both languages, checked on screenshots.

### Prompt H.5: Live 3D hero and scroll story

**Needs:** H.3, H.4 · **Read:** HOME, SHOWROOM_3D · **Update:** HOME

```text
Bring the hero to life.

1. Load the hero scene with a client-only dynamic import after the still has painted, placed to match the still exactly, and fade it in.
2. Add the pointer and phone tilt, and the scroll-driven turns for each "What we do" chapter.
3. Stop drawing and free the renderer when the hero is off screen or the visitor leaves the page.
4. Choose the tier as HOME.md "Quality tiers" says, and step down when the frame rate stays low.
```

**Done when**
- Every HOME.md budget is measured and met, in a table.
- Visiting and leaving the page ten times does not keep increasing memory.
- The still tier downloads no 3D code.

### Prompt H.6: Service pages

**Needs:** H.2 · **Read:** HOME, CONTENT · **Update:** CONTENT

```text
Build the service category pages in HOME.md "Service pages".

1. Add /services/[category] for makeup, spa-massage, hair and nails, prerendered and refreshed with the services cache tag. A category with no published service returns 404.
2. Rework /services as the overview with links to each category.
3. Add titles, descriptions, canonicals, language alternates, sitemap entries and Service and BreadcrumbList structured data with only facts shown on the page.
```

**Done when**
- Structured data validates, and every page has its English and French alternate.

### Prompt H.7: Move the showroom and switch the home page

**Needs:** H.4, H.5, H.6 · **Read:** HOME, SHOWROOM_3D, ARCHITECTURE · **Update:** SHOWROOM_3D, ARCHITECTURE, DEPLOYMENT

```text
Move the showroom to /showroom and put the new home page at /.

1. Move the showroom route to /[locale]/showroom unchanged, with its own title, description, share image and structured data.
2. Redirect old links with ?hall= or ?product= on the home page permanently to the same place under /showroom.
3. Add "Showroom" to the header and footer. Make the hall links, the sitemap and the tests use the new address.
4. Put the new home page at /[locale] and remove the preview address.
```

**Done when**
- Every showroom test passes at its new address, and an old hall link lands on the same hall.
- **Gate:** the user approves the preview before the switch is deployed.

### Prompt H.8: Speed, accessibility and tests

**Needs:** H.7 · **Read:** HOME, SHOWROOM_3D, TESTING · **Update:** TESTING, HOME, SHOWROOM_3D

```text
Run 5.2, 5.3 and 5.4 over the whole site as it now stands, with the home page and service pages included, instead of running them twice.
```

**Done when**
- Everything under "Done when" in 5.2, 5.3 and 5.4 holds for the new pages as well.

---

# Prompts for any time

### Continue unfinished work

```text
Read CLAUDE.md and docs/PROGRESS.md, then check git status and the latest commits. Tell me what is finished, what is part-way and what is next. Then continue the unfinished task from its prompt in Prompt.md. Do not restart work that is already done.
```

### Fix a bug

```text
Fix this bug: <what happened, what should happen, page, language, device>.

Reproduce it first and find the cause. Write a failing test where practical, make the smallest correct fix, and check nearby features. Update docs/PROGRESS.md.
```

### Change request

```text
The client wants: <request>.

Before coding, tell me which docs, features and finished tasks this affects, the effect on the schedule, and your recommendation. After I agree, update the docs first and then build it.
```

### Client answered a question

```text
The client's answer to open question <number> in docs/CONTENT.md is: <answer>.

Update the document, the data and any affected text in both languages. Remove the question from the list, and record the decision in docs/PROGRESS.md.
```
