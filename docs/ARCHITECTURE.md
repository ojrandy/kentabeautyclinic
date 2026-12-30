# Architecture

How the system fits together and where code goes.

## Stack

Exact versions are in `package.json`.

| Concern | Choice | Why |
|---|---|---|
| App | Next.js 16 App Router, React 19, TypeScript | Public site, admin and server code in one deployment |
| Styling | Tailwind CSS 4 | Tokens live in `src/app/globals.css` |
| 3D | Three.js, React Three Fiber, drei, postprocessing | The home page's hero, and the live focused product over the rendered halls, sharing state with the UI |
| Motion | GSAP ScrollTrigger, Lenis, HTML video | One scroll timeline drives the tour; rendered clips play the moves between views |
| State | Zustand | Cart and showroom state |
| Forms | React Hook Form, Zod | The same schema validates on client and server |
| Languages | next-intl | `/en` and `/fr` routes |
| Data | Supabase Postgres, Auth, Storage, Realtime | One service for data, logins, files and live orders |
| Email | Resend, react-email | Templates in code |
| Charts | Recharts | Sales overview |
| 3D authoring | Blender 4.5, headless | Repeatable scripts, not hand edits |
| Hosting | Hostinger Node.js app, with the existing domain | User's decision, 22 December |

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
  images/home/hero/ The home page hero's stills and plates; its model and map are in models/hero (HOME.md)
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
  components/seo/   JsonLd, the structured data script
  components/catalogue/ Product pieces shared by the shop and the showroom (product details)
  features/         showroom, catalogue, cart, checkout, orders, treatments, info-pages, admin, order-desk, catalogue-editor, settings, staff, sales, customers
  emails/           Email templates (React Email): render.tsx builds each one in its language, as HTML and text
  i18n/             Routing and navigation helpers
  lib/              Supabase clients, email sending (lib/email: config, outbox, delivery, Resend), search metadata and structured data (lib/seo), validation, utilities
  config/           Site constants
  types/            Generated database types and shared types
  proxy.ts          Locale routing; refreshes the dashboard session on /admin paths
```

## Boundaries

- A route file loads data and composes components. Logic lives in its feature.
- A feature may hold `components/`, `server/`, `schemas.ts`, `store.ts` and `types.ts`. Create them when needed.
- Features import from `components`, `lib`, `config` and `types`. If two features need the same thing, move it to one of those.
- `features/showroom` receives product data as props and calls the cart. It never queries the database. Its hall list and the generated tap areas are its only other data.
- `features/catalogue/server/queries.ts` reads the public catalogue with the cookie-free client in `lib/supabase/public.ts`, cached with `unstable_cache` under the `catalogue` tag. Its types are in `src/types/catalogue.ts`, so other features can use them.
- `features/catalogue/shop.ts` holds the shop's filtering, search, sorting and counts as plain functions. `filterCounts` gives the numbers on the shop's category links and on the showroom's "See all" cards, so they always agree.
- `ProductDetails` in `components/catalogue` is the one details block (adults-only notice, benefits, use, precautions, ingredients) for the shop's product page and the showroom panel.
- The cart is in `lib/cart`: `lines.ts` holds the limits (20 of one item, 30 lines) and pure functions for adding, totals and reading stored data; `store.ts` is the Zustand store. The shop, the showroom and checkout all need it, so it is not in a feature. The browser stores only `{ kind, id, quantity, seenPriceXaf }` under `kenta-cart` in `localStorage`; `seenPriceXaf` only says when a price changed and is never sent or totalled. Every change reads the stored cart first if it has not been loaded and saves at once, so an add made before the layout's sync runs is kept. `startCartSync` (called by the drawer) follows other tabs through the `storage` event.
- `features/cart` holds the drawer (mounted once in the site layout), the `/cart` page, `useCartView` and `loadCartLines`, which resolves names, prices and availability from the cached catalogue (`resolve.ts`). Items no longer in the public catalogue come back as `gone`.
- Cart types are in `src/types/cart.ts`. The shop and the showroom add through the `AddToCart` callback, which returns what happened (`added`, `capped`, `full`). `AddedNote` in `components/catalogue` says so beside the button and opens the drawer over the page, so the showroom never moves. Product and set pages, and the quick add on shop cards (`QuickAdd`), also call `arriveInCart` (`lib/cart/arrival.ts`), which opens the drawer through the store's `arrive` and moves the photo frame it is given into the line marked `data-arrival-thumb`. Frames are marked `data-cart-photo="page"` (the page's main photo, found with `pagePhoto()`) or `"card"` (found from the button with `cardPhoto()`), so a related-product card never stands in for a product page's missing photo. The drawer is a modal `<dialog>` in the top layer, where no page element can be drawn above it, so the move is a view transition rather than an animated copy. The line keeps one element for its photo while its details load, because a transition whose landing element is replaced stops at once. Removing a line calls `leaveCart` in the same module, the reverse move: from the line photo marked `data-line-photo` to the product's `data-cart-photo` frame on the page, chosen by `landingFor`, or a short drift (`driftFrom`) when none is in view. `Modal` opens its dialog in a layout effect, so it is open in the snapshot taken after the change.
- Two one-way exceptions: any feature's server code may read the public catalogue through `features/catalogue/server/queries.ts`, and `features/checkout` builds on `features/cart` (`useCartView`).
- `features/checkout` holds the form, its schemas (shared by the browser and `createOrder`), the draft and `getActiveMobileMoney`, which reads only which mobile money methods have an active account, cached under the `payment-accounts` tag. `lib/orders/token.ts` makes and hashes order-link tokens. `features/orders/server/queries.ts` reads one order by its token, with its newest proof, and the active account for its method, all with the secret key. `features/orders` also holds the order page (`components/order-view.tsx`), the proof form and its actions (`server/proof-actions.ts`), image preparation, the upload helper and `OrderRefresh`, which refreshes the page every minute while it is visible: visitors have no Realtime access.
- A feature that shows another feature's component receives it as a prop from the route: the home page passes the service menu (`ServiceList` with `getServices()`) into the showroom's treatment suite and editorial page.
- The dashboard lives under `app/[locale]/admin`, beside `(site)`, so it has none of the public header, footer or cart. `(auth)` holds sign-in, forgot-password and set-password in a card layout; `(dashboard)` holds the shell (forest sidebar from 1024 px, a top bar and menu sheet below) and the sections. `features/admin` holds the access helpers (`server/auth.ts`), the session actions, the menu list (`nav.ts`, which hides owner sections from staff) and the shell components. `lib/supabase/session.ts` is the proxy's session refresh; `lib/utils/client-address.ts` gives rate limits the visitor's address.
- `features/order-desk` is the staff side of orders: the rules for tabs, next steps and allowed actions (`statuses.ts`), the list's search and paging (`schemas.ts`, which keeps the search term free of filter syntax), reads as the signed-in person (`server/queries.ts`), the actions, and the components. Orders live at `/admin/orders` (status, search and page in the address) and `/admin/orders/[number]`. Its live parts use the browser client and Realtime; `OrdersLive` is mounted once in the dashboard layout. The customer's side stays in `features/orders`.
- `features/catalogue-editor` is the staff side of the catalogue: the list (`list.ts` filters in memory; about 50 products), the product and set editors (React Hook Form with the same Zod schemas the actions use), the status panel that says what is missing before publishing, photos and stock. Routes: `/admin/products` (products, or sets with `?view=sets`; filters in the address), `/admin/products/new`, `/admin/products/[id]`, `/admin/products/sets/new`, `/admin/products/sets/[id]`. An editor is keyed by the saved version, so after a save it reloads with new size ids. `useUnsavedGuard` asks before a link or a tab close drops unsaved changes. Shared image code is in `lib/images`: `sniff.ts` (true type from the first bytes), `prepare.ts` (browser shrinking, used by proofs and product photos) and `product-photo.ts` (the shop's 1200 × 1500 WebP, used by the seed and uploads).
- The dashboard home (`/admin`) is composed in its route file from several features, since features may not import each other: `WorkWaiting` (`features/admin`, plain counts) with `orderStatusCounts` and `oldestWaitingOrders` from the order desk, `listLowStock` and `LowStockList` from the catalogue editor, and `features/sales` for the period. `features/sales` holds the period in the address (`range.ts`: `?range=today|7d|30d|custom&from&to` on the clinic's clock, at most 367 days, a bar per hour, day or week), the chart's scale and labels (`chart.ts`), the CSV writer (`csv.ts`), the reads (`server/queries.ts`, sums made in the database) and the export (`server/export.ts`, served by the route handler `/[locale]/admin/orders/export`). The chart is the only client part (`sales-chart.tsx`); values arrive formatted from the server. `features/customers` is `/admin/customers` (search and page in the address) and `/admin/customers/[phone]`, the phone without its plus; the order history there reuses the order desk's `OrderList` with `ordersForPhone`. The search cleaner `searchTerm` moved to `lib/validation/search.ts`, shared by orders and customers.
- `features/settings` is the owner's settings: schemas shared by forms and actions, the audit log's reading (`audit.ts`: which fields show per table, and what changed), reads as the owner and the actions. Routes: `/admin/settings` (payment accounts), `/admin/settings/delivery`, `/admin/settings/clinic` and `/admin/settings/activity` (`?area=` and `?page=`), under a layout with the section links. `features/staff` is `/admin/staff`: the team list, the invitation form and the one-time link dialog.
- The site layout reads the clinic's WhatsApp numbers and announcement (`lib/clinic/contact.ts`, cached under the `clinic` tag; the flyer number in `config/site.ts` until the owner saves one) and hands them to client components through `ClinicContactProvider` (`components/layout/clinic-contact.tsx`); `useWhatsappUrl()` builds chat links. Cache tags shared by settings and public pages are in `lib/cache-tags.ts`. Phone reading and formatting are in `lib/utils/phone.ts`.
- `features/info-pages` holds the about, services, contact, delivery and returns, privacy and terms pages, on one frame (`page-frame.tsx`). Their words are under `pages` in the messages files; policy sections are arrays read with `t.raw`. The routes pass in the clinic's numbers (`getClinicContact`), the delivery zones (from the catalogue) and, for services, the service menu.
- Search: every public page builds its metadata with `pageMetadata` (`lib/seo/metadata.ts`): title, description, canonical, language alternates (each locale plus `x-default`, English) and the share card. Next.js replaces `openGraph` whole instead of merging it with the layout's, which is why each page builds it all. next-intl's `Link` header alternates are off (`alternateLinks: false`) so pages declare them once. `lib/seo/structured-data.ts` builds JSON-LD typed with `schema-dts` (development only): the business and website on the home page, the business on about and contact, Product and BreadcrumbList on product and set pages. `app/sitemap.ts` lists every public page in both languages from the cached catalogue; `app/robots.ts` keeps out the dashboard, order links, cart, checkout and the development pages, and every preview deployment. The default share image is `public/images/share/showroom.jpg`, built by `npm run share-image`.
- Files that use secrets start with `import "server-only"`.
- Three.js code loads only on the home page and `/showroom`, through client-only dynamic imports. On `/showroom` it loads only when a product is first focused or about to be; the showroom views themselves are images and video. On the home page it loads after the hero still has painted, and never on the still tier (HOME.md).
- `features/home` holds the new home page's sections (H.4; see HOME.md, "Home page, as built"), its picks and motion helpers, its live hero (`components/hero-live.tsx`, which chooses the tier, and `scene/hero-scene.tsx`, the only home module that imports Three.js), the framing maths (`framing.ts`) and the motion state shared by both (`motion-store.ts`). It receives catalogue and service data, and the shop's cards and the service menu, as props from the route, like the showroom. `features/services` holds the cached public read (`getServices`, under the `services` tag in `lib/cache-tags.ts`) and the public menu (`ServiceList`), the category helpers (`categories.ts`), the overview cards (`CategoryCards`) and the category page's questions (`ServiceQuestions`). The category page route (`app/[locale]/(site)/services/[category]`) composes these with the info pages' frame and the catalogue's breadcrumb. `ServiceArt` in `components/services` is shared with the home page. The dashboard editor at `/admin/services` lives in `features/catalogue-editor` beside products and sets, sharing their status panel (`kind="service"`, with its own wording under `admin.services`), photo staging (`stage-photo.ts`, also used by product photos) and guards. The category list is `src/config/services.ts`; the public type is `src/types/services.ts`. The showroom route is `app/[locale]/(site)/showroom` (moved unchanged in H.7); `app/[locale]/(site)/page.tsx` composes the home page. `next.config.ts` redirects the showroom's old home-page links (`?hall=`, `?product=`) there.

## Rendering and caching

- Pages are Server Components unless they need interaction.
- Cache Components is switched off, so follow `node_modules/next/dist/docs/app/guides/caching-without-cache-components.md`.
- Catalogue pages are cached and revalidated when an admin saves a change. Order and admin pages are always dynamic (`/order/[token]` and the admin layout set `force-dynamic`).
- `/checkout` is prerendered and refreshes every five minutes for zones and payment methods; the cart and the form live in the browser.
- `/shop` keeps its filters in the address (`category`, `q`, `sort`), so it renders per request from the cached catalogue. Its search is a plain GET form that JavaScript enhances.
- `/shop/[slug]` and `/shop/sets/[slug]` are prerendered with `generateStaticParams` and refresh every five minutes. A product added later renders on its first visit. Draft and archived products are not in the catalogue, so they return a real 404.
- Only the shop list has a `loading.tsx`, inside the `(list)` route group. A loading boundary above the product pages would start streaming first, and `notFound()` and `redirect()` would then answer 200.
- Server Components that get no `params` (such as `not-found.tsx`) must not call next-intl's server functions. Without `setRequestLocale` they read the headers, which makes the whole route dynamic. The shop's not-found page and the site's (`(site)/not-found.tsx`) are client components for this reason.
- The root layout is `app/[locale]/layout.tsx`, so an address that matches no page is caught by `(site)/[...rest]`, which calls `notFound()` and gets the site's 404 page with the header and footer.
- The about, services, contact, delivery, privacy and terms pages are prerendered and refresh every five minutes, like the site layout, for the WhatsApp numbers, announcement and zones.
