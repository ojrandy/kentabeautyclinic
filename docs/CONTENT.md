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

## Languages

- Every string exists in `messages/en.json` and `messages/fr.json`. Product text lives in the database.
- French is written naturally, uses "vous", and is checked by a fluent speaker before launch.
- Prices go through `formatXaf`.

## Treatments

Treatments are shown in the showroom's treatment suite and on the services page, and booked through WhatsApp only. They are not sold online, so they are not catalogue rows. Names and descriptions go in `messages/en.json` and `messages/fr.json`; prices and durations go in `src/config/treatments.ts`. A developer changes them. Moving them into the dashboard is a later option.

The WhatsApp message names the treatment in the visitor's language. Nothing is shown until the client sends the list (question 13).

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
| 13 | Treatment list: names, prices, durations and what each involves. A photo of the treatment room would help. | Treatment suite shows "Treatments coming soon" with a WhatsApp link |
| 14 | Figures for the editorial page, such as years open and clients served | The row of figures is left out |
| 15 | Which packaging is current? Acne & Pimples Face Cream has pink, black and gold lids; Mango Body Butter has a gold-band and a black lid; the body lotion has white, pink pump, square gold pump and large pink bottles | Modelled from the clearest photo of each, listed in SHOWROOM_3D |
| 16 | Which three products sell best, for the entrance podium? | Whitening Black Soap, Radiant Glow Oil and Stretch Mark Repair Cream, the three seen most in the client's photos |
| 17 | Is Mango Body Butter the price list's "Fluffy Mango Butter" (10,000), and Acne & Pimples Face Cream its "Acne Face Cream" (7,000)? | Not priced in the showroom; their tap areas stay off |
| 18 | Descriptions, benefits, usage and precautions for Gentle Face Cleanser and Rose Glow Serum. They have no flyer. | The 3D shelf card shows name, size and price only |
| 19 | Stretch Mark Repair Cream lists "Payton Fat". What is it? | Ingredients hidden |
| 20 | Whitening Face Cream has two ingredient lists: the price list's (sunflower oil, "organ" oil, benzoate, glycerin, cetearyl alcohol, niacinamide, retinol, vitamin E) and the flyer's "Example List". Which is the real formula? | Ingredients hidden |
