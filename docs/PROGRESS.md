# Autoparts.co.zm — Development Progress Record

Working method: audit-first (Phase 1), then phased remediation and feature completion on the existing application. Nothing was rebuilt; the bundled database was preserved (`db/custom.db`, additive schema push only).

## Phase 1 — Existing project audit (complete)

Full audit against the master specification was performed and recorded in
**`docs/AUDIT-AND-GAP-ANALYSIS.md`** (area-by-area classification + defect register
S1–S13, F1–F12, G1–G10). Baseline: build passed, DB healthy, 77 routes after work.

## Phase 2 — Security & data integrity (complete)

**Already present:** bcrypt+JWT auth, RBAC with 8 admin roles, encrypted provider credentials, audit logging, rate limiting on public APIs, signed webhooks, 15-state payment machine.
**Improved:**
- Session-version revocation (`User.tokenVersion`) — password change/reset/admin reset now invalidate all old sessions (verified: stale session 200 → 307 after bump).
- `/admin/setup` no longer blocked by the packaged demo super-admin (`isDemo` accounts excluded).
- Admin privilege hardening: role changes and admin password resets are Super-Admin-only; super-admin targets protected; admin password reset bumps token version and notifies the user.
- Payment hardening: webhook-claims-success-but-API-reports-failure → `RECONCILIATION_REQUIRED`; idempotency-key create races resolved (no P2002); stable idempotency keys for leads/promos/storefront/verification/bookings; refund retry path added (`retryRefund` + admin UI action); Flutterwave `verif-hash` uses the documented direct-compare scheme; sandbox auto-progression only when the provider is *configured* for test mode; reconciliation no longer floods false positives in live mode (verifies via provider API); anchored Zambian phone regex.
- Server actions: unauthenticated invoice-marking action removed; review-reply, conversation read-state and donor-part claim IDORs closed; cross-tenant `donorPartId` blocked; images validated against `/uploads|/demo` origin; admin routing/method/fees/settings mutations audited; empty-method purpose settings guarded.
- Uploads: magic-byte sniffing + per-user rate limit; ads click redirect scheme-validated and rate limited; advertiser `htmlSnippet` sanitised (script/iframe/on*/javascript: stripped) at submission *and* render; rate-limiter bucket eviction; `/api/cron/tick` fail-closed in production; fallback JWT secret fails fast in production.
- Zambia phone normalisation fixed to +260 everywhere (register + profile).
- Lead-credit ledger (grant/spend) made transactional; duplicate commission rows prevented.

## Phase 3–5 — Core marketplace flows repaired (complete)

**Already present:** listings with fitment/expire/renew/boost/offers, RFQ network, donor-vehicle registry with 43-item checklist, bookings, messaging, reviews, subscriptions/leads/boosts.
**Improved / fixed:**
- **Breaking yards can now list** on the marketplace (`listingUsage` role-aware; yards counted against SELLER-audience plans).
- Listing form: top-level category selection repaired (parent select submitted as `parentCategoryTmp`, resolved server-side + validated); renew-after-expiry now enforces plan limits; year fields NaN-guarded.
- RFQ: buyers can **accept/decline quotations** (new UI + status guards + sibling auto-reject + `QUOTED` status set on first quote); free monthly quota now plan-based (`leadCreditsPerMonth`) and monthly (not lifetime); invalid `PartState` enum values in the quote dialog fixed; buyer notification deep-links to My Requests.
- Fleet request `WITHIN_WEEK` enum crash fixed; booking quote errors no longer swallowed; **reschedule** added for customer + provider (notify + email); availability editor wired; booking CONFIRM/completed guarded; **commission collection flow** added (`payCommissionAction` + "Pay platform commission" button; commission recorded on completion).
- Messages: photo attachments now persist (`imageUrl` accepted + validated); conversation block control added; read-state restricted to participants.
- Profile saves no longer wipe logo/cover; phone blanks keep existing number.
- Review submission UI added on completed bookings (verified-booking flag); hidden reviews excluded from business dashboards; `YARD` target fixed to `BREAKING_YARD`; rejected verification applicants can re-apply.
- Admin: verification "More info" wired correctly; payments routing editor validates per-provider capability and saves; `+credits` permission mismatch resolved; CSV exports (`payments|users|listings|requests|subscriptions`) at `/api/admin/export`.

## Phase 9 — Advertising & AdSense (complete)

- **Rotation engine**: multi-banner per placement with SEQUENTIAL / RANDOM / WEIGHTED / PRIORITY modes, admin-configured interval (3–60 s), device targeting (`AdCampaign.devices`), client-side rotator (no page reloads), pause-on-interaction, reduced-motion support, dot navigation, impression beacons per rotation (`/api/ads/impression`, re-validated + rate limited).
- **Google AdSense** integrated as a *separate* source: global publisher ID + per-placement unit IDs/device rules, own compliant loader (injected once), used only when a placement has no paid banner committed — paid campaigns are never displaced.
- Advertiser campaign form: upload field now actually uploads; device targeting selectable; HTML snippets sanitised.

## Phase 11 — AI features (modular, disable-able)

- **Smart part finder** (server action + homepage UI): natural-language → structured search (part category, make/model/year, position) via heuristic parser, optionally upgraded by an LLM when `AI_API_URL`/`AI_API_KEY` are set; kill-switch setting `ai.enabled`; uncertainty always communicated; results are suggestions, never fitment guarantees.
- **AI listing assistant**: live quality score + concrete improvement tips in the listing form (title length, year, part/OEM number, description depth, photo count, price) — advisory only, seller confirms.

## Phase 12 — SEO, PWA, performance

- Hub canonicals (`/spare-parts`, `/breaking-yards`, `/mechanics`, `/garages`); PAUSED listings noindexed; robots additions (checkout/receipt/unsubscribe/notifications); branded 404 page; production-domain fallbacks (no localhost leak into SEO tags).
- PWA: **offline fallback page** + service-worker navigation fallback + precache.
- Search: admin-managed **synonyms** now expand queries; seller **Analytics dashboard** added (views/enquiries/favourites/offers/conversion/plan usage — real DB aggregates).

## Phase 14 — Official brand logo + DPO Pay (Zambia) gateway (this round)

### 14.1 Brand assets regenerated from the uploaded official logo
- `/logo.png` (trim + optimise, 1600px wide) — header, footer, receipt page, email header.
- `/logo-white.png` (NEW — dark parts recoloured white) — PDF receipt header band and dark surfaces.
- Square gear+car icon extracted from the logo (the wordmark "A" overlapping the gear bbox was
  component-detected and cleanly erased before cropping):
  `/favicon.ico` (16/32/48, white tile), `/icons/icon-192.png`, `/icons/icon-512.png`,
  `/icons/icon-512-maskable.png` (80% safe zone), `/icons/apple-touch-icon.png`.
- iOS splash screens (6 sizes) + `/og-cover.jpg` (navy card with white logo + brand red rule) regenerated.
- Code surfaces updated to the new aspect ratio (header/footer `next/image` intrinsic size, receipt
  page, email header `<img>` dims); `logo-white.png` added to the brand-assets cache header.

### 14.2 DPO Pay (Zambia) — third payment gateway (Direct Pay Online)
- **Live adapter** (XML API v6, docs.dpopay.com): `createToken` (Transaction + Services levels,
  `CompanyRefUnique`, PTL in minutes, per-method `DefaultPayment` CC/MO + MNO hint) → hosted
  checkout `https://secure.3gdirectpay.com/payv2.php?ID={TransToken}`; `verifyToken` server-side
  (Result 000 = paid, 001/003/005/007/900 = pending, 901/902/903/904 = failed) with paid-amount
  cross-check; `refundToken`; optional `X-DPO-Signature` HMAC hardening (`DPO_WEBHOOK_SECRET`).
- **Sandbox simulator** (default until company token + service type are configured in Admin →
  Payments → Providers): full lifecycle with no credentials.
- **Webhook `/api/webhooks/dpo`**: normalises DPO's form-encoded AND XML push formats into the shared
  processor (signature check → idempotency → amount/currency validation → mandatory server-side
  verifyToken double-check before any success activates a service). Unsigned pushes are accepted
  only because every success is re-verified against DPO's API; a spoofed push can never confirm a
  payment by itself.
- **Routing**: `MethodRouting.tertiary` added; DPO is the default tertiary hop for Airtel Money / MTN
  MoMo / Zamtel Kwacha / Card (per-method field-merge keeps admin re-orders intact); routing editor
  supports Primary / Secondary / Tertiary.
- **Schema**: `PaymentProviderName` enum extended with `DPO` (additive; bundled SQLite DB preserved,
  `prisma db push` clean). Provider config row seeded (enabled, test mode, 4 methods).
- **Amount hardening across all providers**: `verify()` accepts `expectedAmount` and cross-checks
  provider-reported paid amounts (Flutterwave + DPO implemented) — webhook-vs-API contradictions and
  over/underpayments land in reconciliation instead of activating services.

### 14.3 Inspection + fixes (whole-app pass)
- `npm run build` — clean, TypeScript checked (no ignore), no route errors.
- `npm run test:payments` — extended with DPO coverage, **15/15 PASS** (idempotent replay, approve/
  decline, terminal immutability, DPO routing + hosted checkout, signature rejection, sandbox
  approval, webhook idempotency).
- `npm run test:emails` — **13/13 PASS**.
- **Live DPO webhook E2E** (`scripts/test-dpo-webhook-live.ts` against the running production
  server) — **8/8 PASS**: signed JSON push, signed XML push (validates the route normaliser
  byte-for-byte), amount-mismatch guard → RECONCILIATION_REQUIRED.
- Route smoke tests — 19 public routes/assets 200, admin + dashboard correctly 307 to auth, unknown
  page 404, `/api/webhooks/dpo` GET 405, unsigned pushes 401, homepage serves the new logo
  (`/_next/image` srcSet 1600×524), server log clean.
- Test artefacts (webhook logs, sandbox progression events, e2e payments) cleaned from the bundled DB;
  demo data intact (21 users, 53 products, providers: DPO/FLUTTERWAVE/ZYNLEPAY all enabled in test mode).

## Testing performed (Phase 13)

- `npm run build` — clean (77 routes).
- `npm run test:payments` — 10/10 PASS (idempotent replay, sandbox approve/decline, terminal immutability, audit events).
- `npm run test:emails` — 13/13 PASS (lifecycle templates, suppression, dedupe).
- Session revocation — verified live (stale session rejected after `tokenVersion` bump).
- Route smoke tests — 14 public routes + admin + dashboards 200; donor detail 200; unknown donor 404; branded 404 on dead listing; sitemap/robots correct.
- CSV export — returns valid CSV for admin, 403 otherwise.
- Visual QA (browser, desktop+mobile, DOM image/overflow scans) — 9 pages PASS, zero broken images, no overflow, no raw HTML/undefined.
- Regression: existing flows (search/filters/sort, vehicle-make pages, checkout return-path verification, moderation) untouched and re-verified.

## Remaining (documented, non-blocking)

1. **Money as Float** — acceptable for demo; migrate to integer minor units before high-volume live trading.
2. **Coupon model** exists in schema without UI (optional feature; no fake UI was added).
3. **SMS adapter** is a stub until a provider key is configured (messages stay queued, never faked "sent").
4. **Ad campaign budget** field is informational (no CPM/CPC pricing model configured yet).
5. **Push notifications** (PWA) — not implemented; requires push-service consent flow (documented as future).
6. **ZynlePay live scheme** — endpoint-configurable adapter built; confirm the exact webhook signature scheme with ZynlePay before live mode (Flutterwave side is per their docs).
7. Multi-instance rate limiting/queues are in-memory — move to Redis when scaling beyond one node.
