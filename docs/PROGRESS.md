# Progress

The project's memory between sessions. Read it first and update it last.

## Now

- **Stage:** Day 1. The design foundation is done. The database is written and tested locally. Three product models and the first shelf section are done.
- **Next:** the client approves the realism (Day 1 gate). Then Prompt 2.1.
- **Postponed by the user:** everything that needs Supabase keys. That is the last step of 1.2 (link, push, regenerate types) and 1.3.

## Tasks

`[ ]` not started, `[~]` in progress, `[x]` done and checked, `[!]` blocked

**Setup**
- [x] 0.1 Dependencies, structure, documentation

**Day 1: prove the showroom**
- [x] 1.1 Design foundation
- [!] 1.2 Database: written and tested; pushing it waits for a Supabase project
- [ ] 1.3 Catalogue seed
- [x] 1.4 Blender pipeline and three products
- [x] 1.5 Shelf section and product focus
- [ ] Gate: client approves realism

**Day 2: build the clinic**
- [ ] 2.1 Remaining containers and labels
- [ ] 2.2 Full room
- [ ] 2.3 Lighting, export, optimisation
- [ ] 2.4 Static views
- [ ] Gate: client approves room

**Day 3: journey and shop**
- [ ] 3.1 Scroll journey
- [ ] 3.2 Station content and sets
- [ ] 3.3 Shop and product pages
- [ ] 3.4 Cart
- [ ] 3.5 Checkout
- [ ] 3.6 Order page and payment proof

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

Questions for the client are listed in [CONTENT.md](CONTENT.md#open-questions).

## Known issues

- Header and footer links to Shop, Services, About and Contact return 404 until 3.3 and 5.1 build those pages.
- `npm audit` reports 4 moderate issues under `@gltf-transform/cli`. It is a development tool and is not shipped. The suggested fix is a downgrade to an old major version.

## Log

Newest first. One short entry per task: what changed, how it was checked, what is left.

- **2026-12-05, 1.5:** Built the shelf section from the real marble print, with baked light, instanced stock, the scroll move, product focus, the panel, history links and the still view. 18 browser tests cover every way of closing, exact scroll return, Back, shared links, double clicks, closing mid-flight, resizing, reduced motion and staying in 3D. All budgets are met on this Mac. Left: real phones, depth blur, and the client's verdict on realism.
- **2026-12-04, 1.4:** Built the label and model pipeline, and three products from three container families. Compared each render with its reference photo, and loaded the compressed files in Three.js from the front, side and back, in both detail levels, without errors. Left: label fonts are close matches, and the dimensions are estimates.
- **2026-12-04, 1.2:** Wrote six migrations, the order functions, access rules, storage buckets, three Supabase clients and the types. 83 database tests pass on an empty Postgres 17, covering visitor, former staff, staff and owner access, every status move, the last item, repeated keys and reused transaction IDs. Removing each lock on purpose made a test fail. Left: nothing has run on a real Supabase project yet, including Realtime and Storage.
- **2026-12-04, 1.1:** Traced the logo into three SVGs and built the icons and web manifest. Finished the tokens, 15 primitives, header, footer, language switch and the development page at `/design-system`. Typed the next-intl locale and message keys. Compared the logo with the banner, the animation and the flyers. Checked the page by keyboard, with axe, and by screenshot at 390px and 1440px in both languages. Left: a fluent speaker checks the French.
- **2026-12-03, 0.1:** Scaffolded the app, organised brand files under `brand/`, and wrote the documentation. Lint, types, unit tests, build and browser tests in both languages pass.
