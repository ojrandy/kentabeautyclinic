# 3D showroom

The home page is a walk through the Kenta Beauty Clinic. This is the centrepiece of the project.

## Reference

Study these before modelling:

- `brand/photos/larry-shoot/_00A6320 copy.jpg.jpg`: the full shelf unit and banner
- `brand/photos/larry-shoot/_00A6317 copy.jpg.jpg`: shelf detail and marble
- `brand/photos/mobile/kenta9.jpg`: shelf depth, certificates, stacked tubs
- `brand/photos/mobile/kenta11.jpg`: emerald seat, snake plant, rug

Keep the white marble with gold veins, gold edge trim, stone tile floor, roll-up banner, framed certificates, snake plant, topiary ball and emerald seat. We may make the room larger, tidier and better lit. It must still be recognisable as this clinic.

## Journey

| # | Station | Shows |
|---|---|---|
| 1 | Arrival | The logo outline opens as a doorway and the camera enters |
| 2 | Shelf wall | The whole range |
| 3 | Face care | Cleansers, toner, serums, face creams, sunscreen |
| 4 | Body care | Lotions, body butters, stretch mark cream |
| 5 | Soaps and scrubs | Black soaps, body wash, scrubs |
| 6 | Glow oils | Backlit golden bottles |
| 7 | Routine table | The four sets, each added in one tap |
| 8 | Lounge | Brand story, certificates, videos, services |
| 9 | Counter | Delivery, WhatsApp, contact, shop link |

Scroll progress from 0 to 1 drives the camera along one curve, with a short hold at each station. Text is real HTML over the canvas. A station menu and a "Skip to shop" link are always available.

## Product focus

States: `exploring → focusing → focused → returning → exploring`

1. Hovering or focusing a product highlights it and shows its name.
2. Clicking locks scrolling. The product travels from the shelf to the front, and the room blurs and dims.
3. The detail panel shows name, size, price, benefits, ingredients, usage, precautions, quantity and add to cart. Dragging rotates the product.
4. Close, Escape, a click outside and browser Back all return it. The scroll position must be exactly what it was.
5. The address gains `?product=<slug>` without a page load. Opening such a link starts focused. The canonical page is `/[locale]/shop/<slug>`.

Interrupting an animation must never leave a product floating or the page locked.

## Container families

Products share geometry and change label, colour and contents. File names are under `brand/photos/`.

| Key | Form | Example and reference |
|---|---|---|
| `tub-white` | White plastic tub | Rejuvenating and Repair Black Soap, `kareme-shoot/HA102243.jpg` |
| `jar-metal-lid` | Clear jar with gold lid, short and tall | Stretch Mark Repair Cream, `HA102246.jpg`; Whitening Black Soap, `HA102248.jpg`; Coffee Scrub, `HA102259.jpg` |
| `jar-tall-clear` | Tall clear cylinder | Large Whitening Black Soap, `HA102280.jpg` |
| `jar-low-black` | Low jar with black lid | Whitening Face Cream, `larry-shoot/_00A6109 copy.jpg.jpg` |
| `jar-square-pink` | Rounded-square jar with pink lid | Acne & Pimples Face Cream, `mobile/kt3.jpg` |
| `jar-gold-ring` | Wide jar with white lid and gold ring | Mango Body Butter, `mobile/kt9.jpg` |
| `bottle-mist` | Slim bottle, gold collar, clear cap | Face Toner, `HA102247.jpg`; Radiant Glow Oil, `HA102250.jpg` |
| `bottle-square-pump` | Tall square bottle, gold pump | Large Glow Oil, `HA102255.jpg`; Body Lotion, `larry-shoot/_00A6136 copy.jpg.jpg` |
| `bottle-cleanser` | Short square bottle, dark green pump | Gentle Face Cleanser, `HA102249.jpg` |
| `bottle-round` | Round bottle, white with clear gold cap or pink with pump | Body Lotion, `HA102251.jpg` and `HA102260.jpg` |
| `bottle-dropper` | Clear bottle, gold dropper | Rose Glow Serum, `mobile/kt5.jpg` |
| `soap-wrapped` | Wrapped soap bar | Acne & Pimples Face Soap, `HA102293.jpg` |

A product with no packaging photo appears in the shop but not in the showroom. Never invent its packaging.

## Pipeline

Blender is at `/Applications/Blender.app/Contents/MacOS/Blender` (4.5 LTS). It renders on the CPU on this machine, so test small and bake long jobs in the background.

1. Python in `blender/scripts/` builds geometry, materials and scene. Run it with `--background --python`.
2. Label artwork goes in `blender/textures/`, redrawn from photos or taken from client print files.
3. The room's lighting is baked in Cycles with denoising into lightmaps.
4. Export GLB in metres, Y up, transforms applied. Name nodes `product__<slug>`, `station__<key>` and `room__<part>`.
5. Compress with `gltf-transform`: Meshopt geometry and WebP textures.
6. Only compressed output goes to `public/models` and `public/textures`.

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
- Sizes are estimated from photos and typical packaging. Measure the real containers if exact scale matters.

| Product | File | Full detail | Shelf |
|---|---|---|---|
| Whitening Black Soap | 339 KB | 42,640 triangles | 5,056 |
| Radiant Glow Oil | 214 KB | 30,956 triangles | 4,604 |
| Rejuvenating and Repair Black Soap | 138 KB | 23,664 triangles | 2,400 |

### Shelf section

`npm run models -- shelf` rebuilds it. It takes about eight minutes, mostly baking.

- The marble is the clinic's own vinyl. `scripts/build-marble.mts` lifts it from the drawer front in `larry-shoot/_00A6320`, paints out the handle, removes the room's light, and finds the gold foil. Each compartment shows its own flip of the print, so repeats are hard to see and the joins fall at the shelf boards.
- `blender/scripts/build_shelf.py` builds the unit, wall and floor at the sizes in `src/features/showroom/layout.json`, which the website also reads. It bakes their light into one emissive texture per surface. Reflections, the gold trim and everything that moves stay live.
- The stock layout is `src/features/showroom/stock.ts`. Each product's light version is drawn once per part with instancing.
- Contact shadows under the stock are drawn once, when the scene loads.
- `npx tsx scripts/capture-showroom.mts` saves the stills in `public/images/showroom` from the 3D view itself, so the first paint matches the scene. Run it against the running site after any change to the shelf, stock or cameras.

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
- Not built yet: depth blur on the high tier, Lenis smooth scrolling, the station menu and "Skip to shop" (Prompt 3.1).

Products stay live, with physically based materials and an environment map. Use transmission only on the focused product. Shelf copies use cheaper glass. Repeated stock is instanced.

## Budgets

| Measure | Budget |
|---|---|
| Largest Contentful Paint, mid-range Android on 4G | 2.5s, met by a still image of the room |
| First showroom download, mobile | 6 MB |
| Total showroom download, mobile | 15 MB |
| Draw calls per frame | 120 |
| Triangles in view | 350,000 |
| Frame rate | 60 desktop, 30 or better on mid-range Android |
| Device pixel ratio cap | 2 desktop, 1.5 mobile |

## Quality tiers

| Tier | For | Differences |
|---|---|---|
| High | Desktop with a capable GPU | Full textures, depth blur (not built yet), transmission on focus |
| Medium | Good phones | Half-size textures, CSS blur, no postprocessing |
| Static | No WebGL 2, data saver, reduced motion, or sustained low frame rate | Pre-rendered views from the same cameras with tappable products |

Reduced motion, data saver or no WebGL 2 start on the still view. The 3D view lowers its resolution below 26 fps (45 on fast screens), and switches to the still view only if it is still too slow at the lowest resolution. All tiers open the same detail panel and can buy every product.

## Accessibility

- A real HTML list of products mirrors each station for keyboard and screen reader users.
- The panel is a proper dialog. It traps focus and returns it on close.
- The canvas is hidden from assistive technology.

## Approval gates

1. **Day 1:** one shelf section, three products, full focus interaction. The client approves realism before the room is built.
2. **Day 2:** the finished room as still renders from every station.
