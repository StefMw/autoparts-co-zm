# Autoparts.co.zm — Phase 1 Technical Audit & Gap Analysis

Audit date: 2026-12-27 · Baseline: `autoparts-co-zm-hosting-fixed-v2.zip` (build passes, bundled SQLite demo DB healthy: 53 listings, 9 donor vehicles, 122 donor parts, 170 categories, 21 users)

Classification key: **Complete** · **Needs improvement** · **Partial** · **Missing** · **Broken** · **Verify**

---

## 1. Stack verdict (Part 1.5 — retain existing stack)

Next.js 15.5 App Router + TypeScript + Prisma (SQLite dev / PostgreSQL prod) + Tailwind + jose JWT + bcrypt. The stack matches spec Part 23 preferences. **Decision: retain; no migration.** Schema already has 68 models, 78 indexes covering the full spec surface (geo hierarchy, vehicles, products/compatibility, donors/parts, services/bookings, RFQ/quotations, subs/promos/leads, ads, payments/refunds/commissions/invoices, CMS, notifications, email queue, audit, provider configs, webhook logs, reconciliation).

## 2. Area-by-area classification

| Spec area | Verdict | Notes |
|---|---|---|
| P1 work-on-existing / preserve | **Complete** | No rebuild; all fixes additive |
| P2 identity/design | **Complete** | Navy `ink` + orange `brand` palette, consistent ui.tsx primitives |
| P3.1 spare-parts marketplace | **Needs improvement** | Works, but category select broken in create form; renew bypasses plan limit; images trust client URLs |
| P3.2 categories | **Complete** | 22 main / ~150 sub categories cover every spec group; admin CRUD is create/disable only (edit missing) |
| P3.3 breaking yards | **Partial** | Donor + 43-item checklist works; **yards blocked from marketplace listings** (`listingUsage` seller-only); "Reserve" status schema-only; donor card links 404 |
| P3.4 parts requests/RFQ | **Partial** | Request→distribute→quote works; **buyer cannot accept/reject quotes (UI missing)**; free-quota logic inverted; enum mismatches crash quotations |
| P3.5–3.7 mechanics/garages/services | **Needs improvement** | Profiles, services, bookings work; reschedule & availability-editing missing; booking quote errors swallowed; review submission UI missing |
| P4 accounts/roles | **Partial** | Solid RBAC + 8 admin roles; **single-role only** (spec 4.1 requires multi-role without second account); plan audience gating absent |
| P5 Zambian geo | **Complete** | 10 provinces / 116 districts / 148 towns / 107 areas, aliases + coordinates, 2021 realignments |
| P6 vehicle compatibility | **Complete** | 85 makes, ~708 models, engines, buyer garage; admin engines CRUD missing |
| P7 search & filters | **Needs improvement** | Full filter set + suggest; SearchSynonym seeded but never read; multi-value filter pagination broken |
| P8 public site | **Complete** | Homepage has all 18 required elements; bugs: unconditional Verified badges, dead `/donor` links, missing share/WhatsApp on listing detail |
| P9 dashboards | **Needs improvement** | All 6 dashboards exist; seller analytics thin; buyer recent searches missing |
| P10 admin control | **Needs improvement** | ~30 admin routes, real KPIs, audited moderation; routing editor save **broken**; verification "More info" **broken**; CMS article edit, geo/vehicle edit, exports missing |
| P11 monetisation | **Complete** | Plans match spec prices exactly (K0/3, K150/30, K350/150, K750/500; K100/K180/K300; boosts 30/60/100/150); commissions configured; **commission collection flow never initiated** |
| P12 payments | **Needs improvement** | Strong abstraction (Manual+Flutterwave+ZynlePay adapters, 15-state machine, failover, encrypted creds, gateway-anonymous receipts, reconciliation, system tests). Defects B1/B5–B9/B13–B15 below |
| P13 email | **Complete** | 76 templates (all required events), queue+retry+backoff+dead-letter, preferences, essential-exempt, admin template manager; gaps: bounce webhook, SENDING reaper, SMTP adapter |
| P14 notifications/messaging | **Needs improvement** | In-app centre + API work; message attachments never persisted; block/report UI missing; saved-search alerts promised but not implemented |
| P15 advertising | **Partial** | Placements/campaigns/tracking/approval work; **no rotation engine, no AdSense, no device targeting, campaign upload field dead, htmlSnippet XSS** |
| P16 trust & safety | **Needs improvement** | Verification queue works (More info broken), reviews/reports work (submission UI missing), audit log good |
| P17 AI | **Missing** | Nothing implemented; spec allows modular, configurable rollout |
| P18 SEO | **Needs improvement** | sitemap/robots/JSON-LD/canonicals mostly present; hub canonicals, PAUSED noindex, absolute breadcrumb URLs, branded 404 missing |
| P19 PWA | **Complete** | Manifest, conservative SW (no sensitive caching), install prompt; offline fallback page missing |
| P20 analytics | **Partial** | Admin overview real aggregates; exports missing; settlement is computed-only |
| P21 security | **Needs improvement** | Good baseline (bcrypt, JWT, RBAC, audit, encrypted provider creds) with the critical holes listed below |
| P22 performance | **Needs improvement** | Indexes good; rate-limiter memory leak; Float money (documented); in-memory queues OK for single-node |
| P24 testing | **Partial** | `scripts/test-payment-flow.ts`, `test-email-flow.ts`, admin system-tests (24 checks) exist; workflow tests incomplete |

## 3. Defect register (fixed in Phase 2 unless noted)

### Critical security
- **S1** `actions/billing.ts:387` — `markInvoicePaidByPaymentRef` exported unauthenticated.
- **S2** `dashboard/reviews/page.tsx:29` — review-reply inline action: no auth/ownership (platform-wide IDOR).
- **S3** `actions/conversations.ts:95` — read-status action: no participant check.
- **S4** `actions/listings.ts:156` — any seller can claim another yard's `donorPartId`.
- **S5** `admin/(panel)/actions.ts:52,60` — role-change & super-admin password-reset reachable by SUPPORT (escalation), no session revocation.
- **S6** Sessions never invalidated on password change/reset (`SessionPayload.v` unchecked).
- **S7** `components/site/ad-slot.tsx:36` — unsanitised advertiser `htmlSnippet` → stored XSS (admin-gated).
- **S8** `actions/business.ts:17`, `actions/auth.ts:65` — `+26` phone corruption (Zambia is +260).
- **S9** `api/cron/tick` fail-open without `CRON_SECRET`; hardcoded fallback JWT secret.
- **S10** Payment idempotency defeated: `Date.now()` keys in billing.ts (5 of 6 purchase types) and ~20 email emitters; create races (P2002) in payment + email dedupe.
- **S11** Webhook "successful" + verify FAILED still activates; Flutterwave signature scheme (md5) wrong per docs; sandbox auto-approve possible on config flip; phone regex unanchored; refund retry dead-end; reconciliation floods false positives in live mode.
- **S12** Uploads trust client MIME; no rate limit; ads click redirect unvalidated scheme, no rate limit; rate-limiter buckets never evicted.
- **S13** Lead-credit ledger and listing-limit checks race (no transaction).

### Broken user-visible flows
- **F1** Breaking-yard accounts cannot create/activate marketplace listings at all.
- **F2** Listing create: top-level category selection impossible; edit double-names `categoryId`.
- **F3** Quotations: accept/reject UI missing; `PartState` enum mismatch (`BRAND_NEW`/`DAMAGED_PARTS`) throws; free monthly quota requires holding ≥1 credit; `QUOTED` status never set.
- **F4** Fleet request: `WITHIN_WEEK` urgency not in enum → creation always fails.
- **F5** Bookings: quote errors swallowed; no reschedule; availability editor dead; CONFIRM without guard; commission payment never initiatable.
- **F6** Messages: photo attachments never persisted (`imageUrl` dropped by action); block action dead.
- **F7** Profile save wipes `logoUrl`/`coverUrl`.
- **F8** Review submission UI missing entirely (action dead); rejected applicants cannot re-apply.
- **F9** Admin: verification "More info" sends REJECT; routing editor always fails to save; `+credits` button shown without permission.
- **F10** Public: `/donor/{id}` links 404; Verified badges unconditional; multi-value filter pagination yields empty page 2+; `?part=`/`?yard=` RFQ prefill dropped; garages/store ignore stored cover images.
- **F11** Ads: campaign banner-upload field dead; no pause/renew/cancel.
- **F12** `sellerId: undefined` guards leak platform rows on several dashboard pages.

### Spec gaps (Part 15/17/18/19/20 etc.)
- **G1** Ad rotation engine (modes sequential/random/weighted/priority, interval, device targeting, budget check) — missing.
- **G2** Google AdSense integration — missing.
- **G3** Saved-search alerts — missing worker.
- **G4** Multi-role accounts — missing.
- **G5** Seller analytics page; admin CSV exports — missing.
- **G6** AI features (17.1–17.5) — missing; to be added as modular, disable-able smart-search + listing assistant.
- **G7** Offline fallback page; robots gaps; hub canonicals; PAUSED noindex; branded 404; absolute breadcrumb URLs.
- **G8** Admin CRUD completeness (category edit, CMS article edit, engine create, area create); seed refresh-safety; demo-admin blocks `/admin/setup`.
- **G9** Search synonyms unused; Category ad placement unused; blog placement missing.
- **G10** Coupon model unused (no UI) — documented, out of scope for this phase.

## 4. Phase plan executed after this audit

1. **Phase 2** — fix S1–S13, F1–F12 (security + broken flows), additive-only schema changes.
2. **Phase 3–10** — close G1–G5, G7–G9 (rotation+AdSense, alerts, multi-role, analytics, SEO/PWA, admin CRUD, seed safety).
3. **Phase 11** — modular AI smart search + listing assistant (heuristic core, optional provider hook, admin kill-switch).
4. **Phase 13** — build, regression + new-feature tests, updated documentation.
