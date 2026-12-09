# Architecture

How the system fits together and where code goes.

## Stack

Exact versions are in `package.json`.

| Concern | Choice | Why |
|---|---|---|
| App | Next.js 16 App Router, React 19, TypeScript | Public site, admin and server code in one deployment |
| Styling | Tailwind CSS 4 | Tokens live in `src/app/globals.css` |
| 3D | Three.js, React Three Fiber, drei, postprocessing | The live focused product over the rendered halls, sharing state with the UI |
| Motion | GSAP ScrollTrigger, Lenis, HTML video | One scroll timeline drives the tour; rendered clips play the moves between views |
| State | Zustand | Cart and showroom state |
| Forms | React Hook Form, Zod | The same schema validates on client and server |
| Languages | next-intl | `/en` and `/fr` routes |
| Data | Supabase Postgres, Auth, Storage, Realtime | One service for data, logins, files and live orders |
| Email | Resend, react-email | Templates in code |
| Charts | Recharts | Sales overview |
| 3D authoring | Blender 4.5, headless | Repeatable scripts, not hand edits |
| Hosting | Vercel, with the existing domain | |

## Request flow

```
Browser ── pages ──────────────► Next.js server ── publishable key + RLS ──► Postgres
   │                                  │
   ├─ server actions ────────────────►├─ secret key, order functions only ─► Postgres
   ├─ signed upload ──────────────────┼────────────────────────────────────► Storage (private)
   └─ admin realtime ◄────────────────┼───────────────────────────────────── Realtime (RLS)
                                      └─ outbox ─► Resend
```

## Placing an order

1. The client sends variant and set IDs with quantities. It never sends prices.
2. A server action validates the input and calls the `create_order` database function.
3. In one transaction, the function recalculates prices, reserves stock, and writes the order, items, first event and email rows.
4. After the response, the server tries to send the emails. A scheduled job retries failures.
5. The dashboard receives the new order through Realtime.

## Folders

```
brand/              Original photos, videos, flyers and copy. Read only. Never served.
blender/
  scripts/          Python that builds, bakes, renders and exports. The source of truth for models and showroom renders.
  scenes/           .blend files
  textures/         Label artwork and source textures
  renders/          Test and raw renders, ignored by git
docs/               Project documentation
e2e/                Playwright tests
messages/           en.json and fr.json
public/             Optimised, served files only
  models/ textures/ images/ videos/
  showroom/         Rendered stills, masks, clips and environment maps of the halls
  images/products/  Product stills rendered in Blender
scripts/            Node asset and maintenance scripts
supabase/           Config, migrations and seed data
src/
  app/[locale]/
    (site)/         Public pages
    admin/          Dashboard pages
  app/api/          Route handlers, only for callers that are not our own UI
  components/ui/    Generic primitives with no business logic
  components/layout/ Header, footer, language switch
  features/         showroom, catalogue, cart, checkout, orders, treatments, admin
  emails/           Email templates
  i18n/             Routing and navigation helpers
  lib/              Supabase clients, email, validation, utilities
  config/           Site constants
  types/            Generated database types and shared types
  proxy.ts          Locale routing
```

## Boundaries

- A route file loads data and composes components. Logic lives in its feature.
- A feature may hold `components/`, `server/`, `schemas.ts`, `store.ts` and `types.ts`. Create them when needed.
- Features import from `components`, `lib`, `config` and `types`. If two features need the same thing, move it to one of those.
- `features/showroom` receives product data as props and calls the cart. It never queries the database. Its hall list and the generated tap areas are its only other data.
- `features/catalogue/queries.ts` reads the public catalogue with the cookie-free client in `lib/supabase/public.ts`, cached with `unstable_cache` under the `catalogue` tag. Its types are in `src/types/catalogue.ts`, so other features can use them.
- A feature that shows another feature's component receives it as a prop from the route: the home page passes the treatment list into the showroom.
- Files that use secrets start with `import "server-only"`.
- Three.js code loads only on the home page, through a client-only dynamic import, and only when a product is first focused or about to be. The showroom views themselves are images and video.

## Rendering and caching

- Pages are Server Components unless they need interaction.
- Cache Components is switched off, so follow `node_modules/next/dist/docs/app/guides/caching-without-cache-components.md`.
- Catalogue pages are cached and revalidated when an admin saves a change. Order and admin pages are always dynamic.
