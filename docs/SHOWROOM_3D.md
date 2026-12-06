# 3D showroom

The home page is the Kenta flagship showroom: a large, professional product showroom that visitors fly into, hall by hall, down to a single product in their hands. This is the centrepiece of the project.

## Reference

Study these before modelling:

- `brand/photos/larry-shoot/_00A6320 copy.jpg.jpg`: the full shelf unit and banner
- `brand/photos/larry-shoot/_00A6317 copy.jpg.jpg`: shelf detail and marble
- `brand/photos/mobile/kenta9.jpg`: shelf depth, certificates, stacked tubs
- `brand/photos/mobile/kenta11.jpg`: emerald seat, snake plant, rug

The showroom is much larger and grander than the real clinic, but built from its own materials: white marble with gold veins, gold edge trim, stone tile floor, roll-up banner, framed certificates, snake plant, topiary ball and emerald seats. Someone who knows the clinic must recognise it.

The interaction model was inspired by a property website where you click a floor of a tower, the floor slides out as a cut-away model, and you fly into its rooms. We take the levels, the glass cards, the hover highlight, the room buttons and the reverse "back" flight. We do not copy its look.

## Halls

| # | Hall | Key | Design | Shows |
|---|---|---|---|---|
| 1 | Entrance | `entrance` | Marble podium under spotlights | Three best sellers |
| 2 | Face care gallery | `face-care` | Long wall of backlit marble niches, one product each | Cleansers, toner, serums, face creams, sunscreen |
| 3 | Body care hall | `body-care` | Floor-to-ceiling shelving, stock shown in quantity | Lotions, body butters, stretch mark cream |
| 4 | Soap and scrub bar | `soap-bar` | Counter-height marble bar with open bowls and bars | Black soaps, body wash, scrubs |
| 5 | Glow oil room | `glow-oil` | Smaller, darker room, bottles on backlit glass | Glow oils |
| 6 | Routine table | `routine-table` | Long table with each set laid out as a routine | The four sets, each added in one tap |
| 7 | Treatment suite | `treatments` | Calm room, treatment bed, soft light | Treatments, booked through WhatsApp |
| 8 | Consultation lounge | `lounge` | Emerald seats, certificates, plants, a screen | Brand story, certificates, videos |
| 9 | Counter | `counter` | Reception counter, the banner and the logo on marble | Delivery, WhatsApp, contact, shop link |

The key is the value of `?hall=` and the name used in Blender (`hall__<key>`).

## Levels

The showroom has three levels. "Back" always plays the movement in reverse, so the visitor never loses their place.

1. **Showroom.** The page opens on the closed building with the Kenta logo on a glass skylight. The roof lifts away and shows the whole showroom from above as a warm-lit cut-away model. Hovering a hall lights it and shows a frosted-glass card: hall name, product count and starting price from the database, and an "Enter" button. On touch, the first tap shows the card and the button enters.
2. **Hall.** The camera flies down to eye level inside the hall. The view drifts slowly so it feels alive. Every showcased product can be tapped. A row of hall buttons along the bottom moves between halls without going back up. A small floor plan in a corner shows where the visitor is and jumps to any hall. Each hall ends with a "See all <category> (<count>)" card that opens the shop filtered to that category.
3. **Product.** The product lifts off the shelf into the product focus below. Arrows move to the next product in the same hall. Adding to cart sends a small copy of the product into the bag icon.

The address follows the level: `?hall=<key>` for a hall and `?product=<slug>` for a product, both without a page load. Opening such a link starts at that level.

## Tour

- **Scroll** takes a guided tour: from the showroom view into each hall in the order above, with a short hold in each and the hall's name and story in large display type.
- **Clicking** leaves the tour to explore freely. Scrolling again rejoins the tour at the hall the visitor is in.
- **After the counter**, the showroom shrinks into the top of the page and an editorial page follows: brand story, a row of figures, the four sets as large cards, treatments, Buea delivery and WhatsApp. Figures come only from the client (open question 14 in [CONTENT.md](CONTENT.md#open-questions)); leave the row out until they arrive.
- Text is real HTML over the images. "Skip to shop" is always available.
- There is no sound. It costs download size the budget does not have.

## Curated showroom, full shop

The showroom is a flagship store, not the catalogue. It shows a curated selection of products with packaging photos, about 15 to 25 at launch from the photos we have. The shop shows every product, including everything the admin adds later.

- Names, prices, sizes and stock in the showroom are read live from the database. A price change in the dashboard appears in the showroom at once.
- A showcased product that is out of stock shows "Back soon" and points to similar products in the same hall.
- A showcased product that is hidden or archived loses its tap area. It stays in the render until the next showroom refresh.
- Putting a new product on a shelf is a developer job: build its model, add it to the hall layout, and re-render. The admin cannot do it from the dashboard.
- Shelves look full because each showcased product is repeated as stock.

### Showcase list

Chosen in 2.1 from every photo in `brand/photos`. These 15 models are all the products with a packaging photo clear enough to rebuild. More can join when the client sends photos.

| Hall | Product | Model |
|---|---|---|
| Entrance podium | Whitening Black Soap, Radiant Glow Oil, Stretch Mark Repair Cream | Best sellers guessed from how often they appear in the client's photos (open question 16) |
| Face care | Gentle Face Cleanser, Hydrating & Exfoliating Face Toner, Rose Glow Serum, Whitening Face Cream, Acne & Pimples Face Cream | `gentle-face-cleanser`, `hydrating-exfoliating-face-toner`, `rose-glow-serum`, `whitening-face-cream`, `acne-pimples-face-cream` |
| Body care | Brightening and Moisturizing Body Lotion, Mango Body Butter, Stretch Mark Repair Cream | `brightening-moisturizing-body-lotion`, `mango-body-butter`, `stretch-mark-repair-cream` |
| Soap and scrub bar | Whitening Black Soap in both sizes, Rejuvenating and Repair Black Soap, Coffee Scrub, Acne & Pimples Face Soap | `whitening-black-soap`, `whitening-black-soap--large`, `rejuvenating-and-repair-black-soap`, `coffee-scrub`, `acne-pimples-face-soap` |
| Glow oil room | Radiant Glow Oil in both sizes | `radiant-glow-oil`, `radiant-glow-oil--large` |
| Routine table | The four sets | Glass cards with each set's price and contents, beside the products that have models. Every set includes a product with no packaging photo, so no set can be shown complete |

- A model is named after its product's `showroom_key`. A second size of the same product adds `--large`, and opening it selects that size.
- The toner, the large black soap and the face soap have no price yet. They are rendered, but their tap areas stay off until they can be bought.

## Treatments

The treatment suite shows each treatment on a glass card with its name, duration, price, what it does, and "Request a booking". That button opens WhatsApp with the treatment named in the message. Staff confirm on WhatsApp. There is no booking table, calendar or deposit. The services page in the shop lists the same treatments.

The treatment list comes later from the client (open question 13 in [CONTENT.md](CONTENT.md#open-questions)). Until then the suite shows "Treatments coming soon" with a WhatsApp link. Never invent a treatment, price or duration.

## Product focus

States: `exploring → focusing → focused → returning → exploring`

1. Hovering or focusing a product highlights it and shows its name.
2. Clicking locks scrolling. The product travels from the shelf to the front, and the room blurs and dims.
3. The detail panel shows name, size, price, benefits, ingredients, usage, precautions, quantity and add to cart. Dragging rotates the product.
4. Close, Escape, a click outside and browser Back all return it. The scroll position must be exactly what it was.
5. The address gains `?product=<slug>` without a page load. Opening such a link starts focused. The canonical page is `/[locale]/shop/<slug>`.

Interrupting an animation must never leave a product floating or the page locked.

Over a rendered hall, the live product appears exactly over its rendered copy, because the Three.js camera copies the Blender camera that made the render. As it lifts, the hall image blurs and dims, which hides the copy left on the shelf. Only the focused product is live 3D.

## How it is built

Halls are rendered, not drawn live. Live 3D of a room this size would look worse than a render and run badly on the phones our customers use. The render's quality does not depend on the device, and an ordinary Android phone shows it as well as a desktop.

| Part | Made as |
|---|---|
| Showroom view, roof closed and open | Still renders, with an image mask per hall for the hover glow |
| Roof lifting | Short rendered clip |
| Each hall | Still render at eye level, shown with a slow drift |
| Flying into a hall, and between neighbouring halls | Short rendered clips. Back plays a reverse clip, not the forward one backwards |
| Tap areas | Exported from Blender: each product's outline on screen, per camera and shape |
| Product focus | Live Three.js over the render, using the product models |
| Lighting on the live product | An environment map rendered from the hall, so it matches the room |

- Every image and clip exists in landscape for computers and portrait for phones, from cameras framed for each shape.
- Clips play forward or in reverse and are not scrubbed frame by frame, so they stay small. Scrolling starts a clip and holds at its end.
- Only the next likely clip is loaded ahead. Clips for halls the visitor never reaches are never downloaded.
- Stills use Cycles. Clips use EEVEE, which is much faster on this Mac's CPU. Render one clip first to measure the time before committing to the full set.
- Clips are H.264 MP4 with the index at the start, muted and played inline, so they autoplay on iPhone, Android and in-app browsers. Each has a poster, its first frame.
- If a clip cannot play, for example in iPhone Low Power Mode, or does not start within 300 ms, the view cuts to the next still with a short fade. The visitor never waits on a clip.
- Clips are encoded with the installed `ffmpeg-static`.
- The halls reuse the real marble, shelf construction and products from the shelf section below.

| Output | Place |
|---|---|
| Stills, masks and posters (AVIF and WebP) | `public/showroom/<view>/<landscape or portrait>.<ext>` |
| Clips | `public/showroom/clips/<from>--<to>.<landscape or portrait>.mp4` |
| Environment maps | `public/showroom/env/<hall>.hdr`, compressed |
| Tap areas and cameras | `src/features/showroom/generated/*.json`, written by the render script and never edited by hand |
| Halls: order, keys, categories, copy keys | `src/features/showroom/halls.ts` |

## Container families

Products share geometry and change label, colour and contents. File names are under `brand/photos/`.

| Key | Form | Function in `containers.py` | Products and reference |
|---|---|---|---|
| `tub-white` | White plastic tub | `tub_white` | Rejuvenating and Repair Black Soap, `kareme-shoot/HA102243.jpg` |
| `jar-metal-lid` | Clear jar with gold lid, short and tall | `jar_metal_lid` | Whitening Black Soap, `HA102248.jpg`; Stretch Mark Repair Cream, `HA102246.jpg`; Coffee Scrub, `mobile/kt8.jpg` |
| `jar-tall-clear` | Tall clear tube, flat clear lid | `jar_tall_clear` | Whitening Black Soap, large, `HA102280.jpg` |
| `jar-low-black` | Low white jar, matte black lid | `jar_low` | Whitening Face Cream, `larry-shoot/_00A6109 copy.jpg.jpg` |
| `jar-square-pink` | Rounded-square jar, pink lid | `jar_square` | Acne & Pimples Face Cream, `mobile/kt3.jpg` |
| `jar-gold-ring` | Clear jar, white lid with gold band | `jar_ring_lid` | Mango Body Butter, `mobile/kt9.jpg` |
| `bottle-mist` | Slim bottle, gold collar, clear cap | `bottle_mist` | Radiant Glow Oil, `HA102250.jpg`; Hydrating & Exfoliating Face Toner, `HA102247.jpg` |
| `bottle-square-pump` | Tall clear square bottle, gold pump | `bottle_square` and `pump_gold` | Radiant Glow Oil, big size, `HA102255.jpg` and `larry-shoot/_00A6141 copy.jpg.jpg` |
| `bottle-cleanser` | Short dark green square bottle and pump | `bottle_square` and `pump_cleanser` | Gentle Face Cleanser, `HA102249.jpg` and `larry-shoot/_00A6075 copy.jpg.jpg` |
| `bottle-round` | Tall white bottle, chrome collar, clear cap | `bottle_round` | Brightening and Moisturizing Body Lotion, `HA102251.jpg` |
| `bottle-dropper` | Clear glass bottle, gold dropper | `bottle_dropper` | Rose Glow Serum, `mobile/kt5.jpg` |
| `soap-wrapped` | Soap bar in a paper sleeve | `soap_bar` | Acne & Pimples Face Soap, `HA102293.jpg` |

Square shapes use `loft`, which spins a rounded rectangle instead of a circle, and `rect_label`, which wraps a label around it. A ring whose corner equals both half sizes is a circle, so a square body can rise into a round neck.

Where a product comes in more than one packaging, the model follows the clearest photo, listed above. Other packagings seen in the photos are listed in open question 15 in [CONTENT.md](CONTENT.md#open-questions).

A product with no packaging photo appears in the shop but not in the showroom. Never invent its packaging.

## Pipeline

Blender is at `/Applications/Blender.app/Contents/MacOS/Blender` (4.5 LTS). It renders on the CPU on this machine, so test small and bake long jobs in the background.

1. Python in `blender/scripts/` builds geometry, materials and scene. Run it with `--background --python`.
2. Label artwork goes in `blender/textures/`, redrawn from photos or taken from client print files.
3. Product models: export GLB in metres, Y up, transforms applied. Name nodes `product__<slug>`, `hall__<key>` and `room__<part>`.
4. Compress models with `gltf-transform`: Meshopt geometry and WebP textures.
5. Showroom: one script builds every hall from a shared layout, sets up the cameras for both shapes, renders stills and clips, and exports the tap areas and camera data as JSON for the website.
6. Only compressed output goes to `public/`. Raw renders stay in `blender/renders`, which is not served.

### Product models

`npm run models` rebuilds every product, and `npm run models -- <slug>` rebuilds one. It draws the labels, builds in Blender, compresses, and prints sizes and triangle counts.

| File | Holds |
|---|---|
| `scripts/build-labels.mts` | Label artwork in real millimetres, saved to `blender/textures/labels` |
| `blender/scripts/kenta/containers.py` | One function per container family |
| `blender/scripts/kenta/materials.py` | Shared materials and generated textures |
| `blender/scripts/kenta/products.py` | What each product is made of |
| `blender/scripts/render_product.py` | Renders a product from its photo's angle into `blender/renders` |

- Each `public/models/products/<slug>.glb` holds two nodes: `product__<slug>` in full detail, and `product__<slug>__shelf` for the shelves. Both face the camera and stand on the origin. Show one and hide the other.
- The files need `MeshoptDecoder`. Use neutral tone mapping, which the test renders also use, so label greens stay true.
- Contents touch the inside of the container. A gap acts as a mirror and turns them grey.
- Contents are solid, not transparent, because Three.js does not draw one transmissive object behind another.
- Label titles use Nunito Sans and small text uses Urbanist. Both are the closest open fonts to the print, not confirmed originals.
- Side and back text, such as ingredients, is left out until the client sends the label files. No photo shows it completely.
- Light liquids (the big glow oil, the toner) glow faintly in their own colour. Solid, they look dull behind clear plastic.
- Label headings keep the font's own letter spacing, centred on the measured position. Stretching them to a measured width spread the letters.
- The soap bar's "Product info" and "Caution" text is copied from `HA102293`. Its phone and social row is too blurred to read, so it is left blank.
- The lotion's small text is read across `HA102251` and `kt8`. The cleanser's ends in "moisture", whose last letters run round the corner in every photo.
- Sizes are estimated from photos and typical packaging. Measure the real containers if exact scale matters.

| Product | File | Full detail | Shelf |
|---|---|---|---|
| Whitening Black Soap | 339 KB | 42,640 triangles | 5,056 |
| Radiant Glow Oil | 214 KB | 30,956 triangles | 4,604 |
| Rejuvenating and Repair Black Soap | 138 KB | 23,664 triangles | 2,400 |
| Stretch Mark Repair Cream | 209 KB | 42,640 triangles | 3,784 |
| Coffee Scrub | 346 KB | 42,640 triangles | 3,784 |
| Gentle Face Cleanser | 120 KB | 11,864 triangles | 1,712 |
| Radiant Glow Oil, big size | 111 KB | 11,864 triangles | 2,272 |
| Hydrating & Exfoliating Face Toner | 188 KB | 30,956 triangles | 3,292 |
| Brightening and Moisturizing Body Lotion | 146 KB | 19,296 triangles | 2,116 |
| Whitening Face Cream | 79 KB | 11,392 triangles | 1,144 |
| Acne & Pimples Face Cream | 58 KB | 3,800 triangles | 936 |
| Mango Body Butter | 147 KB | 26,752 triangles | 2,728 |
| Rose Glow Serum | 150 KB | 22,400 triangles | 2,456 |
| Whitening Black Soap, large | 241 KB | 17,664 triangles | 1,744 |
| Acne & Pimples Face Soap | 100 KB | 1,538 triangles | 386 |

All 15 come to 2.8 MB. Only the focused product's full model is needed at once.

`blender/renders/comparison-2.1.jpg` shows every model beside its reference photo. `render_product.py` renders a product from its matched camera, or front on when none is set yet.

### Shelf section

Built in 1.5 as a live 3D scene, before the move to rendered halls. Its marble, shelf geometry, stock layout and product focus carry into the showroom. The live shelf scene itself is replaced by rendered halls in 3.1.

`npm run models -- shelf` rebuilds it. It takes about eight minutes, mostly baking.

- The marble is the clinic's own vinyl. `scripts/build-marble.mts` lifts it from the drawer front in `larry-shoot/_00A6320`, paints out the handle, removes the room's light, and finds the gold foil. Each compartment shows its own flip of the print, so repeats are hard to see and the joins fall at the shelf boards.
- `blender/scripts/build_shelf.py` builds the unit, wall and floor at the sizes in `src/features/showroom/layout.json`, which the website also reads. It bakes their light into one emissive texture per surface. Reflections, the gold trim and everything that moves stay live.
- The stock layout is `src/features/showroom/stock.ts`. Each product's light version is drawn once per part with instancing.
- Contact shadows under the stock are drawn once, when the scene loads.
- `npx tsx scripts/capture-showroom.mts` saves the stills in `public/images/showroom` from the 3D view itself, so the first paint matches the scene. Run it against the running site after any change to the shelf, stock or cameras.

### Showroom build

Built in 2.2. `blender/renders/showroom-plan.jpg` is the labelled top view.

```
    y=13 +-----------+---------+-----------+
         | 4 soap    | 5 glow  | 7         |
         | bar       |  oil    | treatment |
     y=5 +-----------+---------+  suite    |  y=4
         | 3 body    | 6       +-----------+
         | care      | routine | 8 lounge  |
    y=-3 +-----------+ table   |           |
         | 2 face    |---------+-----------+  y=-5
         | care      | 1       | 9 counter |
         | gallery   | entrance|           |
   y=-13 +-----------+--glass--+-----------+
        x=-15      x=-4       x=4        x=15      (metres, street at the bottom)
```

- The building is 30 by 26 metres with 3.4 m walls. The halls form a loop: in through the glass front, up the left side, across the back, down the right side, and out past the counter beside the door. Each hall shares a doorway with the next one in the tour, so every hall-to-hall clip is a short walk. The entrance opens onto the routine table through a wide arch.
- Doorways run the full wall height, so the plan reads cleanly from above.
- The ceiling and its light panels are solid from below and invisible from above (a backfacing switch in their materials). The cut-away view looks straight into the halls, eye-level views have a ceiling, and the fly-in clips need no switch. The ceiling also keeps sunlight out, so a hall looks the same from above and inside.
- The closed roof is a white membrane with a gold edge band and a 12 by 6 m skylight over the middle, with the logo printed on the glass. Its parts hang from one object, `roof`, which the roof-lift clip in 2.3 moves.
- The marble is the 1.5 print. The shelf parts keep it at real size. Anything larger than 0.8 m uses it 2.6 times larger, and wall-sized surfaces are laid as separate slabs about a metre wide, each with its own piece of the print and a hairline joint, like book-matched marble. At real size on a wall the print mirrors into visible kaleidoscope patterns.
- The body care and soap bar shelving is the 1.5 shelf at 3.2 m. The lounge and the counter use the clinic's own 2 m shelf, beside the banner as in `_00A6320`.
- Products are placed as instances of one built copy each, so the halls hold thousands of containers cheaply. In each hall one full-detail copy per product carries a `showcase` property with its slug and hall. 2.3 finds the tap areas by that property.
- The banner, the logo behind the counter, the skylight and the lounge screen use the real logo paths, drawn by `scripts/build-showroom-art.mts`. The certificates in the photos cannot be read, so the frames hold generic certificates with grey lines in place of text.
- The soap bar shows the paste and the scrub in open bowls beside the closed containers. No container is shown open, because no photo shows one open.
- The routine table lays out only products that have models: Whitening Black Soap, Whitening Face Cream and Coffee Scrub for Half-Cast, and Radiant Glow Oil for Caramel. Each set has a blank glass card for the website to write on in 3.2. The Acne Face and Moisturizing Glow places hold a towel and a sprig until their products have packaging photos.
- Cameras for both shapes are in `blender/scripts/kenta/showroom.py`. Portrait cameras stand closer with a longer lens, because a tall frame otherwise fills with floor and ceiling.

| File | Holds |
|---|---|
| `blender/scripts/kenta/showroom.py` | Plan: halls, walls and doorways, skylight, cameras |
| `blender/scripts/kenta/building.py` | Floor, walls, shopfront, ceiling, roof, ground, sky and lights |
| `blender/scripts/kenta/halls.py` | The contents of each hall |
| `blender/scripts/kenta/props.py` | Seats, plants, banner, frames, lamps, stools and their materials |
| `blender/scripts/kenta/fixtures.py` | The marble slab and shelf unit, shared with the 1.5 shelf |
| `blender/scripts/kenta/stock.py` | Product instances, rows and showcase copies |
| `blender/scripts/build_showroom.py` | Builds the scene and renders the plan, previews and clips |

| Command | Does |
|---|---|
| `npm run showroom -- plan` | `blender/renders/showroom-plan.jpg` |
| `npm run showroom -- previews [view ...]` | Cycles stills of each view in both shapes, and two contact sheets |
| `npm run showroom -- clip <hall>` | The fly-in from the showroom view, in EEVEE, encoded to MP4 at two sizes |
| `npm run showroom -- save` | `blender/renders/showroom.blend`, to open by hand |

Options pass through to Blender: `--samples`, `--scale` (percent) and `--frames`. Building the scene takes about 20 seconds. Everything goes to `blender/renders`, which is not served. Prompt 2.3 writes the final files to `public/`.

### Test clip, measured on 7 December 2026

The entrance fly-in: 36 frames at 30 fps (1.2 s), EEVEE at 64 samples with ray tracing, full size, on the 2019 MacBook Pro (i9-9980HK). Long renders run under `caffeinate -i`, because a sleeping Mac stalls them.

| Measure | Landscape 1920 x 1080 | Portrait 1080 x 1920 | Budget |
|---|---|---|---|
| Time per frame | 9.2 s | 8.4 s | |
| Whole clip | 5.5 min | 5.0 min | |
| MP4 at full size | 620 KB | 453 KB | |
| MP4 at 720 | 297 KB | 253 KB | |
| Poster (WebP) | 36 KB | 29 KB | |
| Hall on mobile (clip plus still) | | about 0.6 MB | 2.5 MB |

- The first attempt took 52 s a frame and overflowed the shadow pool. In EEVEE the area fills now cast no shadows (the sun and spots still do), the pool is 1 GB, and rays run at half resolution, denoised. Frames look the same.
- The entrance is a hard case for size: the whole frame moves and the marble is detailed. Other clips should be the same or smaller.
- **Full set:** 9 fly-ins, 8 walks between neighbouring halls, and the roof lift: 18 clips, 1,296 frames in both shapes. At about 9 s a frame that is about 3.5 hours with scene builds. Reverse clips reuse the same frames, so they cost only encoding. The Cycles stills at full size come to about 2 hours more. Both fit overnight.
- **Total on mobile** if every hall is visited: about 18 portrait clips at roughly 0.45 MB plus stills, about 10 MB against 25 MB. Every budget is met, so no plan change is needed.

Preview stills (Cycles, half size, 48 samples, denoised) take 8 to 59 s each. The labelled top view is `blender/renders/showroom-plan.jpg`, and the contact sheets are `blender/renders/showroom-previews.landscape.jpg` and `.portrait.jpg`.

### Measured on 5 December 2026

On a 2019 MacBook Pro with its GPU, in Chrome, at 1440 x 900 and on a Pixel 7 profile. No real phone has been tested yet.

| Measure | Result | Budget |
|---|---|---|
| First paint of the still | 0.1 to 0.2 s | 2.5 s on 4G |
| Download, 3D view | 2.3 MB | 6 MB first, 15 MB total |
| Download, still view | 0.5 MB, with no 3D code | |
| Draw calls | 22 exploring, 49 focused | 120 |
| Triangles in view | 204k exploring, 246k focused | 350k |
| Frame rate | 60 | 60 desktop, 30 Android |

The glass on the focused product makes the GPU draw the scene a second time, so it processes about 450k triangles a frame while focused.

### Product focus, as built

- `src/features/showroom/store.ts` holds the focus state. Closing midway only flips the target, so the product turns round from wherever it is.
- Reopening the same product on its way back turns it round. Another product waits until the first is back.
- The panel is a native modal dialog. Its empty part catches drags to turn the product, and a plain click there closes it. A click within 300 ms of opening is ignored, because it is the end of a double click.
- `?product=<slug>` is pushed on open. Close, Escape and a click outside go back in history, so Back never reopens it.
- The still view shows a rendered photo of the product in the panel. Stills come from `npm run models`.
- Not built yet: depth blur on the high tier, Lenis smooth scrolling, the hall buttons and "Skip to shop" (Prompt 3.1).

The focused product is live, with physically based materials and an environment map. Use transmission only on the focused product.

## Budgets

| Measure | Budget |
|---|---|
| Largest Contentful Paint, mid-range Android on 4G | 2.5s, met by the showroom still |
| First showroom download, mobile | 3 MB: showroom stills, masks and the roof clip |
| Each hall, mobile | 2.5 MB: its fly-in clip and still |
| Product focus, mobile | 1 MB: the model and environment map, after the first tap |
| Total if every hall is visited, mobile | 25 MB, loaded only as the visitor goes |
| Clip length | 0.8 to 1.5 seconds |
| Live product focus | 60 fps desktop, 30 or better on mid-range Android, 350,000 triangles |
| Device pixel ratio cap | 2 desktop, 1.5 mobile |

## Quality tiers

| Tier | For | Differences |
|---|---|---|
| Full | Most devices | Clips, drift, live product focus, depth blur on capable desktops (not built yet) |
| Still | No WebGL 2, data saver, reduced motion, or sustained low frame rate during focus | The same stills and tap areas. Cuts or short fades instead of clips and drift. The panel shows a rendered photo instead of the live product |

Reduced motion, data saver or no WebGL 2 start on the still tier. A clip that cannot play falls back to a cut on any tier. The live product lowers its resolution below 26 fps (45 on fast screens), and switches to the still panel only if it is still too slow at the lowest resolution. Both tiers reach every hall, open the same detail panel and can buy every product.

## Accessibility

- A real HTML list of products mirrors each hall for keyboard and screen reader users.
- The hall cards, hall buttons and floor plan are real buttons and links, in tour order.
- The panel is a proper dialog. It traps focus and returns it on close.
- Images and clips are decorative and hidden from assistive technology. Each hall has a heading and a short description.

## Approval gates

1. **Day 1:** one shelf section, three products, full focus interaction. The client approves realism before the showroom is built.
2. **Day 2:** the showroom view and every hall as still renders in both shapes, plus one fly-in clip. The client approves before the final renders.
