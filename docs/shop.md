# Shop: cart, checkout, payments, shipping, accounts and admin

A bilingual (PT/EN) shop built with Next.js 16 (Server Actions, Route Handlers), Prisma and PostgreSQL.
This is a sanitized public copy: the brand, contacts, legal identity, photos and press content are placeholders.

## Running it

Requires Node 20.9+ and PostgreSQL.

```bash
docker compose up -d          # PostgreSQL 16 on localhost:5434 (app and test databases)
cp .env.example .env          # set COOKIE_SECRET, ADMIN_PASSWORD
npm install                   # also runs prisma generate
npm run db:migrate            # apply migrations
npm run db:seed               # 3 products, shipping rates, first admin
npm run dev                   # http://localhost:3100
npm test                      # unit + integration (uses TEST_DATABASE_URL, which it wipes)
```

Sign in at `/account/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`; the admin panel is `/admin`.
`/admin` also lists what is configured and what is missing — it never shows secret values.

## Where things are

| Path | What |
|---|---|
| `prisma/schema.prisma`, `prisma/seed.ts` | Database model and seed |
| `src/lib/shop/` | Shared, client-safe: money/VAT, validation (phone, NIF, postal code), carriers, labels (PT/EN) |
| `src/lib/server/` | Server only: cart cookie, shipping, stock, order numbers, sessions, roles, audit |
| `src/lib/server/checkout.ts` | Checkout validation and order creation (one transaction) |
| `src/lib/server/payments/` | Ifthenpay adapters (MB WAY, Multibanco, card), shared core |
| `src/lib/server/notifications/` | Email + SMS/WhatsApp, texts in PT and EN |
| `src/app/api/webhooks/ifthenpay` | Payment confirmations — the only place that marks orders paid |
| `src/app/api/cron/cleanup` | Daily retention and freeing stock of expired unpaid orders |
| `src/app/{cart,checkout,order,withdrawal,account,admin}` | Pages |
| `src/app/terms`, `src/app/privacy` | The owner's terms of sale and privacy policy (PT + EN); the checkout links to them |
| `tests/` | Vitest: `unit/` (pure rules), `integration/` (database, webhooks) |

The product page cards are matched to database products by `slug`
(`src/app/product/page.tsx`). Price, stock and availability come from the
database and are edited in `/admin/products`; the card copy stays in the page.

## Rules that must not be broken

1. **Money is computed on the server**, from the database, in cents. The cart
   cookie only holds `{ slug: quantity }`.
2. **Only a verified webhook marks an order PAID**, and only if the amount
   matches the order total. The card return page never does.
3. **Stock, order number and order are one transaction.** Stock is reserved
   with a conditional update, so two buyers cannot get the last bottle.
4. **Notifications never throw** into checkout or webhooks; failures are
   recorded (`Notification` rows) and visible in the admin.
5. **An order id alone never grants access.** Guests use a link with an HMAC
   token of the order id (derived from `COOKIE_SECRET`); accounts see their own.
6. **Card data never touches this app** (ifthenpay's hosted card page, PCI SAQ-A).

## Payments

| Method | Provider | Flow |
|---|---|---|
| Card | Ifthenpay | Redirect to ifthenpay's card page (Visa, Mastercard); unpaid attempts expire after 1 h |
| MB WAY | Ifthenpay | Request on the customer's phone (Portuguese mobiles only) |
| Multibanco | Ifthenpay | Entity + reference shown on the order page and emailed |

A method appears only when its keys are set. With none, orders are recorded
and payment is arranged by hand.

**Ifthenpay callback** — ifthenpay activates it on request (helpdesk or email), once per method; send them exactly:
- MB WAY, Multibanco: `https://DOMAIN/api/webhooks/ifthenpay?key=[ANTI_PHISHING_KEY]&orderId=[ORDER_ID]&amount=[AMOUNT]&requestId=[REQUEST_ID]&reference=[REFERENCE]`
- Card: `https://DOMAIN/api/webhooks/ifthenpay?key=[ANTI_PHISHING_KEY]&id=[ORDER_ID]&amount=[AMOUNT]&payment_method=[PAYMENT_METHOD]`

Test keys: ifthenpay gives them on request (no public sandbox for MB WAY or cards).

Refunds are made in the ifthenpay backoffice (MB WAY, card) or by bank
transfer (Multibanco), then recorded in `/admin/orders/<id>` ("Registar reembolso").

## Shipping

Pickup at the mill (free) or carrier. Carrier cost = weight bracket for the zone,
plus a per-kg surcharge above the heaviest bracket, with an optional
free-shipping threshold per zone. All editable in `/admin/settings`.

Mainland Portugal only, at CTT Expresso's business prices. Madeira and Azores
postal codes (9000–9999) and other countries are refused at checkout, which
tells the customer to contact the mill; such orders are arranged by hand. The
database enum still has the MADEIRA, AZORES and EUROPE zones, unused.

Shipping an order (`/admin/orders/<id>`): choose the carrier, type the tracking
code, save — the order becomes SHIPPED and the customer gets the tracking link.
Carriers and tracking URLs: `src/lib/shop/carriers.ts`.

## Invoicing

By hand, for now. The shop issues no invoices: staff issue each one in the
invoicing program certified by the tax authority and email it to the customer
within 5 business days of the payment (CIVA, art. 36). The admin order page
shows the billing data and a "Marcar fatura como enviada" form that records the
invoice number in the audit log, so it is visible which orders still need one.

The `Invoice` table and the `INVOICE_ISSUED` event stay in the schema for a
future automatic integration; nothing writes them today.

## Roles

| Role | Can |
|---|---|
| ADMIN | Everything: products and prices, users, refunds, settings, reports, audit |
| STAFF | See all orders and change status / ship them |
| CUSTOMER | Profile, order history, pay a pending order |

The last active admin cannot be demoted, deactivated or deleted, and an admin
cannot demote themselves. Role/password changes sign the account out everywhere.

## Production checklist

Database, once, on an empty production database (asks for the admin email
and password; safe to run again):

```bash
DATABASE_URL="postgresql://…?sslmode=require" npm run db:setup
```

Run it again after merging a change that adds a migration. Never copy a
development database to production: it holds test orders and accounts.

- `NODE_ENV=production`, `APP_URL=https://…`, a random `COOKIE_SECRET`.
- `npm run db:migrate` on deploy (`prisma migrate deploy`).
- Resend configured (`RESEND_API_KEY`, `EMAIL_FROM`) (password reset and order emails need it).
- Ifthenpay keys (MB WAY, Multibanco, card) + anti-phishing key + callbacks activated by ifthenpay.
- Staff know the invoice routine (the invoicing program + email); `VAT_PERCENT` confirmed (6% mainland olive oil).
- Call `/api/cron/cleanup` daily with `Authorization: Bearer $CRON_SECRET`
  (the Cloudflare Cron Trigger in `wrangler.jsonc` does this through `worker.ts`).
- Daily database backups (see "Database backups").
- Resolve every `TODO(owner)` in `src/app/terms` and `src/app/privacy`, and check the business data in
  `src/lib/shop/business.ts`; bump `TERMS_VERSION` whenever the terms change.
- Confirm product prices and **packed weights** (they drive shipping) in `/admin/products`.
- The in-memory rate limiter is per server instance; on serverless hosts it is
  only a brake. The per-account login lockout is in the database and always holds.

## Database backups

A daily `pg_dump` run by a scheduled GitHub Actions workflow (kept 30 days as an artifact) is used in production. It is not included in this public copy, because it needs a private repository and a database secret.
