# Online Store for a Portuguese Olive Oil Mill

A full e-commerce platform for a small Portuguese olive oil producer. It has content pages, a product catalogue, cart and checkout with three payment methods, customer accounts, guest orders, invoicing, email/SMS notifications, and a management dashboard for staff.

Designed and built by André Baptista ([@andrefb26](https://github.com/andrefb26)), 2026, for a real client. This public copy is **anonymised**: the business is called *Lagar Exemplo* and every name, place, domain and contact detail is fictional. The production version is kept private and is in development, with payments running in test mode.

> No real customer data, business data or credentials are part of this repository. The product images are placeholders.

## Highlights

- **Payments:** card (Stripe Checkout), plus MB WAY and Multibanco references (Ifthenpay), the two most used methods in Portugal. Each provider sits behind a small adapter, so adding a method doesn't touch the checkout, views or webhooks.
- **Payment correctness:**
  1. The amount charged always comes from the stored order, never from the cart or the form.
  2. An order is only marked **paid** by an authenticated, idempotent webhook, after checking that the amount received matches the order total.
- **Shipping:** in-store pickup or carrier delivery, priced by weight band and destination zone (mainland, Madeira, Azores) derived from the postcode. Rates are editable in the dashboard.
- **Stock:** atomic reservation (`UPDATE … WHERE stock >= qty`), so two buyers can never get the last bottle.
- **Invoicing:** InvoiceXpress integration (certified invoicing software, as Portuguese tax law requires), with a local PDF fallback.
- **Notifications:** transactional email (Nodemailer) and SMS/WhatsApp (Twilio).
- **Roles:**
  - **admin:** everything;
  - **worker:** orders and delivery, but not prices or users;
  - **customer.**

  It's impossible to lock yourself out by demoting or deleting the last admin.
- **Audit log** of every dashboard operation, and a **data-retention** script.

## Security

| Measure | Implementation |
|---|---|
| Transport | HTTPS enforced, HSTS with preload |
| Content Security Policy | no `unsafe-inline` scripts or handlers (Helmet) |
| Sessions | opaque tokens stored only as SHA-256 hashes; signed `HttpOnly`, `SameSite=Lax`, `__Host-` cookies; session fixation prevented; sessions revoked on role/password change |
| CSRF | double-submit token on every state-changing request |
| Input validation | zod schemas, and handlers only see validated data |
| Access control | role-based, enforced on pages *and* API (the UI only hides options) |
| Passwords | bcrypt (cost 12), minimum 10 characters |
| Brute force | global and per-route rate limiting; account lock after 10 failures in 15 minutes |
| Webhooks | signature verification, idempotency table, constant-time key comparison |
| Guest access | only via SHA-256 hashed tokens, never by email alone |
| Privacy (GDPR) | only strictly necessary cookies (no analytics); logs never contain personal data or request bodies |
| Card data | never touches this code (Stripe-hosted checkout), keeping it out of PCI-DSS scope |

## Architecture

```
Eleventy (11ty) ──► static content pages + assets (_site/)
                          │ shared Nunjucks templates
Express app ──────────────┴──► shop, cart, checkout, account, dashboard, JSON API
   ├── middleware/   HTTPS, authentication/RBAC, CSRF, validation
   ├── rotas/        routes (shop, checkout, account, dashboard, webhooks)
   ├── lib/          payments, invoicing, notifications, shipping, stock, sessions…
   └── prisma/       data model (15 models) and migrations (SQLite in dev, PostgreSQL-ready)
```

## Testing

**163 automated tests** (Node's built-in test runner) covering checkout, payments and both webhooks, shipping, stock, invoicing, order numbering, permissions, guest orders, input validation and security.

```bash
npm install
cp .env.example .env    # adjust values; every external service is optional in development
npm run setup           # migrations + Prisma client + seed + build
npm run dev             # http://localhost:3000
npm test
```

Without provider keys, each payment method simply doesn't appear, and emails and SMS are written to the console. The whole test suite runs without any external account.

## Technologies

Node.js · Express · Prisma (SQLite / PostgreSQL) · Eleventy · Nunjucks · Stripe · Ifthenpay · InvoiceXpress · Twilio · Nodemailer · zod · Helmet · bcrypt

The full operations guide (deployment with Nginx, environment variables, provider setup) is in Portuguese in [`docs/README.pt.md`](docs/README.pt.md).
