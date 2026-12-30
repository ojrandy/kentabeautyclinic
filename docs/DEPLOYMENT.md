# Deployment

## Environments

| | Local | Preview | Production |
|---|---|---|---|
| App | `npm run dev` | Hostinger staging subdomain (`APP_ENV=preview`) | Hostinger Node.js app, `main` (`APP_ENV=production`) |
| Database | Development project | Development project | Production project |
| Email | `EMAIL_TEST_TO` only | `EMAIL_TEST_TO` only | Live |

Development and production never share a database or keys. Until launch there is one Supabase project, `kentabeautyclinic`, used for development (user's decision, 2026-12-09). Before step 3 either wipe it or create a fresh production project.

Hosting moved from Vercel to Hostinger (user's decision, 2026-12-22). The app stays host-neutral: Vercel still works, since `VERCEL_ENV` is honoured too.

## Hostinger setup

Needs a plan that runs Node.js web apps (Business, Cloud, or a VPS). Shared PHP-only hosting cannot run this site: it has server actions, the dashboard, API routes and dynamic pages, so a static export is not possible.

**Node.js web app (hPanel → Websites → Add website → Node.js app)**

1. Connect the GitHub repository and choose branch `main` (or upload a zip without `node_modules`, `.next`, `brand/`, `blender/`, `test-results/`).
2. Framework: Next.js. Node version: 22 LTS or newer (`engines` in `package.json` needs at least 20.9).
3. Install `npm ci`, build `npm run build`, start `npm start`. Hostinger's build servers block loopback connections, so `next.config.ts` runs Turbopack's loaders in worker threads (`experimental.turbopackPluginRuntimeStrategy`); without it the build fails on `globals.css` with `ECONNREFUSED 127.0.0.1`. `next start` listens on the `PORT` Hostinger gives it.
4. Environment variables: every name in `.env.example`, with production values, and `APP_ENV=production` and `NEXT_PUBLIC_SITE_URL=https://kentabeautyclinic.com`. `NEXT_PUBLIC_*` values are baked in at build time, so rebuild after changing them.
5. Attach the domain and turn on SSL in hPanel; redirect `www` to the bare domain.
6. Schedule the email job: Hostinger's app plans have no header-sending cron, so use cron-job.org (see "Scheduled job").

**VPS instead:** install Node 22 and PM2, clone, `npm ci && npm run build`, run `pm2 start npm --name kenta -- start`, `pm2 save && pm2 startup`, and put Nginx in front (proxy to port 3000, `client_max_body_size 10m` for payment screenshots) with Certbot for HTTPS. A crontab line with `curl -X POST -H "Authorization: Bearer $CRON_SECRET"` can run the email job.

**Bandwidth:** `public/` is about 81 MB (showroom clips, models, textures). Check the plan's bandwidth and that static files are served with long cache headers.

## Accounts needed

Open these in the client's name, or transfer them at handover.

- [~] Supabase: `kentabeautyclinic` exists (free plan, West EU) and is used for development until launch
- [ ] Hostinger: a plan that runs Node.js web apps (Business, Cloud or VPS)
- [ ] Resend: an account, an API key with sending access only, and `kentabeautyclinic.com` verified as a sending domain (see "Email")
- [ ] Hostinger: access to DNS
- [ ] GitHub: repository access

Check current plan limits and prices before choosing, and tell the client the monthly cost. Showroom clips are the largest transfer, up to 25 MB for a visitor who sees every hall, so estimate Hostinger bandwidth from expected visits.

## Environment variables

Names and notes are in `.env.example`. Set them separately for the staging and production apps in hPanel. Set `APP_ENV=production` on the live app only: it is what sends real emails off Vercel.

Email needs `RESEND_API_KEY`, `EMAIL_FROM` and `CRON_SECRET` in both. Set `EMAIL_TEST_TO` for Preview (and in `.env.local`) to an inbox the developer reads; production ignores it. Without a Resend key nothing is sent and emails wait in the queue, so orders still work. See [API.md](API.md#emails).

`ORDER_LINK_SECRET` signs every private order link. Generate a new one for production (`openssl rand -hex 32`), never reuse the development value, and never change it after launch: every link already sent would stop working.

## First production release

1. Confirm that `npm run check` and `npm run test:e2e` pass.
2. Back up the current Hostinger site files, and write down every existing DNS record.
3. Wipe every test order, proof, customer, staff account and storage file from `kentabeautyclinic` (or create a fresh production project), then push migrations and load the catalogue. Restart the order numbers with `alter sequence public.order_number_seq restart with 1`, because test orders have used numbers (KBC-000041 by 10 December). Get the user's approval before deleting anything.
4. Check that public sign-up is off, then create the owner with `npm run owner -- --email … --name "…"` and send them the printed link privately (it lasts one hour). Push the auth settings in `supabase/config.jsonc` with `npx supabase config push` after reading `npx supabase config diff`; for production, set `site_url` to the domain, add a custom SMTP sender (Resend), because Supabase's built-in sender allows only a few emails an hour and may deliver only to the project team, and then turn on the email templates commented out in that file.
5. Set production variables in hPanel and deploy to Hostinger's temporary address.
6. Add Resend's DNS records (see "Email" below). Do not remove existing MX records.
7. Schedule `/api/cron/emails` every five minutes (see "Email" below). Then turn on the Supabase Auth sender and templates in `supabase/config.jsonc`.
8. Have the owner enter the real MoMo and Orange Money accounts (Settings → Payment accounts, with their password), the order email and the WhatsApp numbers (Settings → Clinic details), and check the delivery zones and fees. `e2e/checkout.spec.ts` "a quoted zone with no payment method" and the settings payment test assume no real account exists; update them then.
9. Complete one real order by each payment method on the temporary address.
10. Attach the domain to the Hostinger Node.js app. Leave mail records alone.
11. Check HTTPS, the `www` redirect, both languages, the sitemap and link previews. `NEXT_PUBLIC_SITE_URL` must be the real domain, since canonical addresses, the sitemap and structured data are built from it. Run the home page, a product, a set and the contact page through Google's Rich Results Test and validator.schema.org.
12. Remove test orders, and submit `https://kentabeautyclinic.com/sitemap.xml` to Google Search Console.

Steps 3, 6, 10 and 12 affect live systems. Get the user's approval for each.

## Email

### Sending domain

Add `kentabeautyclinic.com` in Resend (Domains → Add domain, region Ireland `eu-west-1`, the closest to Cameroon). Resend then shows the exact records; copy their values from there, not from here. Expect three records at Hostinger, all on names Resend owns, so the clinic's own mail is untouched:

| Type | Name | Value | Why |
|---|---|---|---|
| TXT | `resend._domainkey` | The DKIM key Resend shows (`p=MIGf…`) | Signs every email |
| MX | `send` | `feedback-smtp.eu-west-1.amazonses.com`, priority 10 | Bounces come back to Resend |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` | Allows Resend to send for `send.kentabeautyclinic.com` |

- Do not change the MX or SPF records on the bare domain: they carry the clinic's existing mail.
- If no `_dmarc` record exists, add TXT `_dmarc` = `v=DMARC1; p=none;` so inboxes trust the domain. If one exists, leave it.
- Click Verify in Resend once the records have spread (minutes to a few hours). `EMAIL_FROM` must use the verified domain.
- Write down the records before and after (step 2), and get the user's approval: this is live DNS.

### Scheduled job

`/api/cron/emails` sends what is due and retries failures. It needs `Authorization: Bearer <CRON_SECRET>`.

- **Vercel Cron (recommended; needs Vercel Pro for a five-minute schedule).** Add to `vercel.json`, which does not exist yet because Hobby projects refuse a schedule more often than daily:

  ```json
  { "crons": [{ "path": "/api/cron/emails", "schedule": "*/5 * * * *" }] }
  ```

  Vercel sends `CRON_SECRET` as the bearer token by itself when that variable is set, and calls with `GET`, which the route accepts. Crons run on production deployments only.
- **Without Vercel Pro:** any scheduler that can send a header, such as cron-job.org, calling `POST https://kentabeautyclinic.com/api/cron/emails` with the header, every five minutes.
- Check it: the response is `{"ok":true,"sent":…,"retrying":…,"failed":…}`, or `{"ok":false,"skipped":"no_api_key"}` when Resend is not set up. A wrong secret gets 401.

Each run is capped at 50 emails and about 40 seconds (`maxDuration` 60).

### Dashboard login emails

Invitation and reset emails come from Supabase Auth, not the outbox. After the domain is verified, uncomment the `smtp` and `template` blocks under `auth.email` in `supabase/config.jsonc`, read `npx supabase config diff`, and push with `RESEND_API_KEY` set in the shell (`npx supabase config push`). Raise `auth.rate_limit.email_sent` from 2 as well; it applies once the custom sender is on.

## Later releases

1. Work on a branch and review its preview.
2. Make database changes that work with both old and new code.
3. Push the migration, then merge.
4. Place a test order, then cancel it.

### The release that switches the home page (H.7)

The first deployment after H.7 changes the live site's front page. Before it, the user approves the new home page on a staging copy and on a real phone. After it, check:

1. `/en` and `/fr` show the new home page, and the header and footer have "Showroom".
2. `/en?hall=body-care` lands on the body care hall at `/en/showroom?hall=body-care` (a permanent redirect), and so does the French.
3. `/sitemap.xml` lists `/en/showroom` and the four service pages in both languages.
4. Share a link to `/en` on WhatsApp: the card shows the hero. WhatsApp and Facebook cache cards; Facebook's Sharing Debugger refreshes them.
5. In Search Console, request indexing of `/en` and `/fr` again, since their content changed.

## Going back

- **App:** redeploy the previous commit in hPanel (or `git checkout` it on the VPS and rebuild).
- **Database:** write a new migration that reverses the change. Do not restore a backup over new orders without approval.
- **Domain:** restore the DNS records saved in step 2.

## Handover

- [ ] Owner can log in, and staff are invited
- [ ] Short walkthrough of orders, payment checks and products
- [ ] List of services, renewal dates and costs
- [ ] Accounts transferred and passwords changed
