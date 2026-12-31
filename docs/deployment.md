# Production Deployment Guide

From this repository to a live **autoparts.co.zm** — on a VPS, dedicated server or a
Node-capable shared host (e.g. imbra hosting).

## 1. Prerequisites

- Ubuntu 22.04+ (or any Node host), **Node.js 20/22+**, npm
- **PostgreSQL 14+** (managed or self-hosted)
- A reverse proxy (Nginx/Caddy) with TLS (Let's Encrypt) on autoparts.co.zm
- Object storage bucket (S3/R2) for product images in production
- A **Resend** account (transactional email) and optionally an SMS provider

## 2. Database — switch to PostgreSQL

1. Edit `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. Set `DATABASE_URL="postgresql://user:pass@host:5432/autoparts?sslmode=require"`.
3. Apply schema: `npx prisma db push` (or generate migrations with `npx prisma migrate dev`
   and deploy with `npx prisma migrate deploy`).
4. Seed **reference data only** (geography, vehicle makes, categories, plans, CMS pages —
   no demo users/listings):
   ```bash
   npm run db:seed:ref
   ```
   The full seed (`npm run db:seed`) additionally creates demo accounts, listings, RFQs and
   payments — all flagged `isDemo = true` — useful for staging, never for production.

## 3. Environment

```bash
NODE_ENV=production
DATABASE_URL=postgresql://...
AUTH_SECRET=<openssl rand -hex 32>         # session signing
APP_ENCRYPTION_KEY=<openssl rand -hex 32>  # encrypts provider API keys stored in DB
NEXT_PUBLIC_SITE_URL=https://autoparts.co.zm
NEXT_PUBLIC_SITE_NAME=Autoparts.co.zm
SETUP_TOKEN=<one-time bootstrap token>     # REMOVE after creating the super-admin
CRON_SECRET=<openssl rand -hex 16>         # for POST /api/cron/tick if you cron externally

# email delivery (platform picks Resend when RESEND_API_KEY is set)
EMAIL_PROVIDER=auto
RESEND_API_KEY=
SMTP_FROM="Autoparts.co.zm <noreply@autoparts.co.zm>"

# payment provider webhooks (keys themselves are entered encrypted in Admin → Payments)
FLUTTERWAVE_SECRET_HASH=
ZYNLEPAY_WEBHOOK_SECRET=
# DPO Pay (Zambia) push hardening (optional): when set, pushes must carry
# an X-DPO-Signature header (HMAC-SHA256 of the normalised body, or the
# direct secret). Company token + service type are entered in
# Admin → Payments → Providers; the DPO dashboard push URL must point to
# https://autoparts.co.zm/api/webhooks/dpo
DPO_WEBHOOK_SECRET=

# uploads
UPLOAD_DRIVER=local                        # switch to a bucket driver when available
```

Never commit secrets. Keep `DEV_SHOW_OTP` unset in production.

## 4. Build and run

```bash
npm ci
npm run build
npm start          # serves on 0.0.0.0:3000 — put Nginx/Caddy in front with TLS
```

> Note: `output: "standalone"` is intentionally disabled — Next 15.5's standalone
> manifest is incompatible with this project's route-group layout. Run the full
> app with `npm start` (or PM2/systemd) instead.

Ready-made process configs live in the repo:

- **PM2 (Imbra Node hosting, VPS)**: `ecosystem.config.cjs` —
  `pm2 start ecosystem.config.cjs --env production && pm2 save`
- **Nginx**: `deploy/nginx-autoparts.conf` — caching, upload size, rate limits,
  websocket-safe proxying. Copy to `/etc/nginx/sites-available/`, symlink, then
  `certbot --nginx -d autoparts.co.zm` for TLS.

### VPS (systemd)

```ini
# /etc/systemd/system/autoparts.service
[Unit]
Description=Autoparts.co.zm
After=network.target postgresql.service

[Service]
WorkingDirectory=/srv/autoparts
EnvironmentFile=/srv/autoparts/.env
ExecStart=/usr/bin/npm start
Restart=always
User=autoparts

[Install]
WantedBy=multi-user.target
```

### imbra-style Node hosting / cPanel "Setup Node.js App"

1. Upload the project (or pull from git) into the app directory.
2. Node version 20+, application startup file: `node_modules/next/dist/bin/next` with
   arguments `start -p PORT` — or run `npm run build && npm start` from the panel.
3. Set every variable from §3 in the panel's environment editor.
4. Point the domain's document root at the reverse proxy the host provides; ensure the
   proxy passes `Host` and `X-Forwarded-Proto` headers and allows up to 12 MB request
   bodies (image uploads).

### Nginx reverse proxy (either hosting type)

Forward 80/443 → 3000, set `client_max_body_size 12m`, enable gzip/brotli, and cache
`/_next/static` aggressively. HSTS is already sent by the app; enforce TLS redirect at
the proxy too.

## 5. First-boot setup

1. Visit `https://autoparts.co.zm/admin/setup`, enter `SETUP_TOKEN`, create the super-admin.
2. **Remove `SETUP_TOKEN`** from the environment and restart.
3. Log in at `/admin` → **Monetization → Platform settings**: replace the placeholder
   manual-payment instructions with your real MTN/Airtel/bank details; review every plan
   price (pricing page and dashboard hints read plans from the DB automatically).
4. Add staff accounts (Admins with appropriate `adminRole`).
5. **Email**: set `RESEND_API_KEY` (or `EMAIL_PROVIDER`) and verify a template from
   Admin → Emails → System tests. Without a key the built-in sandbox simulator queues
   and renders messages without sending.
6. **Payments**: enter provider credentials in Admin → Payments → Settings (stored
   encrypted with `APP_ENCRYPTION_KEY`). Webhook endpoints:
   - Flutterwave: `https://autoparts.co.zm/api/webhooks/flutterwave` (verifies `verif-hash`)
   - ZynlePay: `https://autoparts.co.zm/api/webhooks/zynlepay`
   Verify the full lifecycle in staging with the sandbox simulator; a scripted end-to-end
   check is included: `npm run test:payments` (initiate → idempotency → approve/decline →
   terminal-state immutability → no double charge).
7. Confirm the background queue is running: the node process self-starts the email/payment
   worker on boot; the health of ticks is logged with the `[autoparts]` prefix. If you
   prefer external cron, `POST /api/cron/tick` with header `x-cron-secret: $CRON_SECRET`.
8. **Monitoring**: point PM2 / uptime monitors / hosting healthchecks at
   `GET /health` — returns `200 {"status":"ok","db":"up"}` when the app and
   database respond, `503 {"status":"degraded","db":"down"}` when the DB is
   unreachable. It is not disallowed in robots.txt and requires no auth.

## 6. Uploads / image storage

Development stores images in `public/uploads` (served by Next). In production prefer a
bucket + CDN: implement the `UPLOAD_DRIVER=object` path (S3-compatible client) in
`src/app/api/upload/route.ts` and store the returned URL on the model — the rest of the
platform is storage-agnostic (it persists URLs).

## 7. Backups and operations

- **Database**: nightly `pg_dump` to off-site storage; retain 30 days. Test restores quarterly.
- **Uploads**: bucket versioning + lifecycle rules.
- **Monitoring**: process manager restarts + uptime check on `/` and `/robots.txt`;
  application errors surface in the platform audit logs and Next.js logs.
- **Logs**: ship stdout to your log service; the audit log is the business-critical trail.

## 8. Ongoing security checklist

- [x] Security headers set by the app (nosniff, SAMEORIGIN, Referrer-Policy,
      Permissions-Policy, HSTS) — verify at securityheaders.com after launch
- [ ] `AUTH_SECRET` / `APP_ENCRYPTION_KEY` unique per environment; rotate on staff changes
- [ ] `SETUP_TOKEN` removed after bootstrap
- [ ] TLS enforced at the proxy; app already sends HSTS
- [ ] PostgreSQL reachable only privately; least-privilege DB user
- [ ] Regular `npm audit` / dependency updates
- [ ] Admin staff use individual accounts (audit trail) with least-privilege roles
- [ ] Verify manual payments only against your own MoMo/bank records
- [ ] Watch Admin → Reviews & reports daily during launch period

## 9. SEO checklist

- `NEXT_PUBLIC_SITE_URL` **must** be set — it drives metadataBase, canonical URLs,
  `sitemap.xml`, `robots.txt`, JSON-LD and every email/payment link.
- Dynamic `sitemap.xml` covers listings, categories, makes, stores, yards, mechanics,
  garages, CMS and blog pages; `robots.txt` blocks admin/dashboard/API and paginated URLs.
- Structured data ships site-wide (Organization, WebSite + SearchAction) plus per-page
  Product (listings), Article (blog), BreadcrumbList (make pages) and LocalBusiness
  JSON-LD (breaking yards → AutoPartsStore, mechanics/garages → AutoRepair).
- Open Graph uses the branded `/og-cover.jpg` (1200×630); brand placeholder
  `/placeholder-part.png` replaces any listing without photos.
- After launch: submit `https://autoparts.co.zm/sitemap.xml` in Google Search Console.

## 9b. PWA / mobile app experience

- `manifest.json` (standalone, maskable icons, app shortcuts), `sw.js` (cache-first
  static shell, network-first data), iOS splash screens in `/splash` +
  `apple-touch-icon`.
- Mobile chrome: bottom tab bar (hidden on dashboard/admin/listing pages), compact
  header, sticky listing action bar with bottom-sheet contact/offer forms,
  `viewport-fit=cover` + safe-area insets, 16px inputs (no iOS zoom).
- Install prompt: Android shows a native install button (beforeinstallprompt);
  iOS shows the Add-to-Home-Screen tip. When installed: standalone display, dark
  status bar, no pull-to-refresh.

## 10. Search scale-up path

Search runs on PostgreSQL/SQLite `LIKE` queries via `src/lib/search.ts` with a stable interface.
At high volume, point that module at Meilisearch or Typesense (products, categories, makes, towns
are already indexed in `suggest()`); call sites do not change.

## 11. Native apps later

The platform is a mobile-first PWA today (manifest + service worker + install prompt). All data
flows through server actions today; when you build native apps, expose the same operations as REST
routes under `/api` and reuse the service layer (`src/lib/*`) unchanged.
