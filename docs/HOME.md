# Home page and services

The home page introduces Kenta Beauty Clinic as a whole: the skincare it makes and the services it offers at the clinic. It is a scroll-driven story with a live 3D hero. The flagship showroom moves to its own page, `/showroom`, and the home page invites visitors into it. Decided with the user on 29 December 2026; see the decisions in [PROGRESS.md](PROGRESS.md).

## Reference

The user pointed to tanexsarl.com. Rendered on 29 December 2026, it has no WebGL at all: it is a chaptered scroll story built from a photo hero, small animated brand drawings (a globe, a bike riding a road between service cards), a progress rail with a moving marker, a dark map section, contact, questions, and a one-word closing line ("Delivered."), with a "Pause motion" control. We take its discipline: one idea per section, steady pacing, a progress rail, brand drawings, a closing line and a pause control. We do not copy its look, words or drawings.

What we add is a live 3D hero built in Blender from the brand's own mark and real product models.

## Art direction

Skincare lab meets spa. Warm white marble, the forest and leaf greens, fine gold lines, slow light. It uses the tokens and type in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), so the home page, the showroom and the shop read as one brand. The logo's leaf is the hero, and the thin gold curve from the flyers draws the progress rail and the "how it works" steps.

## Sections

Top to bottom. Every section is real HTML; the 3D hero is the only canvas.

| # | Section | Content | Motion |
|---|---|---|---|
| 1 | Hero | Headline, one line, "Shop skincare" (main), "Book a service" (WhatsApp), "Enter the 3D showroom" | The 3D hero; headline revealed line by line |
| 2 | What we do | Five tall photos: skincare, makeup, spa and massage, hair, nails. Each has its name, one short line and its link | One is open at a time. Hover, focus or tap opens one; until then they open in turn |
| 3 | Brand statement | A photo and one short sentence from the brand story | Words light up as they scroll past |
| 4 | From our shop | Products and sets from the live catalogue, with prices and quick add. Not called best sellers until the client says which sell best (CONTENT, question 16) | Cards rise in; the existing photo flight to the cart |
| 5 | Service menu | The published services as photo cards, three to a row: each service's name, a line about it, price and duration when the client has given them, and "Book on WhatsApp" | None |
| 6 | Showroom teaser | The rendered open showroom, the hall names and "Enter the 3D showroom" | The render grows to full width as it scrolls in; the button opens `/showroom` |
| 7 | How it works | Two rows of three steps. Order: cart, pay by mobile money or cash, delivery. Book: WhatsApp, staff confirm, visit | A gold line draws from each step to the next. Side by side, both rows share one grid, so their steps line up |
| 8 | Visit the clinic | Buea, WhatsApp, and the address and opening hours once the client gives them (open question 24); a static map image, not an embedded map | None |
| 9 | Questions | Short answers drawn from the existing policy pages, with FAQ structured data | Accordion |
| 10 | Closing line | One short line in the brand's voice, then the footer | Fade in |

- No reviews, testimonials or figures until the client supplies them with consent (open questions 14 and 28).
- "Pause motion" sits in the bottom corner from the hero onward. It stops the hero, the rail and every reveal, and is remembered for the visit.
- "Skip to shop" stays in the header as on every page.

## 3D hero

- **Object:** the Kenta leaf symbol (`public/images/logo/symbol.svg`), extruded as frosted glass with a gold edge, floating over a marble plinth made from the clinic's own drawer-front marble. Three or four real product models from the showroom float around it: Radiant Glow Oil, Whitening Black Soap and Mango Body Butter, or the client's best sellers once open question 16 is answered.
- **Built in Blender** by `blender/scripts/build_hero.py`, exported as one compressed GLB with baked light, reusing the product models in `public/models`.
- **Still first:** the same scene is rendered in Cycles as the hero image, in landscape and portrait. It is the Largest Contentful Paint. The live scene fades in over it only after the page has loaded, and is placed to match it exactly, as the live product matches the hall renders.
- **Movement:** it tilts gently towards the pointer, or with the phone's tilt where the browser gives it. As the hero scrolls away the leaf turns and the products drift apart. Past "What we do" the canvas frees its renderer. See "Live hero, as built".
- **Code:** loaded with a client-only dynamic import from `features/home`, never by other pages. The scene shares nothing with the showroom code except the product models and helpers already in `lib`.

## 3D hero, as built (H.3)

`npm run hero` rebuilds every hero file from nothing: `blender/scripts/build_hero.py` builds and renders the scene in Blender, then `scripts/build-hero.mts` encodes, compresses, measures and makes the contact sheet (`blender/renders/hero-contact.jpg`). `npm run hero -- encode` publishes what is already rendered. Raw renders stay in `blender/renders/hero`, which is not served.

| File | Holds |
|---|---|
| `public/images/home/hero/landscape.avif`, `.webp`; `portrait.*` | The still: the page's first image and its Largest Contentful Paint |
| `public/images/home/hero/plate-landscape.*`, `plate-portrait.*` | The same frame without the leaf and products, which still cast their shadows. The live scene draws them over it |
| `public/models/hero/hero.glb` | The leaf (`hero__leaf`, holding `hero__glass` and `hero__gold`) and the three products (`product__<slug>`), placed as rendered. Meshopt, WebP textures at 1024 px |
| `public/models/hero/env.hdr` | 256 × 128 equirectangular map from the leaf's centre, the leaf and products hidden: what they reflect |
| `src/features/home/generated/hero.json` | Both cameras, exposure, tone mapping, the map's position, the node names and the measured sizes, in Three.js axes (Y up) |

**Scene.** The leaf is `symbol.svg` imported as a curve, centred and scaled to 30 cm, never stretched: the glass is the filled outline extruded 2 cm with a rounded 3 mm edge, in frosted glass tinted with the logo's lime (roughness 0.1, IOR 1.45); the gold is the same outline as a band round every edge, outside and inside the cut-outs. It stands 36 cm above the floor, turned 18° so the gold shows. Below it a 22 cm marble plinth in the clinic's drawer-front print (`kenta/marble.py`) with a gold lip. Radiant Glow Oil, Whitening Black Soap and Mango Body Butter float around it at real size, built by the same code as their product models. A seamless paper-white sweep, leaning to the brand's mint, fills the background.

**Light.** A bright studio surround and three emissive panels: a large key above left, a warm fill right, and a rim strip behind the leaf seen only in reflections, which draws the gold edge. Three dark cards out of frame, also seen only in reflections, give the gold its dark bands. The backdrop has a faint glow of its own, so it stays near the page's paper white without overexposing the leaf and labels. AgX Medium High Contrast with exposure +1.0, as recorded in `hero.json` for the live scene.

**Framing.** The text goes left of the hero on wide screens and above it on phones. The page anchors the landscape image to its right edge (`object-position: right`) and the portrait image to its bottom, so a narrower or taller screen crops the text side, never the hero. The contact sheet shows both at 1440 × 900 and 390 × 844 with the text area marked. The live camera must crop the same way (H.5).

**Measured on 29 December 2026.** A full render takes about 7 minutes on the 2019 MacBook Pro (CPU, 128 samples).

| Measure | Measured | Budget |
|---|---|---|
| Portrait still, the first image on a phone | 14 KB AVIF, 22 KB WebP | Part of the 600 KB first download |
| Landscape still | 18 KB AVIF, 28 KB WebP | |
| Live hero files on a phone: model, map and portrait plate | 605 KB (523 + 78 + 4); the map was 55 KB until H.5 made it see the lights | 1 MB with the 3D code, which H.5 measures |
| Triangles | 113,568 | 150,000 |

The model is mostly the products' geometry: Whitening Black Soap alone is 42,640 triangles. If the 3D code pushes the live hero past 1 MB, use a lighter third product before lowering the leaf's detail.

**Changes from the plan above.**
- The backdrop and plinth never move, so they are not in the GLB with baked light: they are the plate, rendered exactly by Cycles. Only what moves is live. This matches better, and the GLB carries no baked textures.
- The products are built into `hero.glb` at 1024 px textures instead of loading their showroom files. The three showroom files alone are 700 KB with 2048 px labels; on screen here the products are a third of their showroom size.
- The leaf and products cast their resting shadows into the plate. When the live scene moves them, those shadows stay; with objects floating 5 to 40 cm above the floor in soft light they are faint.

## Home page, as built (H.4)

Built at a preview address in H.4 and moved to `/[locale]` in H.7, where it replaced the showroom; the preview address is gone. Its title and description are under `home.meta`, its share card is `public/images/share/home.jpg` (the hero still with the logo, made by `npm run share-image`, which `npm run hero` also runs), and its structured data is the website, the clinic and the questions.

- **Code.** `features/home`: `components/home-page.tsx` puts the sections in order, one component per section, `picks.ts` (which products show) and `motion.ts` (scroll maths), both unit tested. The route (`app/[locale]/(site)/page.tsx`) loads the catalogue, services and contact, and passes in the shop's `ProductCard` and `SetCard` (now with `headingLevel`) and the services' `ServiceList`, since features do not import each other. "Enter the 3D showroom" goes to `SHOWROOM_PATH` in `config/site.ts`.
- **Server first.** Every section is a Server Component and the page is whole without JavaScript (checked in `e2e/home.spec.ts`). The questions are `<details>`, which open without it.
- **Motion.** One client component, `HomeMotion`, mounted once. It marks the page `data-motion="on"`, and only then does CSS in `globals.css` hold back what has not been reached: sections rise in as they arrive (an IntersectionObserver), the statement's words light up with scroll, the showroom render grows from 88% to full size, and the gold lines in "How it works" draw in. What is on screen at arrival shows at once. "Pause motion" (bottom right) stops it all and shows everything, for the rest of the visit (session storage); with reduced motion it is off and the button is not shown. H.5's live hero reads the same `data-motion`.
- **Hero.** The still is the page's first image, loaded eagerly at high priority from `getImageProps` with a portrait and a landscape source. On landscape screens it fills the first screen behind the text and keeps its right edge. On portrait screens there is not room for both: the text comes first and a square crop of the image's lower half follows, tucked under the text's last line, so a 390 × 844 phone shows the whole hero on its first screen. The section's background is the `studio` token, the render's own backdrop.
- **What we do (reworked 30 December at the user's request).** `components/photo-panels.tsx`: skincare, then each service category with a published service, as free photos (CONTENT, "Photos") from `config/clinic-photos.ts`. From 1024px they stand side by side and one is open. They open in turn every 3.5 seconds while on screen, and stop for good once the visitor hovers, focuses or taps one, or pauses motion. On wide touch screens the first tap opens a panel and the second follows its link. Below 1024px they are a row to swipe with every photo whole. Each is a plain link, so they work without JavaScript. This replaced the five long chapters and their rail.
- **Visit.** Buea, the clinic's number, the Buea delivery fee and WhatsApp. No address, hours or map until the client gives them (question 24).
- **Questions.** Five short answers taken from the delivery, payment and services pages, with FAQ structured data built from the same words.

## Live hero, as built (H.5)

- **Loading.** `components/hero-live.tsx` decides the tier in the browser: motion on (not reduced, not paused), WebGL 2, no data saver, and not already found too slow this visit. Only then, once the still has decoded, the page has loaded and the browser is idle, does it import `scene/hero-scene.tsx`, the only module that pulls in Three.js. The still tier never downloads it (checked in `e2e/home.spec.ts` and by `scripts/measure-home.mts`).
- **Matching the still.** The canvas fills the same box as the image. Its camera is the render's (`hero.json`), cropped with a view offset computed by `framing.ts` exactly as `object-fit: cover` crops the image (landscape keeps its right edge, portrait its bottom). The plate is the scene's background, cropped the same way, so the glass refracts it. AgX tone mapping at the still's exposure. Measured over the hero box once the 600 ms fade has finished: a mean difference of 2.6 (desktop) and 3.2 (phone) on 0 to 255, about 1.5% of pixels differing by more than 40.
- **What had to change to match.** The environment map is rendered with the light panels and dark cards visible, which the glass and gold reflect. Cycles renders with refractive caustics on, as the shop's product stills do; without them no light passed clear plastic and the butter and paste inside rendered near black. In the browser only the leaf uses transmission: inside a transmissive container Three.js washes out the contents, so the products' clear plastic is drawn as plain see-through plastic (18% opaque), which also costs far less. The leaf's glass gets 2 cm of thickness and a faint glow in its own lime (Three.js's frosted glass reads greyer than Cycles'), and its roughness follows the canvas width, because Three.js blurs frosted glass more on a small canvas.
- **Movement.** The leaf leans towards the mouse, or with the phone's tilt where the browser gives it without asking (no permission prompt, so iPhones do not tilt it). The leaf and products float a few millimetres, growing in over two seconds so the first frames match the still. As the hero scrolls away the leaf turns and the products drift apart. The plan's turns for each "What we do" chapter were dropped: the hero is off screen while the chapters are read, so nothing would show them.
- **Interaction (30 December).** Dragging sideways turns the leaf, and letting go swings it on to face front; a press sends it round once. Vertical swipes still scroll the page. Products on sale are links to their pages (`hero-spots.tsx`, an SVG that crops as the still does, so it also works on the still tier), marked with a pulsing dot; pointing at one brings it forward and turns it once. Its name shows above it on landscape screens; the glow oil's shows below, because above it would lie over the text or the leaf. From 1024 to 1279px the headline is a step smaller and its column 34vw wide, so the French text stays clear of the bottle. Mango Body Butter has no link until open question 17 is answered. At rest the leaf now settles about 20° further round than the still, and sways there, because facing front its glass hides the gold edges.
- **Drawing and freeing.** It draws every frame only while the hero is on screen, otherwise on demand. It stays mounted through "What we do" so scrolling back is instant, and unmounts past it, which disposes the model, plate and map, clears their caches and loses the WebGL context. "Pause motion" unmounts it too. Shaders compile in parallel (`compileAsync`) before the model joins the scene. The refraction pass draws at half size on canvases wider than 1,600 device pixels.
- **Stepping down.** Resolution starts at 2× on a mouse and 1.5× on touch, drops by 0.5 when the frame rate stays below 26 (45 on fast screens), and at 1× the still takes over for the rest of the visit.

**Measured on 30 December 2026** with `scripts/measure-home.mts` against a production build served as a staging copy, phone profile 412 × 823 at 1.75×, 4G and CPU slowed four times, on the 2019 MacBook Pro's GPU:

| Measure | Measured | Budget | |
|---|---|---|---|
| Largest Contentful Paint, phone | 1.2 s (still tier 1.3 to 1.5 s) | 2.5 s | Met |
| First download before the 3D | 480 KB, 294 KB of it JavaScript | 600 KB | Met |
| Live hero after load | 605 KB: 3D code 268 KB, model, map and plate 337 KB over the wire | 1 MB | Met |
| Still tier downloads 3D | No | No | Met |
| Frame rate | 60 fps phone profile, 60 desktop | 30 phone, 60 desktop | Met here; real phones by hand |
| Triangles | 113,568 in the model; 181,252 drawn a frame, because the leaf's refraction draws the opaque products a second time | 150,000 | Model met |
| Memory over 25 visits | JS heap 11.6, 12.3, 12.7, 12.7, 12.9 MB at visits 5 to 25, one canvas at most; the still tier creeps at the same rate (Next.js's page cache) | No steady growth | Met |
| Total blocking time, phone | 4.0 s with the live hero (still tier 0.41 to 0.48 s) | 200 ms | **Not met** |

- **Blocking time.** Nearly all of it comes after load, when the 234 KB Three.js chunk is evaluated and the model decoded; parallel shader compiling took it from 5.0 s to 4.0 s. The still tier is over budget too, and in the same profile the existing About and Shop pages block for 3.8 s and 1.4 s, so the site's own JavaScript is part of it. Both are H.8's: try delaying the 3D until the first scroll or idle period after interaction, splitting the scene chunk, and measure on a real mid-range Android, whose CPU is faster than this four-times slowdown suggests.
- **Phones.** On a phone the live leaf is flatter than its still: it loses some of the dark refracted edges and inner contrast that Cycles' thick glass gives. Desktop matches closely. If the client prefers the crisper still on phones, the full tier can be limited to fine pointers in `hero-live.tsx`.

## Budgets

| Measure | Budget |
|---|---|
| Largest Contentful Paint, mid-range Android on 4G | 2.5 s, met by the hero still |
| First download before the 3D starts, mobile | 600 KB: HTML, CSS, fonts and the portrait hero still |
| Live hero, mobile | 1 MB more: the GLB, its environment map and the 3D code, after load |
| Whole home page, mobile, scrolled to the end | 3 MB, with photos lazy-loaded |
| Hero triangles | 150,000 |
| Frame rate | 60 fps desktop, 30 or better on mid-range Android |
| Device pixel ratio cap | 2 desktop, 1.5 mobile |
| Total blocking time | 200 ms on a mid-range Android |

## Quality tiers

| Tier | For | Differences |
|---|---|---|
| Full | Most devices | Live hero, photo panels that open in turn, reveals |
| Still | No WebGL 2, data saver, reduced motion, "Pause motion", or a hero that stays under 26 fps at its lowest resolution | The hero still, no 3D code downloaded, photo panels change at once, nothing moves on its own |

Both tiers show every section, link and price.

## Service pages

- `/services` stays as the overview: every category with its services, and the services from the brand story.
- One page per category: `/services/makeup`, `/services/spa-massage`, `/services/hair`, `/services/nails`, the same address in both languages. Each has an image header, the category's services, "Book on WhatsApp", short questions and answers, and its own title, description and structured data (`Service` and `BreadcrumbList`, with only facts shown on the page).
- A category with no published service is left out of the menus and its page returns 404.
- No 3D on these pages.
- **As built (H.6).** `/services` is the overview: a card per category with a published service (its picture, how many services, their names), then how booking works and the shop. `/services/[category]` is prerendered for the four categories in both languages (`dynamicParams` off, so anything else is a 404), refreshes with the `services` tag, and answers 404 while a category has nothing published. Each page has its heading and intro, a breadcrumb, the category's services with "Book on WhatsApp", a WhatsApp button, its picture from tablet width up, and four short answers. Structured data: the clinic, the breadcrumb, a `Service` per service (an offer only when the page shows a price, a minimum price for a starting one) and the questions as an FAQ. The sitemap lists the pages of categories with a published service. The pictures are `ServiceArt` (`components/services`), the same photos as the home page; the home service menu links each category heading to its page. A list showing one category leaves out its heading and moves the services up a level.

- **Reworked 30 December at the user's request.** `ServiceCards` (home page and category pages) shows each service with a photo, a line about it, price, length and "Book on WhatsApp"; cards in a row share grid lines, so everything in them lines up. A category page is now a heading beside its photo, the cards, `BookingSteps`, three "Before you come" tips, its own questions with the shared ones, and the other categories. `/services` has the same heading and steps. `ServiceList`, the plain list, stays in the showroom.

## Services data

Services move from `src/config/treatments.ts` and the messages files into the database, so staff can edit them in the dashboard like products.

- Categories: makeup, spa and massage, hair, nails. The list is fixed in code, with names in both languages in the messages files.
- A service has names and descriptions in English and French, a category, a price or "price on request", an optional "from" flag, an optional duration in minutes, an optional photo, a sort order and a status (draft, active, archived; the dashboard calls active "Published").
- Booking stays on WhatsApp: "Book on WhatsApp" names the service in the visitor's language. There is no booking table, calendar or deposit.
- The showroom's treatment suite and the services pages read the same published services.
- Built in H.2: the `services` table ([DATABASE.md](DATABASE.md)), the public read `getServices` in `features/services` (cached under the `services` tag), `ServiceList` (the menu shown on `/services` and in the treatment suite), and the editor at `/admin/services` inside `features/catalogue-editor`, beside products and sets, so it shares their status panel, photo staging and unsaved-changes guard.
- The seed adds the services named in the brand story, and makeup, spa and massage from the user's 29 December statement, with names only and price on request, as published. Descriptions, prices, durations and photos come from the client (open questions 13, 26 and 27).

## Content rules

- Every service name, price, duration and description comes from the client or the user. Never invent one.
- Free stock photos show what a service is until the client sends photos of their own work (approved by the user on 30 December 2026; sources in CONTENT, "Photos"). Never present one as the clinic, its staff, its clients or a result.
- Claims follow [CONTENT.md](CONTENT.md#claims). Service descriptions say what happens, not what it cures.

## Approval

The user approves the hero still and the home page at the preview address before the switch. The preview runs in development and on the staging copy (`APP_ENV=preview`) only, and returns 404 in production.
