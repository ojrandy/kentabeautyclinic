# Progress

The project's memory between sessions. Read it first and update it last.

## Now

- **Stage:** setup complete. Day 1 has not started.
- **Next:** Prompt 1.1 in [Prompt.md](../Prompt.md)
- **Blocked:** nothing for 1.1. Prompt 1.2 needs a Supabase development project.

## Tasks

`[ ]` not started, `[~]` in progress, `[x]` done and checked, `[!]` blocked

**Setup**
- [x] 0.1 Dependencies, structure, documentation

**Day 1: prove the showroom**
- [ ] 1.1 Design foundation
- [ ] 1.2 Database
- [ ] 1.3 Catalogue seed
- [ ] 1.4 Blender pipeline and three products
- [ ] 1.5 Shelf section and product focus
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

Questions for the client are listed in [CONTENT.md](CONTENT.md#open-questions).

## Known issues

- `npm audit` reports 4 moderate issues under `@gltf-transform/cli`. It is a development tool and is not shipped. The suggested fix is a downgrade to an old major version.

## Log

Newest first. One short entry per task: what changed, how it was checked, what is left.

- **2026-12-03, 0.1:** Scaffolded the app, organised brand files under `brand/`, and wrote the documentation. Lint, types, unit tests, build and browser tests in both languages pass.
