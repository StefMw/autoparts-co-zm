# Autoparts.co.zm — Zambia's Automotive Marketplace

A production-grade, commercial automotive marketplace for Zambia: spare-parts classifieds, a
parts-finder (RFQ) network, breaking-yard inventory management, mechanic/garage bookings, a fleet
maintenance marketplace, an advertising network and a full monetization engine — controlled end-to-end
from an admin panel, with no code deployments needed for pricing or business-rule changes.

Mobile-first PWA. Currency: Zambian Kwacha (ZMW). Language: English. Time zone: Africa/Lusaka.

---

## Feature map

| Area | What's included |
| --- | --- |
| **Marketplace** | Listings with photos, condition + genuine/aftermarket attributes, part/OEM numbers, stock, delivery/collection, vehicle fitment, expiry & renewal, boosts, offers, favourites, saved searches with alerts |
| **Vehicle compatibility** | Preloaded makes/models/engines (Toyota, Nissan, Mitsubishi, Honda, Mazda, Subaru, Isuzu, Suzuki, Ford, Mercedes-Benz, BMW, VW, Audi, Hyundai, Kia, Chevrolet, Land Rover, Jeep, Lexus, Renault, Peugeot, Volvo, Hino, Fuso, UD, Tata and more), buyer "My vehicles" garage, search by make → model → year → engine |
| **Parts-finder network** | "Request a Part": one request → distributed to relevant sellers & breaking yards → quotations compared by price/condition/lead time; suppliers spend lead credits beyond their plan's monthly free quota |
| **Fleet marketplace** | Company accounts (transport, mining, construction, logistics…), bulk parts & service requests, quotation comparison, award workflow |
| **Breaking yards** | Donor-vehicle registry with a 27-item parts checklist, per-part pricing/state/quantity tracking, publish any part as a marketplace listing, yard catalogue pages |
| **Mechanics & garages** | Professional profiles, services catalogue (fixed/from/quote pricing), weekly availability, booking workflow (request → accept/quote → complete → review), mobile mechanics, commissions |
| **Monetization** | Subscriptions (seller/mechanic/garage plans), listing boosts & homepage features, lead-credit packs, premium storefronts, verification applications, advertising campaigns, booking commissions — every price editable in Admin |
| **Payments** | Provider abstraction: Manual (MoMo/bank reference + admin verification) and Flutterwave (cards/MoMo, live only when API keys set). Server-side verification only — a browser message never activates a paid service |
| **Admin** | Overview KPIs, users, listing moderation, verification queue, payment verification & refunds, plans/promotions/lead packs editors, platform settings, ad campaign review, categories/geo/vehicle management, CMS & homepage sections, reviews/reports, audit log, message log |
| **Trust & safety** | Reviews with verified-booking flag and seller replies, reporting system, manual verification, audit trail, suspension/ban, prohibited-items policy |
| **Platform** | Mobile-first PWA (manifest, service worker, installable), SEO (metadata, sitemap, robots, structured data), notifications, on-platform messaging with attachments, email/SMS adapters (queued until providers configured), referral tracking, role-based access with 8 admin roles |

## Tech stack

- **Next.js 15** (App Router, server components, server actions) + **TypeScript**
- **Prisma ORM** — SQLite for zero-config development; PostgreSQL for production (switch one line)
- **Tailwind CSS** design system (custom `ui.tsx` primitives), **Lucide** icons
- **jose** JWT sessions (httpOnly cookie) + **bcrypt** password hashing
- Image uploads stored under `public/uploads` (local driver; object storage in production)

## Quick start (development)

```bash
npm install
cp .env.example .env            # then edit values
npm run db:push                 # create schema
npm run db:seed                 # geography, vehicles, categories, plans, CMS, demo content
npm run dev                     # http://localhost:3000
```

The seed is idempotent and clearly flags demo data (`isDemo = true`).

### Demo accounts (password `Demo#Pass2026!`)

| Role | Email |
| --- | --- |
| Admin (super) | `admin@autoparts.co.zm` |
| Seller (Premium Dealer) | `sales@abcmotors.co.zm` |
| Seller (free) | `john.parts@gmail.com` |
| Breaking yard | `yard@luanglayards.co.zm` |
| Mechanic | `david.mech@gmail.com` |
| Garage | `service@kasarani.co.zm` |
| Fleet company | `fleet@zamtrans.co.zm` |
| Buyer | `buyer@autoparts.co.zm` |

> For production, create the real super-admin at **`/admin/setup`** (requires `SETUP_TOKEN` in the
> environment, available only until the first super-admin exists), then **remove `SETUP_TOKEN`**.

## Environment variables

See `.env.example`. Key values:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite path in dev (`file:./dev.db`), PostgreSQL URL in production |
| `AUTH_SECRET` | Session signing secret — **set a strong random value in production** |
| `SETUP_TOKEN` | Enables `/admin/setup` bootstrap (remove after creating the super-admin) |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL used for SEO, sitemap, payment callbacks |
| `DEV_SHOW_OTP` | Shows email-verification codes in the UI (dev only — **never in production**) |
| `FLUTTERWAVE_PUBLIC_KEY` / `FLUTTERWAVE_SECRET_KEY` / `FLUTTERWAVE_SECRET_HASH` | Card/MoMo checkout + webhook signature verification (optional) |
| `SMTP_HOST` | Email delivery (messages stay QUEUED in the message log until configured) |
| `SMS_API_KEY` | SMS delivery via the adapter in `src/lib/notify.ts` |
| `UPLOAD_DRIVER` | `local` in dev; object storage driver in production |

## Database

- Schema: `prisma/schema.prisma` (60 models: users/roles, profiles, geo hierarchy, vehicle catalogue,
  categories, products & compatibility, donor vehicles/parts, services/bookings, RFQ/quotations,
  subscriptions/promotions/leads, ads, payments/refunds/commissions, CMS, audit…).
- Dev: SQLite (`prisma/dev.db`). Production: change `provider = "postgresql"` in `schema.prisma`
  and set a PostgreSQL `DATABASE_URL` (see `docs/deployment.md`). The schema avoids
  SQLite-only features and is written for PostgreSQL-grade volume indexing.
- Reference data lives in `prisma/data/` — `geo.ts` (10 provinces, districts, 100+ towns with
  aliases & coordinates, townships), `vehicles.ts` (makes/models/engines), `categories.ts`,
  `monetization.ts` (plans, boost prices, lead packs, ad placements, platform settings).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:push` | Push schema to the database |
| `npm run db:seed` | Seed reference + demo data (idempotent) |
| `npm run db:reset` | Reset database and re-seed |
| `node scripts/create-superadmin.mjs <name> <email> <password>` | Bootstrap a super-admin from the CLI |
| `node scripts/mint-session.mjs <email>` | Dev-only helper: print a session cookie for testing |

## Documentation

- `docs/admin-guide.md` — running the platform: moderation, verification, payments, pricing, ads, CMS
- `docs/seller-guide.md` — onboarding for sellers, yards, mechanics, garages and fleet companies
- `docs/deployment.md` — production deployment, PostgreSQL, payments, email/SMS, backups, security

## Security notes

- Paid services activate **only** after `Payment.status = COMPLETED` (admin verification or verified
  provider webhook). Payment initiation is idempotent.
- All admin mutations are permission-checked per admin role and written to the immutable audit log.
- Passwords are bcrypt-hashed; sessions are signed JWTs in httpOnly cookies; uploads are type/size
  validated; dashboards enforce ownership on every mutation.
- The platform is a marketplace: it does not take ownership of goods or guarantee direct
  buyer↔seller payments (see `/p/terms`, `/p/buyer-guidelines`).
