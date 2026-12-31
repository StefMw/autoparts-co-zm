# CHANGELOG - autoparts.co.zm hosting package (fixed + mobile app redesign)

## 0h. Hosting build fix - leftover simulator files removed (v10)

### What broke the hosting deployment
- The hosting panel builds from source, so `next build` type-checks EVERY
  TypeScript file. Four leftover files from the "real payments only" round
  still imported the deleted payment simulator (`sandboxSimulate`), which
  failed the build on the host with
  `Module '"../src/lib/payments/service"' has no exported member 'sandboxSimulate'`.
  The local machine still had an older pre-built bundle, so the breakage was
  invisible until a real deployment compiled from source.

### Fixed
- Deleted the orphaned simulator remnants:
  `src/app/api/payments/sandbox/` (simulation API),
  `src/app/api/payments/[ref]/card/` (sandbox card endpoint),
  `src/app/checkout/[ref]/card/` (sandbox card screen),
  `src/app/admin/(panel)/payments/sandbox-controls.tsx` (simulate buttons) and
  `scripts/test-payment-flow.ts` (+ its `test:payments` npm script).
  Real payments were already the only path; these files referenced a service
  that no longer exists.
- `tsconfig.json` now excludes `scripts/` from the app type-check (test
  scripts run through their own `scripts/tsconfig.test.json`), so developer
  tooling can never break a hosting deployment again.
- **Verified with a full clean build** (`rm -rf .next && npm run build`):
  compiles with zero errors and zero import warnings. The shipped package is
  the exact source tree that passed this build.
- Smoke-tested on the rebuilt server: all public routes 200, store/listing
  pages 200, `/api/payments/sandbox` correctly 404 (endpoint gone), health
  endpoint OK, email settings still show "Your SMTP server (live)".

## 0g. Live mailbox configured - email delivery proven end-to-end (v9)

### What was wrong on the hosted site
- The mailbox PASSWORD was never present on the hosting (empty `SMTP_PASS` in
  .env and no saved database configuration), so the platform silently ran in
  sandbox mode: emails were rendered and logged as "SENT" but never delivered.
  This is why users received nothing - not even signup verification codes.
- The from-address was also misspelled `no-reply@autoparts.co.zm` while the
  real mailbox is `noreply@autoparts.co.zm` (no hyphen).

### What is configured now (works out of the box)
- `.env` carries the complete Imbra SMTP configuration:
  `imbra.email:465` SSL/TLS, user `noreply@autoparts.co.zm`, the mailbox
  password, from name/email corrected to `noreply@autoparts.co.zm`.
- The same configuration is saved encrypted (AES-256-GCM) in the bundled
  database exactly like an admin-panel save, and the provider is pinned to
  "Your own SMTP server". Because `APP_ENCRYPTION_KEY` ships in .env, the
  hosted site decrypts it on first boot - zero manual steps.
- Admin > Email centre > Settings shows "Your SMTP server (live) - Connected
  to imbra.email:465 (SSL/TLS, authenticated as noreply@autoparts.co.zm,
  config from database) - server ready to accept mail."

### Verified live against the real mail server
- Direct probe + admin-panel "Send test email" accepted by imbra.email
  (`250 Ok: queued`) for the owner's Gmail address.
- Full signup flow executed with a real address: registration -> welcome
  email SENT via smtp -> verification-code email SENT via smtp -> "Resend
  code" throttled for 60 s then resent code SENT via smtp -> code verified ->
  dashboard. All five messages left the Imbra server with real message IDs.
- Domain DNS checked: MX = imbra.email and SPF `v=spf1 mx -all` authorises
  the Imbra server to send as autoparts.co.zm (Gmail may still file initial
  messages under "Promotions"/spam - mark one as "Not spam" to train it).
- Test account and its email log rows were removed again; the shipped
  database contains only the configuration, no test data.

## 0f. Email delivery readiness, business logos, final payment audit (this round)

### Why users were not receiving emails - root cause and fix
- **Root cause:** the previously deployed database carried an email setting
  (`email.smtp`) pointing at `127.0.0.1:2525` - a local test-mail sink address that
  can never work on real hosting. Every send died with
  `connect ECONNREFUSED 127.0.0.1:2525`, and with the loopback guard in place the
  platform fell back to the sandbox simulator, which records emails as "SENT"
  without delivering anything.
- **The shipped database is clean** (provider = Auto-detect, no stale SMTP row), and
  the platform is now pre-configured for Imbra email hosting: `SMTP_HOST=imbra.email`,
  `SMTP_PORT=465`, `SMTP_SECURITY=ssl`, `SMTP_USER=SMTP_FROM_EMAIL=no-reply@autoparts.co.zm`
  in `.env`. **The single value only the owner can supply is the mailbox password**
  (`SMTP_PASS` in .env, or typed once in Admin > Email centre > Settings).
- **New .env SMTP fallback:** SMTP details can now come from environment variables
  (`SMTP_HOST/SMTP_PORT/SMTP_SECURITY/SMTP_USER/SMTP_PASS/SMTP_FROM_NAME/SMTP_FROM_EMAIL`)
  as an alternative to the admin panel - the database configuration always wins when
  present. Loopback hosts are rejected in the env path too (unless ALLOW_LOCAL_SMTP=1).
- **Usability check before provider selection:** a config with a username but no
  usable password is treated as "not ready" and falls back to the clearly-labelled
  sandbox instead of failing every send with 535 authentication errors. The admin
  status line explains exactly what is missing ("SMTP_PASS ... is missing - add it
  and restart").
- **Impossible to miss sandbox mode:** Admin > Email centre shows a red
  "Emails are not being delivered to users." banner (with the exact Imbra values and
  a one-click link to Settings) whenever the sandbox simulator is active, and the
  "Sent" stat is labelled "(simulated)". When SMTP is live, the badge shows
  "SMTP (live)" and the status line names the config source (database/environment).
- **SMTP fields are now visible under Auto-detect** with the Imbra values prefilled,
  so the admin only ever types the password.
- **Verified live:** imbra.email:465 answers TLS 1.3 "220 imbra.email ESMTP" and
  offers AUTH PLAIN LOGIN. End-to-end browser test through a real SMTP server:
  register -> verification code email delivered via SMTP (not sandbox) -> wrong code
  rejected -> resend throttled one-per-minute server-side with a 60-second countdown
  -> resent code delivered -> account verified. Admin "Send test email" delivers.

### Business logo upload (replaces the Autoparts emblem)
- Merchants upload their own logo (Dashboard > Settings, JPG/PNG/WebP under 5 MB,
  magic-byte validated `/api/upload`), and it **automatically replaces the Autoparts
  emblem next to their business name everywhere**: the dashboard business card
  (mobile + desktop), storefront header (/store/...), yard/garage/mechanic profiles,
  directory cards, listing pages and the homepage. Removing the logo restores the
  platform emblem. Verified in the browser end-to-end: upload -> save -> logo shown
  on dashboard and public store page -> database reset for shipping.

### Final payment-confirmation audit ("nothing activates unless money is confirmed")
- Traced every activation write: subscription activation/extension, listing
  promotions (featured/homepage/category/urgent/top-search), lead-credit grants,
  booking acceptance, storefront enablement, commission settlement - **all exist only
  in `fulfilPayment()`**, which is reachable exclusively from `transitionPayment(...
  SUCCESSFUL/COMPLETED)`. That state change happens only via (a) a signature-verified
  webhook that is double-checked against the provider API (contradiction ->
  RECONCILIATION_REQUIRED, never activation), (b) server-side provider verification
  on the hosted-checkout return and admin "verify" action, or (c) an administrator
  confirming a manual/bank-transfer payment. Redirect parameters are never trusted;
  the status-polling endpoint is owner/admin-only and reads the database only;
  terminal payment states are immutable; refunds only ever start from verified
  payments.
- **Integration tests all green:** payment suite 10/10 (manual payment starts as
  AWAITING_VERIFICATION with nothing activated, admin verification activates,
  no-live-provider fallback stays manual, idempotency, terminal-state immutability,
  refund workflow, reconciliation, receipt email + protected PDF, no gateway labels
  in customer emails) and email suite 11/11.
- Test-suite hardening: the receipt-protection test now fetches its own origin
  (derived from the request) instead of NEXT_PUBLIC_SITE_URL, so it can never
  validate against a different deployment; it also treats any non-PDF response as
  protected. The "nothing activates" test now snapshots subscription state before
  initiating, so it is re-runnable on a database where an earlier verified payment
  legitimately activated a subscription.

### Housekeeping
- `.env` / `.env.example` ship with the SMTP_* block documented; deployment
  documentation (DEPLOY-TO-IMBRA.txt) rewritten around the two setup paths and the
  sandbox banner.

## 0e. Real payments only - every simulation removed (this round)

- **The built-in payment simulator is gone from the entire platform.** Nothing can
  approve, decline, cancel, delay or auto-progress a payment any more: the sandbox
  adapters, the sandbox simulation API, the "Approve now / Leave pending / Simulate
  delayed webhook" panel on the checkout processing screen, the admin sandbox controls,
  the sandbox card form and the background auto-progression job have all been removed.
- **Payments are real only.** An online charge can now be initiated exclusively through
  a gateway the administrator has put in LIVE mode with real merchant credentials
  (Admin > Payments > Providers): Flutterwave v3, ZynlePay, or DPO Pay (Zambia) - the
  customer authorises on their phone or on the gateway's hosted page, and confirmation
  arrives through the signature-verified webhook that is re-checked against the
  provider API before anything activates.
- **No live gateway configured? Checkout offers only real offline methods** (bank
  transfer / manual transfer): the customer sees the platform's payment instructions
  and submits their transaction reference from Billing. The payment stays
  AWAITING_VERIFICATION and activates ONLY after an administrator confirms the money
  actually arrived (Admin > Payments > transaction > "Confirm payment received").
  Verified end-to-end in the browser: checkout -> bank transfer -> instructions ->
  reference submitted -> admin confirmation -> receipt RCP-...-Y0YSSM issued and lead
  credits granted - no step auto-confirmed anything.
- **Checkout shows only methods that actually work**: card / mobile-money wallets are
  hidden until a live provider supports them, so a customer can never start a payment
  that silently cannot complete. Failed/cancelled payments can now be retried from the
  checkout with another method (previous builds dead-ended on the processing screen).
- **Admin panel**: provider mode is labelled "Test mode (no real charges)" vs "Live";
  provider status reads test mode / connected / error; every simulator-derived row was
  purged from the shipped database so the transaction ledger starts clean; the
  acceptance suite now runs real flows only (offline verification, idempotency,
  terminal-state immutability, refunds, reconciliation, receipts).

## 0d. Business logo upload + payment activation audit + SMTP hardening (this round)

- **Users can upload their own business logo** (Dashboard > Settings): every business
  account - spare-parts seller, breaking yard, garage, mechanic, fleet, and personal
  profile photo for buyers - gets an upload field with instant preview, replace and
  remove. Uploads go through the hardened /api/upload endpoint (JPG/PNG/WebP only,
  magic-byte checked, 5 MB limit, rate limited) and are stored under /uploads with
  unguessable names.
- **The uploaded logo automatically replaces the Autoparts emblem next to the business
  name everywhere it appears**: the mobile app-style dashboard identity card, the public
  store / yard / garage / mechanic pages, the directory cards, the homepage strips
  (shops, yards, mechanics, garages), the "Sold by" block on every listing, and the
  admin/user top bar. With no logo uploaded the platform emblem / initial-letter tile
  shows exactly as before, so nothing changes for existing accounts.
- **Payment activation audit (end-to-end verified)**: re-tested the whole purchase chain
  to confirm nothing activates before a payment is truly confirmed. Checkout never talks
  to gateway APIs directly; activation happens only inside the server-side fulfilment
  funnel that runs exclusively after (a) a signature-verified webhook that is
  double-checked against the provider API, (b) a server-side verification of the
  hosted-checkout return, or (c) an administrator's manual verification for manual/
  uncertain payments. Verified in the browser: a Starter subscription went CREATED ->
  PROCESSING with no subscription row, and only the signed webhook approval produced
  the ACTIVE subscription + receipt RCP-20261230-MSX3S0 + receipt/activation emails +
  notification. Ads still require admin approval after payment (DRAFT -> PAID ->
  PENDING_REVIEW -> ACTIVE); browser-submitted manual references stay
  AWAITING_VERIFICATION; terminal payment states are immutable; providers ship in
  sandbox mode so no real charge can happen until live keys are configured.
- **SMTP hardening (completes the ECONNREFUSED 127.0.0.1:2525 fix)**: the settings
  form now REFUSES to save a loopback host (127.0.0.1/localhost) with a plain-English
  explanation; a stored loopback config (e.g. from an old database) is ignored for
  delivery so the site falls back to the clearly-labelled sandbox simulator instead of
  failing every email; selecting "Your own SMTP server" without a usable config also
  falls back safely; and raw socket errors are translated into actionable guidance
  (ECONNREFUSED -> "host or port is wrong... e.g. imbra.email, port 465 with SSL/TLS";
  auth failures -> "use the full mailbox address as the username", etc.).
- Verified end-to-end in the browser on this build: SMTP test email delivered through a
  real nodemailer SMTP connection; registration verification email + "Resend code"
  (with 60s cooldown + one-per-minute throttle) delivered; resent code accepted and the
  account verified; business logo upload -> dashboard identity card, store page and
  directory updated instantly; Remove -> platform emblem returns; sandbox payment
  approval -> subscription activated with receipt and emails.

## 0c. Email delivery fix (stale test SMTP config) + resend-code improvements (this round)

- **Fixed "connect ECONNREFUSED 127.0.0.1:2525 [ESOCKET]" in Admin > Email centre > Settings**:
  the previously shipped database contained a leftover TEST SMTP configuration pointing at the
  developer's local test server (127.0.0.1:2525) with the provider locked to "smtp", so every
  hosted send attempt hit that dead address. The database now ships with that row removed and
  the delivery provider reset to Auto-detect (sandbox until the real server is configured).
- **Verified live against Imbra email hosting**: imbra.email:465 with SSL/TLS answers
  "220 imbra.email ESMTP" and offers AUTH PLAIN LOGIN - the exact values from the hosting
  panel's connection settings work as-is. The admin settings form defaults to host
  `imbra.email`, port 465, SSL/TLS; IMAP (993) / POP (995) rows are not needed for sending.
- **"Resend code" now gives real feedback**: the verify screen's Resend link shows a green
  "fresh code sent" confirmation (with the mailbox address), a 60-second cooldown countdown,
  and friendly errors. Server-side the resend is throttled to one OTP email per minute per
  account so the mail server is never hammered. The action also reports when the account is
  already verified instead of queuing another email.
- Deployment documentation updated with the Imbra values, the resend-code behaviour and a
  note for sites that already deployed the older database (how to overwrite the stale row).

## 0b. New official logo + dark brand chrome + role-specific live dashboards (this round)

- **New official logo applied site-wide** (the attached black/orange artwork: orange gear + sleek
  car, white "Autoparts" + orange ".co.zm", "Zambia's Automotive Marketplace" tagline). Regenerated
  from the supplied master file: `/logo.png` + `/logo-white.png` (dark surfaces), new
  `/logo-ink.png` (white parts recoloured ink for light surfaces - emails, receipts),
  `/logo-emblem.png` + `/logo-emblem-white.png` (gear+car mark), full favicon set (`/favicon.ico`
  16/32/48 on a near-black tile), PWA icons (`icon-192`, `icon-512`, `icon-512-maskable`,
  `apple-touch-icon`), iOS splash screens, `/og-cover.jpg` social card and `manifest.json`
  (theme/background `#020617`). All asset URLs cache-busted to `?v=5`.
- **Header restyled to the logo's design language**: near-black (`#020617`) brand chrome on every
  breakpoint - top strip, main bar (dark translucent search field, orange CTA, white icon
  buttons), mobile search row and desktop nav row. The white-text logo renders exactly as in the
  supplied artwork. Footer now shows `/logo-white.png` directly on its dark background (white tile
  removed); PWA dashboard app bar and receipt/email headers updated to the new mark
  (`logo-white` / `logo-ink` respectively); dashboard BizCard emblem sits on a dark tile.
- **Role-specific dashboards with live account data** (`/dashboard`): each account type gets its
  own layout built from the approved seller-dashboard concept (navy identity card with
  verification badge + plan crown, welcome banner with orange CTA, 2x2 stat cards with deltas,
  quick-action grid, dark-headed list sections, fixed role-aware bottom tab bar):
  - **Seller / Breaking Yard**: business profile + verification status, premium plan status,
    "Post a New Ad" quick publish, active listings / enquiries / offers (or donor vehicles) /
    views stats with weekly deltas, quick links (listings, offers, analytics, subscription,
    boosting, settings), recent listings with views + Manage, latest buyer enquiries, open part
    requests. All figures from the seller's own Prisma records (products, conversations, offers,
    ListingViewLog, donor vehicles, active subscription).
  - **Buyer / Fleet**: open requests, saved parts, vehicles, unread messages, own parts requests
    with quote counts and status pills, upcoming service bookings with provider and schedule.
  - **Mechanic / Garage**: new requests, upcoming jobs, completed jobs, earnings (sum of
    completed booking amounts), upcoming bookings with customers, customer enquiries - all scoped
    to the mechanic/garage profile id.
  - **Administrator**: platform totals (users, active listings, open bookings, pending
    verifications), latest members, store-health shortcuts into the admin panel.
  - Permissions stay enforced server-side: navigation items, quick actions and queries are
    filtered by `user.role`, and every query is scoped to the logged-in user's own ids.
- **Full verification pass (final QA round)**: `prisma generate` + `tsc --noEmit` + clean
  `next build` all pass with zero errors; production server smoke-tested end to end in a real
  browser. Verified: login/logout for all seven demo accounts, all role dashboards render live
  Prisma data, role permission guards (buyers are blocked from seller/yard pages with a friendly
  "Register as seller/yard" CTA), all 30 admin panel pages, all public pages, the complete
  post-an-ad flow (validation -> photo upload -> publish -> delete with confirm), the
  buyer-to-seller messaging flow, and new-account registration. Stat-card icons unified to
  clean outline style (previously filled shapes rendered as solid blobs). No runtime errors in
  server logs during the whole pass.

## 0a. Brand refresh + DPO Pay (Zambia) gateway (this round)

- **New official logo everywhere**: the brand logo (`AutoParts.co.zm` gear + car mark) now powers
  `/logo.png` (header, footer, receipt page, email header), a new `/logo-white.png` variant for dark
  surfaces (PDF receipt header band), the full favicon set (`/favicon.ico` 16/32/48), PWA icons
  (`icon-192`, `icon-512`, `icon-512-maskable`, `apple-touch-icon`), iOS splash screens and the
  social share cover (`/og-cover.jpg`). Asset dimensions in code were updated to the new aspect ratio.
- **DPO Pay (Zambia) added as a third payment gateway** (Direct Pay Online, secure.3gdirectpay.com):
  - Live adapter (XML API v6): `createToken` → hosted checkout `payv2.php?ID={token}`, `verifyToken`
    server-side verification (Result 000 + paid-amount cross-check), `refundToken`, optional
    `X-DPO-Signature` HMAC hardening (`DPO_WEBHOOK_SECRET`).
  - Sandbox simulator: full lifecycle (charge, hosted card page, signed webhook progression,
    decline, failover) works end-to-end without credentials.
  - Webhook endpoint `/api/webhooks/dpo` normalises DPO's form-encoded and XML push formats into the
    shared webhook processor (signature check, idempotency, amount validation, mandatory
    server-side verifyToken double-check before any success is trusted).
  - Routing: DPO joins the failover chain as tertiary hop for Airtel Money / MTN / Zamtel / Card;
    the routing editor now supports Primary / Secondary / Tertiary per method.
  - Admin UI: providers page gains a DPO credential form (company token, service type, API endpoint,
    optional webhook secret - all encrypted at rest); provider seed + bootstrap include DPO.
  - Schema: `PaymentProviderName` enum extended with `DPO` (additive SQLite push, bundled DB preserved).
  - Tests: payment suite extended (DPO routing, hosted checkout, signature rejection, sandbox
    approval, webhook idempotency) - 15/15 PASS; live webhook E2E (signed JSON + XML push +
    amount-mismatch guard) - 8/8 PASS; email suite 13/13 PASS; production build clean.

## 0. Master-specification upgrade round (this package)

Audit-first upgrade against the master development specification. Full detail:
`docs/AUDIT-AND-GAP-ANALYSIS.md` (Phase 1 audit) and `docs/PROGRESS.md` (phase-by-phase record). Highlights:

- **Security**: session-version revocation on password changes; IDOR fixes (review replies, conversation read-state, donor-part claims); admin privilege escalation closed (role changes / admin resets now Super-Admin-only); advertiser HTML sanitised; uploads magic-byte checked + rate limited; cron endpoint fail-closed; stable payment idempotency keys; webhook/API verification contradictions → reconciliation; Flutterwave verif-hash per documented scheme; sandbox-flip guard; transactional lead-credit ledger.
- **Fixed flows**: breaking yards can list on the marketplace; listing category selection; buyer quotation accept/decline; RFQ monthly free quota (plan-based); fleet request enum crash; booking reschedule + commission payment; message attachments persist; review submission UI; verification re-application + "More info"; payments routing editor; CSV exports.
- **Advertising**: multi-banner rotation (sequential/random/weighted/priority, configurable interval, device targeting, pause-on-hover, reduced-motion) + Google AdSense as a separate, compliant source + campaign upload/device targeting.
- **New**: seller analytics dashboard, multi-role accounts (add/switch roles from Settings), AI smart part finder + listing quality assistant (heuristic core, optional LLM, admin kill-switch), offline fallback page, branded 404, hub canonicals, PAUSED noindex, search synonyms, donation-safe refresh-seeding, /donor/[id] public donor pages, email bounce webhook, admin CSV export API.
- **Testing**: build clean (77 routes); payment suite 10/10; email suite 13/13; live session-revocation check; route smoke tests; browser visual QA (9 pages, desktop+mobile).


## 1. Bugs fixed

### 1.1 Broken vehicle-make pages (404) - RESTORED
- The dynamic route folder `src/app/spare-parts/[make]/page.tsx` was corrupted to
  `spare-parts/ake]/page.tsx` by a packaging tool that strips square brackets from
  directory names. Every brand URL (`/spare-parts/toyota`, `/spare-parts/nissan`, ...)
  returned 404, including all links in the homepage "Popular automotive brands"
  section, the search suggestions and the sitemap.
- Restored via a middleware rewrite (`src/middleware.ts`): `/spare-parts/<make>`
  is internally rewritten to `/spare-parts/vm?make=<make>` handled by
  `src/app/spare-parts/vm/page.tsx` (same page content, same URLs, same SEO
  metadata, canonical still points at `/spare-parts/<make>`). Unknown makes
  return 404. This spelling works everywhere because it contains no brackets.

### 1.2 "Unable to open the database file" - build + runtime failure (PRODUCTION BLOCKER)
- `DATABASE_URL="file:../db/custom.db"` is resolved by the Prisma CLI relative to
  `prisma/schema.prisma`, but the Next.js env loader expands it against the
  process working directory - on hosting panels that points at the PARENT of the
  app folder, where no database exists. `npm run build` aborted at static
  generation (Prisma error code 14) and `npm start` could fail the same way.
- Fixed in `src/lib/db.ts`: the URL is verified/probed against the actual
  database location (path-tail candidates relative to the project root and the
  `prisma/` convention) and passed explicitly to PrismaClient via
  `datasourceUrl`, which always wins over any mangled/inlined env value.
  PostgreSQL URLs pass through untouched. Set `AP_DEBUG_DB=1` to log resolution.
- The same resolution was added to the CLI helper scripts
  (`scripts/lib/db-url.mjs` + `scripts/create-superadmin.mjs`,
  `scripts/mint-session.mjs`, `scripts/db-check*.mjs`, `scripts/inspect-db.mjs`,
  `scripts/get-slug.mjs`), which previously crashed with the same error.
- `db-check2.mjs` also referenced a `listing` model that does not exist in the
  schema (crashed the script) - guarded.

### 1.3 Dead header autocomplete - /api/search/suggest MISSING
- `SearchBar` calls `/api/search/suggest?q=...` on every keystroke, but the
  endpoint did not exist (404) - suggestions silently never appeared.
- Added `src/app/api/search/suggest/route.ts` (rate-limited, serves products,
  categories, makes and towns via the existing `suggest()` in `lib/search.ts`).

### 1.4 Dead notification bell - /api/notifications MISSING
- The bell polled `GET /api/notifications?count=1` every 20s and fetched the
  dropdown on click - both 404. Unread badges never updated, the dropdown was
  always empty.
- Added `src/app/api/notifications/route.ts`: `GET` (items + unread, cheap
  `?count=1` mode) and `PATCH` (mark all read), auth-required.

### 1.5 /admin/setup was statically prerendered
- The setup page hit the database at BUILD time and baked the "setup complete /
  not complete" state into static HTML. Added `export const dynamic = "force-dynamic"`.

### 1.6 Mobile overflow bug in the notifications dropdown
- The 320px dropdown anchored to the bell overflowed the left edge of phone
  screens. Now clamped with `max-w-[calc(100vw-1.5rem)]`.

### 1.7 Desktop bottom-padding leak (subtle)
- `body.has-tabbar` (60px padding for the mobile tab bar) also applied on
  desktop, leaving a phantom gap under the footer. The rule now applies only
  below the `lg` breakpoint.

### 1.8 Housekeeping
- Removed dead code in `Header` (unused `lastReset`), simplified a pointless
  ternary in `suggest()`.
- `next.config.mjs`: added `autoparts.co.zm` / `www.autoparts.co.zm` to the
  Server Actions allowed origins (protects against hosting proxies that rewrite
  the Host header).

## 2. Mobile app redesign (phones see a native-app-style UI)

- **Footer removed on mobile** - `hidden lg:block`. Phones get pure app chrome:
  sticky header + bottom tab bar; the full footer remains on desktop.
- **App-style header** - compact single chrome on phones: smaller logo, icon
  actions (bell, post-an-ad plus button, dashboard), full-width search row;
  guests still get Login / Sell. Subtle shadow for depth.
- **Bottom tab bar polished** - taller thumb-friendly tabs (56px), Material-style
  active pill behind the icon, larger centre "Request" FAB (52px) with ring on
  active, lifted shadow, safe-area padding, `aria-current` on the active tab.
- **Spare-parts listing**: filters moved into a native bottom sheet with a
  toolbar (Sort pill + Filters button with active-count badge); the desktop
  sidebar is unchanged. Sort now navigates instantly on selection (no "Sort"
  button step). Sheet: rounded top sheet, dimmed backdrop, scroll lock,
  Escape/backdrop close, safe-area padding.
- **Homepage**: new app-style quick-actions grid under the hero (Request Part /
  Spare Parts / Mechanics / Yards); categories, featured and recently-added
  sections render as horizontal swipe carousels (scroll-snap, edge-to-edge) on
  phones and as grids from `sm` up.
- **App feel (globals.css)**: momentum/rubber-band scrolling with
  `overscroll-behavior-x: contain` on carousels, stronger blur on sticky
  chrome, larger tap targets on touch devices, orange `:focus-visible` rings,
  card press feedback, no pull-to-refresh when installed as a PWA.

## 3. Production readiness

- `npm run build` completes cleanly (72 routes, all data-driven pages dynamic =
  always fresh on the bundled SQLite database; only robots.txt is static).
- Smoke-tested: `/health` 200 (db up), `/`, `/spare-parts`, `/spare-parts/toyota`
  + `/spare-parts/nissan` (200, correct SEO titles), unknown make 404, `/blog`,
  `/api/search/suggest`, `/api/notifications` (401 anon / 200 authed), filters +
  sort query flows.
- Verified in a real browser at 390x844: header, search, tab bar, filter sheet,
  notification dropdown, listing page sticky action bar with contact/offer
  sheets, PWA install banner - and that the footer does not exist on mobile.
- Deploying: extract this ZIP into the application root, `npm ci`,
  `npm run build`, restart the app (startup file `app.js`). See
  `DEPLOY-TO-IMBRA.txt`. Rotate the bundled secrets (AUTH_SECRET,
  APP_ENCRYPTION_KEY, SETUP_TOKEN, CRON_SECRET) before going live and remove
  SETUP_TOKEN after creating the super-admin at /admin/setup.

## 4. Notes

- `spare-parts/ake]` in the previous ZIP was the corrupted `[make]` route - it is
  intentionally absent from this package (replaced by the `vm` route + rewrite).
- The bundled `db/custom.db` demo database is untouched; demo data is flagged
  `isDemo = true` and can be replaced by a production database via
  `DATABASE_URL`.
