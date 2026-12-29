# Kenta Beauty Clinic

A bilingual (English and French) skincare shop and beauty clinic in Buea, Cameroon. The home page tells the clinic's story in a scroll-driven page with a live 3D hero: its own skincare and its services (makeup, spa and massage, hair, nails), booked on WhatsApp. The flagship showroom at `/showroom` is built from the real clinic: visitors fly from the whole showroom into its halls and down to a single product in 3D. An admin dashboard runs products, services, orders and manual payment checks. It is a premium client build.

@AGENTS.md

## Start every task

1. Read `docs/PROGRESS.md` for the current state and next task.
2. Read the docs listed for your kind of work below. Do not load them all.
3. Run `git status`. Leave changes you did not make alone.
4. If you were given a prompt number, follow that prompt in `Prompt.md` and stay inside its scope.

| Work | Read |
|---|---|
| Any feature | `docs/PRD.md`, `docs/ARCHITECTURE.md` |
| Interface | `docs/DESIGN_SYSTEM.md` |
| 3D, Blender, home page, showroom | `docs/SHOWROOM_3D.md`, `docs/HOME.md` |
| Tables, policies, SQL | `docs/DATABASE.md`, `docs/SECURITY.md` |
| Server actions, routes, emails | `docs/API.md`, `docs/SECURITY.md` |
| Product data, copy, translation | `docs/CONTENT.md` |
| Tests | `docs/TESTING.md` |
| Release | `docs/DEPLOYMENT.md` |

If a doc and the code disagree, find out which is right and fix the other in the same task. The user's latest instruction beats both.

## Commands

```bash
npm run dev          # http://localhost:3000
npm run check        # lint, types, unit tests, build
npm run test:e2e     # Playwright
npm run test:db      # migrations, access and order functions on a temporary Postgres
npm run format
npm run db:push      # push migrations to the linked Supabase project
npm run db:types     # regenerate src/types/database.ts
npm run seed         # load the catalogue, photos and zones (only adds rows)
npm run owner        # create the first owner; prints a one-time set-password link
npm run models       # rebuild product labels and 3D models
npm run walk         # pack the 3D showroom walk (`-- bake --resume` bakes its light first)
npm run hero         # render and publish the home page hero (`-- encode` publishes what is rendered)
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/scripts/<file>.py
```

## Rules that prevent real damage

**Money and orders**
- Prices are whole FCFA. Calculate totals in the database and never trust a price from the browser.
- Save the order first and send email second. A failed email must not fail an order.
- A payment screenshot is not proof. Only staff can confirm a payment.
- Change order status only through the database functions.

**Security**
- Check the session and role inside every admin page and action (`requireStaff`, `requireOwner` and their action forms). `src/proxy.ts` handles languages and refreshes the dashboard session cookie; it never decides access.
- Enable row level security on every table.
- Keep the Supabase secret key in `server-only` files. Never commit or print secrets or customer data.

**Content**
- Never invent prices, ingredients, reviews, packaging or medical claims. If something is missing, keep the product in draft and add it to the open questions in `docs/CONTENT.md`.
- Put every visible string in both `messages/en.json` and `messages/fr.json`, or in the paired database columns.

**3D**
- Load Three.js only on the home page (its hero) and the showroom page. Shop, services, cart, checkout and admin must work without it.
- Halls are Blender renders and clips. Live 3D is only the home hero, the focused product, the hall's 3D display shelf and the showroom walk. Only the home hero starts on its own, and only after its still image has loaded.
- Never invent services, service prices, durations, photos or reviews. A service without client details shows its name and "Ask on WhatsApp".
- Stay inside the budgets in `docs/SHOWROOM_3D.md`.
- Build models with scripts in `blender/scripts`, so they can be rebuilt.

**Files**
- `brand/` holds the client's originals. Read them, never change them, never serve them.
- Never edit a migration that has been pushed. Add a new one.

## Code conventions

- Use Server Components by default. Add `"use client"` to the smallest component that needs it.
- In Next.js 16, `params` and `searchParams` are promises, and middleware is `proxy.ts`. Check the bundled docs before using an API from memory.
- Import `Link`, `redirect` and `useRouter` from `@/i18n/navigation`.
- Use tokens from `src/app/globals.css`, not raw hex values in components.
- Keep strict types. Do not use `any` or silence an error to get past a check.
- Put logic in `src/features/<name>`. Keep route files thin.
- Reuse what exists before adding a component, helper or package. Explain any new package in `docs/PROGRESS.md`.
- Comment only to explain why.

## Ask first

- Anything touching production, DNS, live data or paid services
- Sending real email
- Deleting data or client files, or rewriting git history
- Changing scope, prices or a recorded decision

Decide ordinary implementation details yourself.

## Finish every task

1. Run `npm run check`. For visible work, also open the page at 390px and 1440px in both languages and look at screenshots.
2. Update the docs your change affected.
3. Update `docs/PROGRESS.md`: the Now section, the task box, any decision, and one log entry.
4. Report what changed, what you checked, and what is unfinished or uncertain. Never mark a task `[x]` with a failing or skipped check.

Commit or push only when the user or the current prompt says so.
