# Deployment

## Environments

| | Local | Preview | Production |
|---|---|---|---|
| App | `npm run dev` | Vercel, per branch | Vercel, `main` |
| Database | Development project | Development project | Production project |
| Email | Test recipient only | Test recipient only | Live |

Development and production never share a database or keys. Until launch there is one Supabase project, `kentabeautyclinic`, used for development (user's decision, 2026-12-09). Before step 3 either wipe it or create a fresh production project.

## Accounts needed

Open these in the client's name, or transfer them at handover.

- [~] Supabase: `kentabeautyclinic` exists (free plan, West EU) and is used for development until launch
- [ ] Vercel: a plan that allows commercial use
- [ ] Resend: `kentabeautyclinic.com` verified as a sending domain
- [ ] Hostinger: access to DNS
- [ ] GitHub: repository access

Check current plan limits and prices before choosing, and tell the client the monthly cost. Showroom clips are the largest transfer, up to 25 MB for a visitor who sees every hall, so estimate Vercel bandwidth from expected visits.

## Environment variables

Names and notes are in `.env.example`. Set them separately for Preview and Production in Vercel.

`ORDER_LINK_SECRET` signs every private order link. Generate a new one for production (`openssl rand -hex 32`), never reuse the development value, and never change it after launch: every link already sent would stop working.

## First production release

1. Confirm that `npm run check` and `npm run test:e2e` pass.
2. Back up the current Hostinger site files, and write down every existing DNS record.
3. Wipe every test order, proof, customer, staff account and storage file from `kentabeautyclinic` (or create a fresh production project), then push migrations and load the catalogue. Restart the order numbers with `alter sequence public.order_number_seq restart with 1`, because test orders have used numbers (KBC-000041 by 10 December). Get the user's approval before deleting anything.
4. Check that public sign-up is off, then create the owner with `npm run owner -- --email … --name "…"` and send them the printed link privately (it lasts one hour). Push the auth settings in `supabase/config.jsonc` with `npx supabase config push` after reading `npx supabase config diff`; for production, set `site_url` to the domain, add a custom SMTP sender (Resend), because Supabase's built-in sender allows only a few emails an hour and may deliver only to the project team, and then turn on the email templates commented out in that file.
5. Set production variables in Vercel and deploy to the temporary address.
6. Add Resend's DNS records. Do not remove existing MX records.
7. Schedule `POST /api/cron/emails` every five minutes.
8. Have the owner enter the real MoMo and Orange Money accounts (Settings → Payment accounts, with their password), the order email and the WhatsApp numbers (Settings → Clinic details), and check the delivery zones and fees. `e2e/checkout.spec.ts` "a quoted zone with no payment method" and the settings payment test assume no real account exists; update them then.
9. Complete one real order by each payment method on the temporary address.
10. Point the domain's website records to Vercel. Leave mail records alone.
11. Check HTTPS, the `www` redirect, both languages, the sitemap and link previews.
12. Remove test orders, and submit the sitemap to Google Search Console.

Steps 3, 6, 10 and 12 affect live systems. Get the user's approval for each.

## Later releases

1. Work on a branch and review its preview.
2. Make database changes that work with both old and new code.
3. Push the migration, then merge.
4. Place a test order, then cancel it.

## Going back

- **App:** promote the previous deployment in Vercel.
- **Database:** write a new migration that reverses the change. Do not restore a backup over new orders without approval.
- **Domain:** restore the DNS records saved in step 2.

## Handover

- [ ] Owner can log in, and staff are invited
- [ ] Short walkthrough of orders, payment checks and products
- [ ] List of services, renewal dates and costs
- [ ] Accounts transferred and passwords changed
