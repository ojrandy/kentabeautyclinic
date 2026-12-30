# 3D showroom

The Kenta flagship showroom: a large, professional product showroom that visitors fly into, hall by hall, down to a single product in their hands. It was the home page until H.7 (30 December 2026); it now lives at `/showroom` (`/en/showroom`, `/fr/showroom`), in the main navigation, and the home page described in [HOME.md](HOME.md) leads into it. Old links to `/en?hall=…` or `/en?product=…` (and French) redirect permanently, with their query, to the same place under `/showroom` (`redirects` in `next.config.ts`). Its title and description are under `showroom.meta`; its share card is the default showroom image. The shop's and the About page's showroom links use `SHOWROOM_PATH` in `config/site.ts`. Everything below is unchanged by the move except the address.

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
2. **Hall.** The camera flies down to eye level inside the hall. The view drifts slowly so it feels alive. Every showcased product can be tapped. A row of hall buttons along the bottom moves between halls without going back up. A small floor plan in a corner shows where the visitor is and jumps to any hall. Each hall ends with a "See all <category> (<count>)" card that opens the shop filtered to that category. Beside it, "Hold the shelf in 3D" opens the hall's 3D display shelf (below).
3. **Product.** The product lifts off the shelf into the product focus below. Arrows move to the next product in the same hall. Adding to cart sends a small copy of the product into the bag icon.

**The 3D display shelf.** Chosen by the user on 9 December 2026, because the products in a hall render were too small to read and could not be turned. From any hall with showcased products, "Hold the shelf in 3D" opens a full-screen live 3D view of the clinic's marble display unit holding that hall's products at real size. The products stand in one row at eye level, framed so each fills about 45% of the view's height. The visitor drags or swipes sideways to slide along the shelf, which stays at the same height and never turns or tilts (user's direction, 9 December); pinch or scroll comes closer, and buttons move one product left or right, zoom and return to the start. Under each product a label card on the board edge shows its name, size, price and the first sentence of its description. Tapping a product or its card lifts it towards the visitor, dims the shelf and opens the same panel as the hall, where dragging turns the product and the arrows move along the shelf. Escape closes the panel, then the shelf, and the hall and scroll are where they were. The shelf has no address of its own.

**The showroom walk.** Chosen by the user on 10 December 2026 and built on 11 December, so visitors can look at every shelf and table before they pick a product. "Walk the showroom in 3D", in the showroom's top bar, opens the whole showroom in live 3D: from above with the roof off, the visitor drags to turn it, scrolls to zoom and right-drags to move it, then clicks a hall (or its label, or a hall button) to fly down into it. At eye level they drag to look around, click the floor or a shelf to walk there, and scroll, use the arrow keys or the buttons to move. Every copy on every shelf, table and counter can be hovered for its name and price and clicked to pick it up into the same panel as the hall. It opens in the hall the visitor is in, or from above. The rendered halls and the scroll tour stay as they are: the walk is opened on purpose, and it is never what a phone loads by default. See "Showroom walk, as built".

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

The treatment suite shows each published service from the database (see "Services data" in [HOME.md](HOME.md)) on a glass card with its name, and its duration, price and description where the client has given them, and "Book on WhatsApp". That button opens WhatsApp with the treatment named in the message. Staff confirm on WhatsApp. There is no booking table, calendar or deposit. The services page in the shop lists the same treatments.

Service details come from the client (open questions 13, 26 and 27 in [CONTENT.md](CONTENT.md#open-questions)). A service without a price shows "Ask on WhatsApp". Never invent a service, price or duration.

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

Halls are rendered, not drawn live. Two live rooms are opened on purpose: the 3D display shelf, which holds one unit and its few products, and the showroom walk, which holds the whole showroom with its light baked in (see "Showroom walk, as built"). Live 3D of a room this size would look worse than a render and run badly on the phones our customers use. The render's quality does not depend on the device, and an ordinary Android phone shows it as well as a desktop.

| Part | Made as |
|---|---|
| Showroom view, roof closed and open | Still renders, with an image mask per hall for the hover glow |
| Roof lifting | Short rendered clip |
| Each hall | Still render at eye level, shown with a slow drift |
| Flying into a hall, and between neighbouring halls | Short rendered clips. Back plays a reverse clip, not the forward one backwards |
| Tap areas | Exported from Blender: each product's outline on screen, per camera and shape |
| Product focus | Live Three.js over the render, using the product models |
| Lighting on the live product | An environment map rendered from the hall, so it matches the room |
| 3D display shelf | Live Three.js: the Blender shelf unit (`shelf.glb`, wall left out), the hall's product models and its environment map |
| Showroom walk | Live Three.js: the whole room with baked light (`walk/room.glb`), every stock copy as instances of its product's shelf model (`walk/stock.glb`, `walk/stock.json`), and the nine environment maps |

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
| Stills (AVIF and WebP) | `public/showroom/<view>/<landscape or portrait>.<ext>` |
| Hover masks (WebP, white with the hall in the alpha) | `public/showroom/masks/<hall>.<landscape or portrait>.webp` |
| Posters | None of their own: a clip's first frame is the still it starts on, so that still is its poster |
| Clips | `public/showroom/clips/<from>--<to>.<landscape or portrait>.mp4` |
| Environment maps | `public/showroom/env/<hall>.hdr`, run-length compressed Radiance HDR |
| Cameras, tap areas, file sizes | `src/features/showroom/generated/cameras.json`, `taps.json` and `media.json`, written by the render script and never edited by hand. Read them through `src/features/showroom/renders.ts` |
| Halls: order, keys, moves, floor plan, "See all" links | `src/features/showroom/halls.ts`. Hall names, stories and "See all" labels are under `halls` in the messages files |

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

Built in 1.5 as a live 3D scene, before the move to rendered halls. Its marble, shelf geometry and product focus carry into the showroom. 3.1 removed the live shelf scene from the website, with its stock layout, camera rig, captured stills and `scripts/capture-showroom.mts`. The Blender side below still builds the shelf, which the showroom halls reuse; `public/models/showroom/shelf.glb` is no longer loaded by the site.

`npm run models -- shelf` rebuilds it. It takes about eight minutes, mostly baking.

- The marble is the clinic's own vinyl. `scripts/build-marble.mts` lifts it from the drawer front in `larry-shoot/_00A6320`, paints out the handle, removes the room's light, and finds the gold foil. Each compartment shows its own flip of the print, so repeats are hard to see and the joins fall at the shelf boards.
- `blender/scripts/build_shelf.py` builds the unit, wall and floor at the sizes in `src/features/showroom/layout.json`, which the website also reads. It bakes their light into one emissive texture per surface. Reflections, the gold trim and everything that moves stay live.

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
- In 2.3 the doorway from the treatment suite to the lounge moved to the east end: it stood behind the sofa, with certificates hanging in the opening. The glow oil room's dark lining now leaves the doorway from the soap bar open, the body care seats moved clear of the soap bar doorway, and the counter's products stand at the end both camera shapes see.
- Each hall gathers its showcased products into one featured display, so a camera can frame them all close up in both shapes. Face care shows them in two neighbouring niche columns in the middle of the wall. Body care has a featured bay in its middle shelf unit, one product to a compartment at eye level. The soap bar has a stepped display in the middle of the bar: three trays in front, two raised behind, with the bowls beside it and stock at both ends. The glow oil room shows both sizes side by side on its plinth. The rest of each hall is stock.
- Cameras for both shapes are in `blender/scripts/kenta/showroom.py`. Each hall camera frames its featured display from about 1.4 to 4 m. `npm run showroom -- fit [hall ...]` computes them: for each hall `FRAMING` in `build_showroom.py` gives the direction, the lens for each shape and the smallest area to keep in view, and the camera backs off until all its showcased products fit inside a margin. It prints the cameras and warns if one would stand outside its hall. Copy them into `CAMERAS` after a look at the previews.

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
| `npm run showroom -- save` | `blender/renders/showroom.blend`, to open by hand |

Options pass through to Blender: `--samples`, `--scale` (percent), `--frames` and `--exposure`. Building the scene takes about 20 seconds. Previews go to `blender/renders`, which is not served. The final renders are below.

### Final renders

Built in 2.3. `npm run showroom -- all` rebuilds everything the website shows from Blender; `npm run showroom -- hall <key>` rebuilds one hall's still, environment map, fly-in and walks. The showroom stills and the other fly-ins see every hall from above, so a change visible from above needs `all`. Add `--resume` to pick up a stopped run: frames and stills already on disk are kept, so delete them first when the scene has changed. `encode` re-encodes and re-measures what is rendered, `encode stills` publishes only the stills, masks and maps (for a look while clips still render), and `measure` only measures.

| Step | Made by | Raw output in `blender/renders/final` |
|---|---|---|
| Stills | Cycles, full size, 96 samples, adaptive, denoised | `stills/<view>.<shape>.png` |
| Clips | EEVEE, full size, 64 samples | `clips/<name>.<shape>/####.png` |
| Hover masks | Workbench: a box per hall from floor to wall top, white on black | `masks/<hall>.<shape>.png` |
| Environment maps | Cycles equirectangular, 512 x 256, 0.6 m in front of the landscape camera, level, facing into the hall | `env/<hall>.hdr` |
| Cameras and tap areas | Projected from the scene, no rendering | written to `src/features/showroom/generated` |

For review, `/en/showroom-review` in development shows every still with its tap areas and their sizes, the hover masks over the open showroom, every clip both ways, the environment maps and the budgets (`?shape=portrait` for the phone files). Contact sheets: `blender/renders/showroom-stills.*.jpg` and `showroom-clips.*.jpg` (three frames of every clip).

**Lighting.** Each hall keeps its warm ceiling area light, now smaller (55% of the hall) for gentler contact shadows. Daylight comes in as cool soft panels behind the shopfront and under the skylight over the routine table, because the ceiling keeps the sun out. Every marble shelf has a warm LED strip under the front of each board. The glow oil room stays dark, lit by its amber wall. Exposure is -0.6 with AgX Medium High Contrast; `cameras.json` records it for the live product.

**Clips.** 18 are rendered: the roof lift (42 frames), a fly-in to each hall (36) and a walk between each pair of halls next in the tour (45), all at 30 fps. Each is encoded forward and in reverse, so there are 36 files per shape. The camera holds still for the first and last two frames, and the first and last four are corrected towards the Cycles still the clip starts or ends on (see Seams below). H.264 high profile, CRF 24, `+faststart`, no audio, at full size.

- The roof rises 2.5 m, then glides back and away out of the frame while the camera holds.
- A walk follows straight lines to and from the middle of the shared doorway, with the corner rounded. It turns steadily from one hall's heading to the next by the shorter way instead of facing its path, because several hall cameras face back towards the door they are entered from. From the glow oil room to the routine table it simply backs out. Walks cover 8 to 18 m in 1.5 s, so they read as a quick sweep, and some pass close to a door frame.
- `DOORS` in `kenta/showroom.py` lists the doorway of each walk.

**Tap areas** (`taps.json`). For each hall and shape: every showcased product's outline (the convex hull of its projected full-detail mesh, clipped to the image), its box and area as fractions of the image from the top left, the share not hidden by something in front (rays from the camera, passing through glass), and the matrix that places its GLB node over the render in Three.js axes. The matrix converts the model's own axes as well as the world's (`TO_THREE @ M @ TO_THREE⁻¹`), because the GLB files are Y up too; 3.1 fixed this and re-ran `npm run showroom -- data`, which changed only the matrices. `renders.test.ts` checks every product stands upright. `halls` holds each hall's area over the showroom view: its rectangle at wall-top height, so the halls tile the view without overlapping.

- Every showcased product is in frame in both shapes, and `renders.test.ts` checks it. Products stand 26 to 127 px tall at 1440 px and 11 to 47 px on a 390 px phone; the entrance is smallest on a phone, because its three podiums cannot stand closer. Even so, 3.1 should mark each product with an HTML pin of at least 44 px at the centre of its outline, which names it and makes it easy to tap.

**Cameras** (`cameras.json`). Position, quaternion, vertical field of view, aspect and clip range of every view in Three.js axes (Y up: Blender's x, y, z become x, z, -y). The Blender film is 36 mm on the longer side. `env` gives where each environment map was taken and the direction at the middle of the image.

### Final renders, measured on 7 December 2026

Second full run, with the close-up hall cameras, on the 2019 MacBook Pro (i9-9980HK, CPU only), under `caffeinate -i`: 6 hours 15 minutes in all.

| Step | Time |
|---|---|
| Cycles stills, 96 samples | 75 s for the closed roof, 3 to 8 min for the open showroom and each hall; 2 hours for all 22 |
| EEVEE clips | 7.7 to 14.7 s a frame (dense shelving is slowest); about 4 hours for all 18 in both shapes (1,458 frames) |
| Environment maps | 20 to 55 s each |
| Masks and data | under 2 minutes |
| Encoding and compressing | 6 minutes |

The first hall stills used 256 samples and took 17 minutes each with no visible gain; 96 with denoising shows no noise.

| Budget (phone, portrait files) | Measured | Budget |
|---|---|---|
| First showroom download: both showroom stills, 9 masks, roof clip | 0.28 MB | 3 MB |
| Each hall: fly-in and still | 0.47 to 1.39 MB (body care is largest) | 2.5 MB |
| Product focus: largest model and largest map | 0.68 MB | 1 MB |
| Whole tour: every still, fly-in and walk | 12.1 MB (8.5 MB by the scroll tour alone) | 25 MB |
| Clip length | 1.2 s fly-ins, 1.4 s roof, 1.5 s walks | 0.8 to 1.5 s |

| File | Size |
|---|---|
| Still, AVIF quality 64 | 8 to 246 KB (WebP quality 84 about 1.3 times larger) |
| Clip, full size | 150 KB (roof) to 2 MB (the landscape walks past the body care shelves, dense close-up stock) |
| Mask, lossless WebP at half size | 6 to 13 KB |
| Environment map, 512 x 256 | 271 to 346 KB |

Everything in `public/showroom` comes to 63 MB, forward and reverse clips in both shapes; a visitor downloads only what they reach. `npm run check` fails if a file is missing, a showcased product is out of frame in either shape, or a budget is broken (`renders.test.ts`).

- **Seams.** EEVEE draws the gold tops shinier than Cycles, so a clip's own end frame differs from the still. The camera holds still for two frames at each end, and encoding adds the difference back over the first and last four frames, easing in. Measured: a clip's first and last frames differ from their stills by about 2 levels in 255, which is the video compression, and the change between frames eases to near zero at each end with no step where the correction begins.
- **Flicker.** None: with the camera still at the end of the roof lift, frames differ by at most 1 level in 255.
- **Paths.** `blender/renders/showroom-clips.*.jpg` shows three frames of every clip. No clip crosses a wall. Walks pass close to door frames at their midpoint, and the walk from the lounge to the counter brushes past the counter's marble wall before turning to it.
- **Review page.** `/en/showroom-review` checked at 1440 and 390 px and in French: tap areas sit on the products, the hall masks light on hover, clips play at full size, no console errors or failed requests.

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
- `?product=<key>` is pushed on open. Close, Escape and a click outside go back in history, so Back never reopens it. If no `popstate` follows within 500 ms (a Back can be dropped when another history change lands at the same moment), the panel closes in place.
- The pins are taken away while a product is out, so closing hands focus back to the pin that opened it, once the product is on the shelf.
- The pins and the drift come back only after the dialog's own `close` event, and the hall layer's style is touched then. Chrome can otherwise keep the modal's inertness on the animated hall layer, which leaves the pins unable to take focus.
- The still tier shows a rendered photo of the product in the panel. Stills come from `npm run models`.
- Not built yet: depth blur on capable desktops, and the small copy flying into the bag on add to cart. On wide screens the product panel covers the header's bag, so the flight needs somewhere visible to land first.

The focused product is live, with physically based materials and an environment map. Use transmission only on the focused product.

## Levels and tour, as built

Built in 3.1. The home page shows only renders, clips and HTML; Three.js loads when a product is first hovered, focused or opened by a link.

| File | Holds |
|---|---|
| `tour.ts` | Pure rules: the route from one view to another (clip or cut), the tour stops and where each sits in the scroll, and the next likely move |
| `director.ts` | The view, the target, the move in progress, and whether the visitor is touring or exploring freely |
| `geometry.ts` | The render's frame over the stage (cover, centred), pin positions, rectangles |
| `address.ts` | Reading and writing `?hall=` and `?product=`, and history entries |
| `clip-player.ts` | Videos made outside React, kept loaded ahead, with the 300 ms start limit |
| `use-tour-scroll.ts` | GSAP ScrollTrigger over the section, with Lenis on the full tier |
| `components/showroom.tsx` | The stage: stills, clips, drift, overlays and the product focus |
| `components/hall-overview.tsx`, `product-pins.tsx`, `hall-nav.tsx` | The showroom level, the hall level's pins, the hall buttons and the floor plan |
| `scene/focus-canvas.tsx`, `scene/focused-product.tsx` | The live product over the render |

**Moves.** The director runs one move at a time. The roof lift, every fly-in and the walk between neighbouring halls play their clip; any other jump between halls is a 300 ms cross-fade. A new target mid-clip waits for the clip to land and then routes on, so the picture never jumps; a visitor who scrolls far ahead gets one cut after the current clip. On the still tier every move is a fade.

**Clips.** The player keeps at most the next likely clip loaded: the roof lift on the closed building, the fly-in to the entrance on the open showroom, the walk to the next hall in a hall, and whatever hall or button the pointer rests on. A clip shows from its first painted frame. When it ends, the destination still is swapped in under its last frame, which is the same picture, and the video is hidden once the still has loaded. A clip that has not started within 300 ms, errors, or stalls past its length plus 1.5 s is abandoned for the fade. A move interrupted by turning the phone is retried as a fade in the new shape.

**Frame.** Each still and clip covers the stage like `object-fit: cover`, centred, using the landscape files when the stage is wider than tall. Tap areas, pins, masks and the hall card are drawn in that frame, so they line up at any size. The live product's camera is the render camera with a view offset for the crop.

**Showroom level.** The page opens on the closed building and the roof lifts 0.7 s after it has loaded. Hovering a hall's area lights its mask in gold and shows the glass card (name, the hall's buyable products and the lowest price, Enter). A click enters. On touch the first tap shows the card and the second tap or the button enters.

**Hall level.** The still drifts slowly (1.8% over 18 s, back and forth) on the full tier; the drift eases back before a clip or a product focus, so both start on the exact still. Every buyable showcased product has its Blender outline, which lights on hover, and a 44 px pin at its middle. Pins are pulled back onto the stage when the crop cuts a product off. A product missing from the props, because it is unpriced, hidden or archived, has neither. The hall's name, story and "See all" card sit above the hall buttons, and move to the top of the stage wherever they would cover a pin (the routine table on phones).

**Product level.** As 1.5, with the product lifting from its matrix in `taps.json`, the hall's environment map turned to face the way it was rendered, AgX tone mapping and the renders' exposure. The hall blurs and dims under it. Arrows and the arrow keys move to the next product in the hall and replace `?product=`, so one Back still leaves.

**Tour.** One ScrollTrigger over the section, starting at the top of the page. The section is one screen plus 80% of a screen per stop: the showroom, then the nine halls. Crossing into a stop sends the director there; the address follows with `replaceState`. Clicking a hall button, the floor plan, a hall card or "Back to the whole showroom" pushes a history entry (recording the scroll of the entry it leaves) and quietly moves the scroll to the middle of the new hall's stop, so the next scroll continues the tour from there. Back and Forward restore that scroll exactly.

**Address.** On load the address wins: `?hall=` starts in the hall, `?product=` starts focused over the first hall in tour order that shows it and adds that hall to the address. Without either, a page refreshed part-way through the tour starts at the stop it is scrolled to. The tour writes `?hall=` as it goes, so a refresh always restores the view.

**Overlays.** "Skip to shop" and, in a hall, "Back to the whole showroom" at the top left; the floor plan at the top right, folded into a button on phones; the hall buttons along the bottom. All are real buttons and links in tour order.

## Hall content, as built

Built in 3.2 on 9 December 2026.

- **Data.** The home page reads the catalogue from the database (`features/catalogue/queries.ts`), cached for five minutes under the `catalogue` tag; the dashboard (4.3) must call `revalidateTag("catalogue")` on save so a change shows at once. A showcased product's default size takes its `showroom_key`, a second priced size `<key>--large`. Products that are drafts, hidden or archived are not returned, so they lose their tap area; sizes without a price get none.
- **Back soon.** A showcased size that is switched off or out of tracked stock keeps its pin. Its panel says "Back soon" in place of the add button and offers the hall's other products that are in stock; the 3D shelf card says "Back soon" in place of the price.
- **See all.** Each category hall's count is the category's active products, the shop's own filter; the routine table counts active sets.
- **Content halls.** The routine table, treatment suite, lounge and counter have a lime button in the hall's words that opens a panel (`components/hall-content.tsx`): the four sets with contents, price and "Add the set to cart"; the treatments, or "Treatments coming soon" with a WhatsApp link while the list is empty (`src/config/treatments.ts`, `features/treatments`); the story and the clinic's three videos; delivery zones and fees from the database, WhatsApp, the phone and the shop.
- **Videos.** `npm run videos` compresses `brand/videos` to 540 × 960 H.264 with AAC sound (2.1 to 2.9 MB each, 7.3 MB in all) and a WebP poster (about 35 KB). They load nothing until played (`preload="none"`).
- **Product list.** Each hall's words carry a list of its products for keyboards and screen readers. It is hidden until it takes focus, then shows over the hall.
- **Space.** Where the words must go compact, their buttons keep to one row that scrolls sideways. Each form's height is remembered per hall, so the choice of place settles and does not flicker.
- **Editorial page** after the tour (`components/editorial.tsx`): the story, the four sets as large cards, treatments, Buea delivery and WhatsApp. The row of figures waits for open question 14. Not built: the showroom shrinking into the top of the page as the editorial page arrives.
- **Cart.** Adding a product or set calls `onAddToCart` with a `CartItem`, which only changes the stored cart. The panel or set card says "Added" beside the button with a "View cart" button that opens the cart drawer over the panel; Escape returns to the panel. The address, view and scroll do not change (`e2e/cart.spec.ts`).

## Budgets

| Measure | Budget |
|---|---|
| Largest Contentful Paint, mid-range Android on 4G | 2.5s, met by the showroom still |
| First showroom download, mobile | 3 MB: showroom stills, masks and the roof clip |
| Each hall, mobile | 2.5 MB: its fly-in clip and still |
| Product focus, mobile | 1 MB: the model and environment map, after the first tap |
| 3D display shelf, mobile | 3 MB on opening: the shelf, the environment map and the hall's models |
| Showroom walk | 10 MB on opening, never before: the room, the stock and the nine environment maps (9.8 MB measured). Not counted in the 25 MB tour, because the visitor asks for it |
| Lounge videos | Nothing until played; 2.1 to 2.9 MB each when played |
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

## 3D display shelf, as built

Built on 9 December 2026. Code: `src/features/showroom/shelf.ts` (layout and framing), `shelf-store.ts` (the lifted product), `scene/shelf-canvas.tsx` and `components/shelf-view.tsx`.

- **Products.** The hall's showcased products that have a price, each once, in the hall's order (the tap data's order). A product without a price has no card, as in the hall.
- **Layout.** Every product stands on the eye-level board, evenly spaced and at most 0.2 m apart, 0.1 m behind the shelf front.
- **Camera** (changed in 3.2 at the user's request). It faces the shelf straight on at product height and only slides sideways. At its starting distance it shows 0.36 m of shelf height, so a product fills about 45% of the view on any screen (it was 25 to 29%). A drag moves with the finger and coasts briefly; where the row is wider than the view, the slide comes to rest centred on the nearest product, like a carousel. A wide screen that shows the whole row does not slide. Pinch, the wheel and the buttons zoom from 55% of the starting distance out to the whole unit, at most 3 m. The arrows step one product; a sideways trackpad scroll slides. It opens on the first product with a short glide from the right; reduced motion starts in place. Resizing does not reset the view. Code: `Rig` in `scene/shelf-canvas.tsx`, numbers in `shelf.ts`.
- **Cards** are HTML buttons placed in 3D at the product's own depth, so they stay under it wherever the view slides. The keyboard reaches every card, and focusing one slides the shelf to it. They hide while a product is out, and show "Back soon" for a sold-out product. While the shelf is open the page behind keeps its scroll, so focusing a card off screen cannot move the tour.
- **Lifting** reuses the panel and the resting place of the hall's product focus. The lifted product draws in a second pass over a dark veil, so the veil does not cover it. It rests at the panel's share of the height but never wider than 55% of the screen, so a wide jar fits a phone.
- **Tiers.** The shelf needs WebGL 2 only. Reduced motion and data saver still offer it, because the visitor asks for it and drives every movement. Without WebGL 2 the button is not shown.
- **Downloads**, on opening: the shelf (1.1 MB), the hall's environment map (0.3 MB) and its product models, 1.6 to 2.5 MB a hall. Three.js and the scene load only when the button is hovered, focused or pressed.
- **Not yet:** the marble's gold veins show stair steps close up, because the baked texture is 2048 px for the whole unit. A sharper bake of the shelf would fix it.

## Showroom walk, as built

Built on 11 to 13 December 2026 (task 3.7). Code: `src/features/showroom/walk.ts` (stock, picking, hall lookup, the view from above), `walk-store.ts`, `scene/walk-canvas.tsx` and `components/walk-view.tsx`. Built by `npm run walk`; `npm run walk -- bake --resume` bakes the light first.

- **Opening.** "Walk the showroom in 3D" sits in the showroom's top bar beside "Skip to shop", as an icon on phones. It shows wherever the 3D shelf can (WebGL 2), loads Three.js and the scene only when hovered, focused or pressed, and opens in the hall the visitor is in, or from above. The page behind keeps its scroll.
- **From above.** The roof and ceiling are left out, so the halls read as a dollhouse. The view is fitted to the screen's shape (`overviewPose`). Drag turns it, the wheel or a pinch zooms to the cursor, a right drag or two fingers move it. Each hall has its name over its floor as a button; the hall under the pointer glows lime, and a click on its floor, its name or a hall button at the bottom flies down to the hall's landscape render camera, at eye height (1.6 m); a narrow screen starts 1.2 m further back, because it sees only a slice of that view.
- **At eye level.** Dragging turns the head on the spot, as if holding the room. A click on the floor walks there, shown first by a lime ring; a click on a shelf or table walks up to 1.1 m from it and faces it. The wheel, the arrow keys (left and right turn), W, A, S and D, and the four buttons move. Rays at knee and chest height stop the walk 0.35 m short of anything solid, and the walk stays inside the walls.
- **Products.** All 8,614 copies on every shelf, table and counter are live. Under the pointer a copy gets a lime outline and a label with its name, size and price, or "Back soon"; a click lifts it beside the same panel the hall and the shelf use, over a dimmed room. A copy whose product is not for sale cannot be picked. "Products in this hall", which appears when the keyboard reaches it, lists every product the hall stocks and lifts it from its first copy.
- **Room.** `build_showroom.py -- walk` builds the showroom, hides the roof, and bakes each hall's surfaces into one light atlas (2048 px; the shell, face care and body care 4096, the ceiling 1024) with Cycles at 32 samples: diffuse light, colour and glow together. Each material is exported as `<material>__<hall>`: black, with the atlas as its emissive texture at strength 2 (stored at half, so light up to twice white survives 8 bits), and only its roughness kept, so reflections from the hall's environment map stay live. Gold, chrome and aluminium keep their colour as metal. Glass is drawn live and never baked. The ceiling is single sided, so it shows from below and disappears from above. Floors and rugs carry `walk: floor`, which is what a click can walk onto. The pack step runs a 3-pixel median over each atlas, which takes out the white specks a short bake leaves on dark floors, and compresses to WebP and meshopt.
- **Stock.** Blender writes every copy's place and turn, per hall and product, to `stock.json`. `stock.glb` holds each product's shelf model twice: as it is, for copies within 3.2 m of the eye, and simplified by meshoptimizer to about 12% of its triangles for the rest. Each product in each hall is one pair of instanced meshes, so a hall out of view is not drawn. Copies are picked from their boxes, not their triangles, and only within 7 m.
- **Light on products.** Copies are lit by their own hall's environment map; the lifted product by the hall the visitor stands in.
- **Tiers.** As the shelf: WebGL 2 only, offered with reduced motion and data saver because the visitor asks for it; reduced motion makes every flight a cut. The resolution drops when the frame rate does.

| Measure, 13 December 2026 | Result |
|---|---|
| `room.glb` | 6.34 MB |
| `stock.glb` and `stock.json` | 0.50 MB and 0.25 MB |
| Environment maps (shared with the halls) | 2.7 MB |
| Bake, 32 samples, Mac otherwise idle | 13 min the shell, 16 min body care, 31 min face care at 4096, 1 to 7 min every other part: about 75 minutes in all |
| Frame rate, headless Chrome on this Mac | 60 fps in a hall at 390 px; 25 fps for the whole showroom from above at 1440 px |
| Room | 622 objects, about 90,000 triangles |
| Stock | 8,614 copies of 15 models: 386 to 3,784 triangles near, 46 to 641 far |

**Lessons.** Blender's UV tools fit islands to the shape of an image in the material, and fall back to any image node when none is active; the marble's 2.24-wide print squashed every marble island and smeared the baked light, so the images come off their nodes while unwrapping. Objects built last have no world matrix until the scene is evaluated, which once put all of the counter's stock at the middle of the floor. The compressed product models store positions as normalised integers, so they are turned into floats before being moved into one space. A bake is slow when the Mac is busy or asleep: run it alone, under `caffeinate`.

**Not yet:** a frame rate measured on a mid-range Android phone; joining the room's 622 objects into fewer draw calls if phones need it.

## Accessibility

- A real HTML list of products mirrors each hall for keyboard and screen reader users.
- The hall cards, hall buttons and floor plan are real buttons and links, in tour order.
- The panel is a proper dialog. It traps focus and returns it on close.
- The 3D shelf is a dialog too. Its cards are buttons, and its camera buttons are a labelled toolbar.
- Images and clips are decorative and hidden from assistive technology. Each hall has a heading and a short description.

## Approval gates

1. **Day 1:** one shelf section, three products, full focus interaction. The client approves realism before the showroom is built.
2. **Day 2:** the showroom view and every hall as still renders in both shapes, plus one fly-in clip. The client approves before the final renders.
