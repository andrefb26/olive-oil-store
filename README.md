# Olive oil shop (sanitized demo)

A bilingual (Portuguese / English) online shop for a small olive-oil mill, built with **Next.js 16**, **Prisma** and **PostgreSQL**, and deployed on **Cloudflare Workers** through OpenNext.

> **This is a sanitized public copy of a real project.** The brand ("Lagar do Vale Verde"), people, address, tax number, phone, e-mail, domain, photos, press mentions and testimonials are fictional placeholders. No secrets, customer data or production resource ids are included. Pages marked "demo" contain stand-in content.

## What it does

- Catalogue, cart and checkout with server-side pricing (money in cents, VAT, shipping by weight bracket and zone)
- Payments through Ifthenpay: MB WAY, Multibanco and card (hosted page, so card data never touches the app)
- Orders become **PAID** only through a verified webhook whose amount matches the order total
- Stock is reserved in the same transaction as the order, with a conditional update so two buyers cannot take the last bottle
- Accounts with e-mail verification, password reset, login lockout and signed sessions; roles `ADMIN`, `STAFF`, `CUSTOMER`
- Admin panel: products, orders and shipping, users, refunds, settings, reports and an audit log
- Right-of-withdrawal flow, terms and privacy pages (PT + EN), cookie consent
- Notifications by e-mail (Resend) and optional SMS/WhatsApp (Twilio); failures never block checkout
- Cloudflare Turnstile on login, sign-up, password reset and the contact form
- Vitest unit and integration tests (rules, validation, webhooks, retries, roles, cleanup)

More detail, including the rules the code must never break, is in [`docs/shop.md`](docs/shop.md).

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

Payment providers, e-mail and SMS switch on only when their keys are set; with none, orders are recorded and payment is arranged by hand. Use npm, not Bun (OpenNext switches to Bun when it finds `bun.lock`).

## Deploy (Cloudflare Workers)

Settings are in `wrangler.jsonc`; the ids in it are placeholders (`<HYPERDRIVE_ID>`, `<KV_NAMESPACE_ID>`). Create a Hyperdrive config and a KV namespace, set the secrets with `npx wrangler secret put`, then `npm run deploy`.

## Credits

This codebase was originally developed in a private repository. Add contributor credits here before sharing the repo widely.
