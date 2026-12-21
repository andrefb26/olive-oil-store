# Lagar de Azeite de Cossourado: online shop (public demo)

A bilingual (Portuguese / English) online shop for a small olive-oil mill, built with **Next.js 16**, **Prisma** and **PostgreSQL**, and deployed on **Cloudflare Workers** through OpenNext.

> **This is a public demo of a real project**: the family olive-oil mill shop, same design, photos and content as the live site. Personal and business identifiers (tax number, legal name, street address, phone numbers, e-mail addresses, domain and every key or resource id) are replaced with placeholders. No secrets or customer data are included. Payments run through a **simulated provider**, so no money moves.

## What it does

- Catalogue, cart and checkout with server-side pricing (money in cents, VAT, shipping by weight bracket and zone)
- Payments through Ifthenpay: MB WAY, Multibanco and card (hosted page, so card data never touches the app). In demo mode a simulated provider takes their place (see below)
- Orders become **PAID** only through a verified webhook whose amount matches the order total
- Stock is reserved in the same transaction as the order, with a conditional update so two buyers cannot take the last bottle
- Accounts with e-mail verification, password reset, login lockout and signed sessions; roles `ADMIN`, `STAFF`, `CUSTOMER`
- Admin panel: products, orders and shipping, users, refunds, settings, reports and an audit log
- Right-of-withdrawal flow, terms and privacy pages (PT + EN), cookie consent
- Notifications by e-mail (Resend) and optional SMS/WhatsApp (Twilio); failures never block checkout
- Cloudflare Turnstile on login, sign-up, password reset and the contact form
- Vitest unit and integration tests (rules, validation, webhooks, retries, roles, cleanup)

More detail, including the rules the code must never break, is in [`docs/shop.md`](docs/shop.md).

## Live demo

**https://lagar-demo.website-lagar.workers.dev/**

The public shop runs on Cloudflare Workers with a separate Neon database that holds only fictional data. No real payment, e-mail or SMS keys are configured, so nothing is charged or sent. Please do not enter real personal data.

The admin panel is not open to visitors. The admin features (products, orders and shipping, users, refunds, settings, reports, audit log) are shown in the [screenshots below](#admin-back-office) instead.

**Try the purchase flow**

1. Open a product, add it to the cart and go to checkout (as a guest, or after creating a customer account at `/account/register`).
2. Fill in the details and choose **MB WAY** (needs a Portuguese mobile number such as `912 345 678`), **Multibanco** or **card**. These are simulated providers: no money moves and no card details are asked for.
3. On the order page press **Simulate payment** (for card, you are taken to a stand-in payment page first). The order becomes **PAID** through the same code path as the real webhook, amount check included.

## Admin back office

Bilingual (PT / EN) like the shop. The screenshots use fictional orders and customers (`npm run db:demo-orders`).

**Dashboard**: orders to prepare, paid sales, orders by status, and which payment, e-mail and anti-bot keys are configured.

![Admin dashboard](docs/screenshots/admin-home.webp)

**Orders**: filter by status, search by number, name or e-mail, then open an order to update its status, add tracking or refund it.

![Orders list](docs/screenshots/admin-orders.webp)

**Products**: price, packed weight (drives shipping), optional stock tracking and whether it is on sale.

![Products](docs/screenshots/admin-products.webp)

**Users**: customer and staff accounts and their orders. An admin can never be created from the panel, nor can the last active admin be demoted.

![Users](docs/screenshots/admin-users.webp)

**Shipping**: weight brackets per zone and the general rules; changes only affect new orders.

![Shipping settings](docs/screenshots/admin-shipping.webp)

**Reports**: paid sales by month, totals by status, units sold and sales by delivery method.

![Reports](docs/screenshots/admin-reports.webp)

**Audit log**: every admin action, with who did it and what changed.

![Audit log](docs/screenshots/admin-audit.webp)

## Security notes

Server-side totals, HMAC-signed order links for guests, hashed passwords, per-account lockout in the database, security headers and a content-security policy in `next.config.ts`, rate limiting, and audit logging of admin actions.

## Run it locally

Requires Node 20.9+ and Docker (for PostgreSQL).

```bash
docker compose up -d          # PostgreSQL 16 on localhost:5434
cp .env.example .env          # set COOKIE_SECRET (openssl rand -base64 48) and ADMIN_PASSWORD
npm install                   # also runs prisma generate
npm run db:migrate
npm run db:seed               # 3 products, shipping rates, first admin
npm run dev                   # http://localhost:3100
npm test                      # uses TEST_DATABASE_URL, which it wipes
```

Set NEXT_PUBLIC_DEMO_MODE="true" to show a demo badge, block search engines and enable the simulated payment provider. Real payment providers, e-mail and SMS switch on only when their keys are set; with none (and no demo mode), orders are recorded and payment is arranged by hand. Use npm, not Bun (OpenNext switches to Bun when it finds `bun.lock`).

## Deploy a public demo (Cloudflare Workers + Neon)

All free tiers. Use test data only: leave every payment key empty. With demo mode on, checkout offers MB WAY, Multibanco and card, and a "Simulate payment" page confirms them through the same `markPaid` path the real webhook uses (amount checked), so nobody is charged.

1. **Database.** Create a free project at [neon.com](https://neon.com). Copy the connection string (and a second one without `-pooler` in the host, for backups if you want them).
2. **Cloudflare.** Create a free account, then `npx wrangler login`.
3. **Hyperdrive.** `npx wrangler hyperdrive create shop-db --connection-string="<DATABASE_URL>" --caching-disabled`, then paste the printed id over `<HYPERDRIVE_ID>` in `wrangler.jsonc`.
4. **KV (page cache).** `npx wrangler kv namespace create NEXT_INC_CACHE_KV`, then paste the id over `<KV_NAMESPACE_ID>`.
5. **Schema and seed.** From your machine: `DATABASE_URL="postgresql://…?sslmode=require" npm run db:setup` (asks for a demo admin email and password).
6. **Secrets.** `npx wrangler secret put COOKIE_SECRET` (use `openssl rand -base64 48`), `CRON_SECRET` (any long random string) and `APP_URL` (the demo address, `https://…`). Leave `RESEND_API_KEY`, `IFTHENPAY_*` and `TWILIO_*` unset. Set `TURNSTILE_SECRET` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` only if you create a Turnstile widget, and `TURNSTILE_HOSTNAMES` to the demo hostname.
7. **Demo mode.** Put `NEXT_PUBLIC_DEMO_MODE="true"` in `.env` (read at build time). It shows a "Demo" badge on every page, adds `noindex`, makes `robots.txt` disallow everything and turns on the simulated payments.
8. **Deploy.** `npm run deploy`. Wrangler prints a `*.workers.dev` address; open it and sign in at `/account/login` with the admin account.
9. **Optional: restrict access.** Put the demo behind [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) (free for a few users) and allow recruiters' emails, or share the address only on request.

Checks before sharing the link: the badge is visible, `/robots.txt` says `Disallow: /`, an order can be placed and "paid" with the simulated MB WAY, Multibanco and card, and `/admin` needs a sign-in. Use a throwaway admin password.

## Credits

Developed by [André Baptista](https://github.com/andrefb26).
