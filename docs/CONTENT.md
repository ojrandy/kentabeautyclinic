# Content and catalogue

Where the words, prices and images come from, and what we may say.

## Sources, in order

1. Decisions recorded in this file and the dashboard
2. `brand/copy/products-and-prices.txt` for prices, sizes and sets
3. Packaging photos for product names
4. `brand/flyers/` for descriptions, usage and cautions
5. `brand/copy/brand-story.txt` for brand copy

Never invent a price, ingredient, size, review, certificate or medical benefit. Leave the product in draft and add it to the open questions.

## Prices

All in FCFA, copied from the price list.

| Group and size | Products |
|---|---|
| Lotions, 300ml | Caramel 10,000; Lightening 12,000; Whitening 15,000; Half-Cast Day 15,000; Half-Cast Night 15,000 |
| Body butters, 250ml | Fluffy Mango 10,000; Turmeric 10,000; Strawberry 10,000 |
| Soaps and body wash, 250ml | Turmeric Body Wash 10,000; Glow Black Soap 5,000; Whitening Black Soap 8,000; Half-Cast Whitening Soap 6,000 |
| Creams, 50ml | Hydrating & Moisturizing Face Cream 5,000; Whitening Face Cream 7,000; Acne Face Cream 7,000 |
| Glow oils, 100ml | Radiant 5,000; Turmeric 5,000; big size 20,000 |
| Scrubs, 250ml | Coffee 5,000; Turmeric & Neem 5,000; big size 10,000 |
| Serums, 30ml | Face Serum 5,000; Acne Face Serum 7,000 |
| Face wash, 100ml | For Oily Skin 5,000; Acne 7,000; Turmeric 5,000 |
| Other | Stretch Mark Cream 200ml 10,000; Sunscreen 100ml 3,000 |

## Names confirmed by the user

Show the packaging name. The price-list name is the same product.

| Packaging name | Price-list name | Price |
|---|---|---|
| Gentle Face Cleanser | Cleaning Face Wash For Oily Skin | 5,000 |
| Rejuvenating and Repair Black Soap | Glow Black Soap | 5,000 |
| Rose Glow Serum | Face Serum | 5,000 |
| Brightening and Moisturizing Body Lotion | Lightening Body Lotion | 12,000 |

## Sets

| Set | Price | Contents |
|---|---|---|
| Acne Face | 22,000 | Acne Face Wash, Acne Face Serum, Hydrating Face Cream, Sunscreen |
| Half-Cast | 68,000 | Whitening Black Soap, Whitening Face Cream, Half-Cast Lotion Day and Night, Coffee Scrub, Sunscreen, Body Butter, Face Serum |
| Caramel | 33,000 | Caramel Lotion, Hydrating Face Cream, Glow Black Soap, Turmeric Scrub, Glow Oil, Sunscreen |
| Moisturizing Glow | 33,000 | Turmeric Shower Gel, Turmeric Body Cream, Turmeric Glow Oil, Sunscreen, Turmeric Scrub |

Each price equals the sum of its items. Do not advertise a saving.

## Seeded catalogue

The catalogue in the database was loaded from `supabase/seed/catalogue.ts` on 9 December (see [supabase/seed/README.md](../supabase/seed/README.md)). After that the dashboard is the source; the seed never overwrites an edit.

- 28 products in four categories (face care, body care, soaps and scrubs, glow oils), 26 for sale and 2 drafts (the toner and the face soap, which have no price).
- The "Big Size's" line under glow oils and under scrubs is read as a big size of every product in that group, at 20,000 and 10,000. The large Whitening Black Soap in the photos is a size with no price, so it cannot be bought.
- Mango Body Butter and Acne & Pimples Face Cream are seeded under their price-list names, Fluffy Mango Butter and Acne Face Cream, with no packaging photo or showroom link until question 17 is answered.
- Products with no flyer or label text have a name, size and price only (question 18).
- Ingredients are copied as printed, except the Stretch Mark Repair Cream's, hidden until "Payton Fat" is explained (question 19). Lists marked "Example List" are left out: Coffee Scrub, Radiant Glow Oil, the Brightening body lotion and the Whitening Face Cream.
- "Use prohibited by minors" on the price list sets `adults_only` on the Half-Cast lotions, the Acne Face Serum and the Whitening Face Cream.
- 14 photos for 12 products. Products without a photo show a plain mint space marked "Photo coming soon" in the shop until the client sends one (question 8). Set pages show the real photos of the products inside; sets have no packaging of their own.

## Claims

| Do not write | Write instead |
|---|---|
| "100% natural", "free from chemicals" | "Powered by natural ingredients". Listed ingredients include retinol, salicylic acid and polysorbate 20. |
| Treats or cures acne, eczema, rashes or scars | "For blemish-prone skin", "helps skin look clearer" |
| Protects from UV, except on the sunscreen | Remove it, and advise sunscreen |
| Guaranteed or permanent results | "With regular use" |

- Keep every precaution. Products marked "Use prohibited by minors" set `adults_only`.
- Keep real product names, including "Whitening" and "Half-Cast", but do not write that lighter skin is better.
- Several flyers label their ingredients "Example List". Do not publish those until the client confirms the real formula.
- Product descriptions follow the flyer, rewritten to these rules. From the flyers we dropped "helps prevent new stretch marks", "supports skin repair and regeneration", "stimulates circulation" and "reduces cellulite".
- The client must check whitening products against the rules in Cameroon and each destination country.
- Correct "Cofee" to "Coffee" everywhere. The 3D Coffee Scrub uses the newer Kenta label from `mobile/kt8.jpg`, which spells it correctly. The older "kt beauty" label also says "100% pure & organic", which these rules do not allow.

## Showroom copy

Hall names, stories and the content panels' words are in the messages files (`halls`, `hallContent`, `editorial`). The story is rewritten from `brand/copy/brand-story.txt` without its superlatives. Product text comes from the database.

## Languages

- Every string exists in `messages/en.json` and `messages/fr.json`. Product text lives in the database.
- French is written naturally, uses "vous", and is checked by a fluent speaker before launch.
- Prices go through `formatXaf`.

## Services

Services are shown on the home page, on `/services` and its category pages, and in the showroom's treatment suite, and booked through WhatsApp only. They are not sold online, so they are not catalogue rows: they have their own table (`services`) and dashboard section, Services (`/admin/services`), where staff add, price, describe, photograph, publish and archive them (see [HOME.md](HOME.md#services-data)). The seed (`supabase/seed/catalogue.ts`, `services`) adds the list below.

| Category | Services | Source |
|---|---|---|
| Makeup | Makeup | The user, 29 December 2026 |
| Spa and massage | Spa, massage | The user, 29 December 2026 |
| Hair | Hair styling, braiding, wig installation and revamping, dreadlocks | `brand/copy/brand-story.txt` |
| Nails | Gel nails, manicure and pedicure | `brand/copy/brand-story.txt` |

- Each goes in with its name only and "Ask for the price". Descriptions, prices, durations and photos wait for the client (questions 13, 26 and 27). Until then the public cards show a general line of ours (`services.about` in the messages, by slug) and a free photo; what staff enter in the dashboard replaces both.
- The WhatsApp message names the service in the visitor's language.
- Service descriptions say what happens during the service. No results, cures or medical words (see Claims).
- Service photos are free stock photos, approved by the user (see Photos). Never present one as the clinic's own work.
- Each category page's title, intro and search description are under `services.page.categories` in the messages files; with its card line, three "Before you come" tips and its own questions; the four shared answers (booking, price, length, where) are under `services.page.questions`. The page plan (tips, steps, questions, other services) follows snsglamshairmakeupstudio.com, a site by the same agency, at the user's request; the words are our own, and none of its prices, packages, promises or client photos are used. A service's description, price and length come from the dashboard.

## Photos

Free photos under the [Unsplash licence](https://unsplash.com/license) (free for commercial use, no credit required), chosen on 30 December 2026 after the user asked for free photos. They illustrate the services until the client sends their own (question 27). To replace one, save the new file under the same name in `public/images/clinic` and check its `position` in `src/config/clinic-photos.ts` and its `alt` in both messages files.

| File | Source, on unsplash.com/photos |
|---|---|
| `skincare.webp` | `OSC6FLeoEOE` |
| `makeup.webp` | `fPIBUqnZkCY` |
| `spa-massage.webp` | `SMwCQZWayj0` |
| `hair.webp` | `tS4DRCx3Sfw` |
| `nails.webp` | `zRkla85Xe2o` |
| `welcome.webp` | `crnAlC9fcqE` |
| `services/makeup.webp` | `2rEFgXcAZLA` |
| `services/spa.webp` | `T7BDc761Dbs` |
| `services/massage.webp` | `7yeqemd-p90` |
| `services/hair-styling.webp` | `h00QRko_Ekc` (cropped to leave out a salon's sign) |
| `services/braiding.webp` | `K2D7muBun1A` |
| `services/wig-installation-and-revamping.webp` | `pCUMoUoBfFk` |
| `services/dreadlocks.webp` | `rZUUJ-WyAM0` |
| `services/gel-nails.webp` | `GV9_jUGReBo` |
| `services/manicure-and-pedicure.webp` | `gb6gtiTZKB8` |

## Home page

The home page's words are under `home` in the messages files. They follow the claims rules: the products shown are "Made by us in Buea", never "best sellers", until the client says which sell best (question 16); there is no address, opening hours, map, review or figure until the client gives them (questions 14, 24 and 28). The statement is rewritten from the brand story's first line. The questions repeat what the delivery and services pages already say.

## Pages and policies

The about, services, contact, delivery and returns, privacy and terms pages are written to the claims rules above, in both languages, under `pages` in the messages files. Facts come from the brand story, the order flow as built, and the dashboard (WhatsApp numbers, delivery zones and fees). The services page shows the treatment list from 3.2, still "coming soon" until question 13 is answered, with the services named in the brand story as plain text.

Left out of the brand story on purpose: "100% natural ingredients", "free from harsh chemicals", "visible, lasting results", "Africa's leading", "premium" and lip balms, which are not in the price list.

### Policies the client must confirm

These are proposals, written as live text so the pages are complete. Change the messages if the client answers differently, and update `policiesUpdated` in `src/config/site.ts`.

| # | Policy | Page | Written as |
|---|---|---|---|
| P1 | Damaged or wrong items | Delivery | Report on WhatsApp within 48 hours of delivery with the order number and a photo; replaced or refunded |
| P2 | Opened products | Delivery | Not taken back for hygiene reasons, unless they arrived damaged or faulty |
| P3 | How refunds are paid | Delivery | By mobile money to the number that paid; cash orders refunded by mobile money to a number the customer gives |
| P4 | Changing or cancelling | Delivery | Possible until the order leaves the clinic; paid orders refunded in full |
| P5 | When the clinic cancels | Terms | If an item is no longer available, the customer cannot be reached, or payment does not arrive. No deadline is stated: how long does the clinic wait for a payment? |
| P6 | Payment number warning | Delivery | "We never ask you by message to pay to another number." The clinic must keep this promise |
| P7 | Delivery times | Delivery | "It depends on where you are", told when the order is confirmed. Typical times for Buea and elsewhere would be better |
| P8 | Quoted destinations | Delivery | Douala, Yaoundé, Bamenda, Kribi and abroad, quoted before payment. Does the clinic deliver to all of them? |
| P9 | How long data is kept | Privacy | "As long as we need it" for delivery, questions and accounts. SECURITY suggests deleting screenshots 90 days after delivery; nothing deletes them yet |
| P10 | Products and law | Terms | Cosmetics, not medicines; packaging may vary between batches (question 15); governed by the law of Cameroon |
| P11 | Services offered | About, services | Manicure and pedicure, gel nails, hair styling, braiding, wig installation and revamping, dreadlocks, from the brand story. Still offered? |
| P12 | Who processes data | Privacy | Vercel, Supabase and Resend, some outside Cameroon. True once the production accounts exist (DEPLOYMENT) |

Not published until the client gives them: a street address, opening hours and a public email address (question 24).

## Search

- Every public page has its own title, description, canonical address, English and French alternates and share card (`lib/seo/metadata.ts`). The default share image is the showroom entrance render with the logo; product and set pages share their first photo.
- Structured data states only what the page shows: the business (name, KT Beauty Clinic, phone, Buea, social pages) on the home, about and contact pages; Product with one offer per priced size, and BreadcrumbList, on product and set pages. No ratings, reviews, shipping or return details.
- Keywords from `brand/copy/brand-story.txt` used in titles, descriptions and copy: Kenta Beauty Clinic, KT Beauty Clinic, skincare products in Buea, Cameroon, cosmetics, glow oils, stretch mark cream, blemish-prone skin, delivery to Yaoundé, Bamenda and Kribi.
- Left out: "best", "trusted" and "near me" phrasing, and "acne treatments", "anti aging treatments", "stretch marks treatment", "professional facial treatments" and "skin rejuvenation products", which would be medical or unproven claims, or services the clinic has not listed. "Kenta Beauty Cosmetics" is not used until the client confirms it is a name they trade under.
- The order, cart, checkout and dashboard pages are not indexed: noindex in their metadata or headers, and disallowed in `robots.txt`. Searches in the shop are noindex but followed.

## For approval before launch

**A fluent French speaker** should read, in this order:

1. The delivery and returns, privacy and terms pages (`pages.delivery`, `pages.privacy`, `pages.terms`). They have legal weight.
2. Titles and descriptions shown in search results: `meta`, `pages.*.metaTitle` and `metaDescription`, `shop.metaDescription`, `productMeta`, `setMeta`.
3. The about, services, contact and not-found pages (`pages.about`, `pages.services`, `pages.contact`, `pages.notFound`).
4. Product descriptions, benefits, usage and precautions in French, in the dashboard (they were translated by us from English flyers).
5. Customer emails (`emails`) and the order page (`order`).
6. Word choices used throughout: "showroom" kept in French, "coffret" for set, "huiles éclat" for glow oils, "laits corporels" for body lotions, "Réservé aux adultes", and the English product names "Whitening" and "Half-Cast" kept as printed.

**The client** should approve:

1. The policies P1 to P12 above.
2. The about page: the story and the four values rewritten from the brand story, and the list of services.
3. The service wording: each service's line (`services.about`), and each category's tips and questions (`services.page.categories`), above all what to do before coming and bringing your own wig.
4. The home page title and description, which search results show: "Kenta Beauty Clinic | Skincare made in Buea, Cameroon".

## Showroom selection

The showroom shows a curated selection of products, chosen in Prompt 2.1 from products with clear packaging photos and listed in [SHOWROOM_3D.md](SHOWROOM_3D.md). Every product, showcased or not, is in the shop.

## Images and video

- Never serve files from `brand/`. Export optimised copies to `public/` or Supabase Storage.
- Prefer `kareme-shoot` for product cut-outs and `larry-shoot` for people and scenes.
- Videos are about 45 MB each. Compress them with the installed `ffmpeg-static`, and load them only when played.
- Ask the client to confirm that everyone shown agreed to appear on the site.

## Open questions

| # | Question | Until answered |
|---|---|---|
| 1 | Price of Hydrating & Exfoliating Face Toner | Draft, not for sale |
| 2 | Price of Acne & Pimples Face Soap | Draft, not for sale |
| 3 | Which Buea areas cost 500 and which cost 1,000? | One Buea zone at 1,000, editable |
| 4 | Volume of the "big size" oils and scrubs | Labelled "Big size" |
| 5 | Which body butter is in the Half-Cast set, and which oil is in the Caramel set? | Turmeric Body Butter and Radiant Glow Oil |
| 6 | Are "Turmeric Shower Gel" and "Turmeric Body Cream" the Turmeric Body Wash and Turmeric Body Butter? Prices match. | Assumed yes |
| 7 | Real ingredient lists for products whose flyers say "Example List" | Hidden |
| 8 | Packaging photos for Caramel and Half-Cast lotions, sunscreen and others without any | Shop only, with no invented packaging |
| 9 | Vector logo and label print files | Logo traced from the roll-up banner; label fronts redrawn from photos, with side and back text left out |
| 10 | Stock counts | Stock untracked |
| 12 | Whitening Black Soap lists "kojic dip" and "soap whitening powder". What exactly are they? | Shown as printed on the flyer |
| 11 | The labels say "Restore's your skin's" and "moisturizesand". Correct them on the 3D models? | Copied exactly as printed |
| 13 | Treatment list: names, prices, durations and what each involves. A photo of the treatment room would help. Now part of question 26 | See question 26 |
| 14 | Figures for the editorial page, such as years open and clients served | The row of figures is left out |
| 15 | Which packaging is current? Acne & Pimples Face Cream has pink, black and gold lids; Mango Body Butter has a gold-band and a black lid; the body lotion has white, pink pump, square gold pump and large pink bottles | Modelled from the clearest photo of each, listed in SHOWROOM_3D |
| 16 | Which three products sell best, for the entrance podium? | Whitening Black Soap, Radiant Glow Oil and Stretch Mark Repair Cream, the three seen most in the client's photos |
| 17 | Is Mango Body Butter the price list's "Fluffy Mango Butter" (10,000), and Acne & Pimples Face Cream its "Acne Face Cream" (7,000)? | Not priced in the showroom; their tap areas stay off |
| 18 | Sizes of the toner and the Acne & Pimples Face Soap; fuller descriptions for Gentle Face Cleanser and Rose Glow Serum, which have only their label lines; and descriptions for the 13 products that have no flyer or readable label: Acne and Turmeric Face Wash, Hydrating & Moisturizing Face Cream, Acne Face Cream, Sunscreen (and its SPF), Caramel and Whitening Body Lotion, Fluffy Mango and Strawberry Body Butter, Turmeric Body Wash, Half-Cast Whitening Soap, Turmeric & Neem Scrub, Turmeric Glow Oil | Size "to be confirmed"; label line, or name, size and price only |
| 19 | Ingredients as printed: "Payton Fat" (Stretch Mark Repair Cream), "Margo Butter" (Turmeric Body Butter), "Sander Wood Powder" (Rejuvenating and Repair Black Soap). What are they? | Stretch Mark Repair Cream's list hidden; the other two shown as printed |
| 20 | The Whitening Face Cream has two ingredient lists: the price list's (sunflower oil, "organ" oil, benzoate, glycerin, cetearyl alcohol, niacinamide, retinol, vitamin E) and the flyer's "Example List". Which is the real formula? | Hidden |
| 21 | A studio photo of the Coffee Body Scrub with the current label, and photos of every product that has none | Coffee Scrub uses a close-up from a phone photo |
| 22 | The three videos in `brand/videos` show people talking about the products. Did everyone agree to appear, and should anything they say be cut under the claims rules (prices and results are mentioned)? | Shown in the lounge, played only when pressed |
| 23 | Scans or photos of the clinic's certificates to show in the lounge | The lounge shows the story and videos; its rendered frames stay generic |
| 24 | The clinic's street address, opening hours and a public email address | Contact page and structured data say Buea only, with WhatsApp for directions |
| 25 | The policies P1 to P12 in "Policies the client must confirm" | Published as written there |
| 26 | The full service menu: which makeup, spa and massage, hair and nail services, each with price (or "from" price), duration and what it involves. Are there skin treatments or facials too? Staff can enter the answers themselves in Services | Names only, "Ask for the price" |
| 27 | Photos of the service rooms and of the clinic's own work (makeup, nails, braids, wigs), with the consent of anyone shown | Category images are 3D stills or gold line drawings |
| 28 | Client reviews the clinic may quote on the home page, with each person's consent | No reviews section |
