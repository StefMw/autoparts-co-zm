# Administrator Guide

This guide is for the platform owner and the admin team of Autoparts.co.zm. Every commercial
parameter of the platform is configurable from the admin panel — you should never need a developer
to change a price, a limit, a commission rate or a piece of content.

## Getting in

- Log in at `/login` with an admin account, then open **Admin panel** (gear icon in the header, or `/admin`).
- The first super-admin is created at `/admin/setup` while `SETUP_TOKEN` is set (remove the token afterwards).
- Admin roles (see Admin roles below) control which sections each staff member can access.

## 1. Overview (`/admin`)

Live business KPIs: total and monthly revenue, subscription MRR, payments awaiting verification,
users by role, listing counts, open requests, bookings, and a **Needs attention** panel
(payments to verify, verification applications, campaigns in review, open reports, subscriptions
expiring within 7 days).

## 2. Users (`/admin/users`)

Search by email/name/phone, filter by role or status. Per user you can:

- **Suspend / Ban / Reinstate** — banned users cannot log in; both actions notify the user.
- **Reset password** — set a temporary password (tell the user to change it).
- **Grant lead credits** — useful for goodwill, sales promotions and support gestures.

Every action is written to the audit log with your admin id.

## 3. Listings moderation (`/admin/listings`)

Tabs by status. For pending listings: **Approve** or **Reject** (with reason — the seller is
notified). For active listings: **Feature 7d** (homepage placement) or **Remove** (policy breach).
Tip: enable `listing.auto_approve_verified` in Settings to auto-approve trusted sellers, then use
this queue for spot-checks and reports.

## 4. Requests (`/admin/requests`)

Monitor the parts-finder network: close spam requests or delete abusive ones. Quotation volume per
request shows network health (healthy requests collect 3-5 quotes).

## 5. Verification (`/admin/verification`)

Review business-verification applications (documents, PACRA reg, TPIN, NRC, address). **Approve**
grants the verified badge on the relevant profile automatically; **More info / Reject** requires a
note, which is stored and shown to the applicant. Verification is a human decision — payment of the
application fee never influences the outcome.

## 6. Payments (`/admin/payments`)

Every payment appears here with its reference, purpose and provider.

- **AWAITING_VERIFICATION** (manual MoMo/bank): confirm the reference with your mobile-money or
  bank statement, then **Verify & complete** — this is the only path that activates subscriptions,
  boosts, lead credits, storefronts and campaigns. If the reference cannot be found, **Mark failed**.
- **COMPLETED**: **Refund** (full amount, recorded and notified) — e.g. duplicate payments.
- Commission ledger: booking commissions are recorded on completion and collected via Payments.

Payment webhooks: when Flutterwave keys are configured, server-side transaction verification and
signed-webhook handling activate paid services without manual review.

## 7. Monetization (`/admin/monetization`) — the business control centre

- **Subscription plans** — edit monthly/yearly prices, listing limits and included lead credits per
  plan (Free / Starter K150 / Business K350 / Premium Dealer K750, mechanic and garage plans too).
  Changes take effect immediately at checkout; existing renewals keep their schedule.
- **Listing promotions** — prices/durations for boosts (3/7/14 days), homepage feature, category
  placement, urgent flags.
- **Lead credit packs** — credit quantities and prices.
- **Platform settings** — commission percentages (booking min/max/default), listing duration,
  free-plan extra listing fee, verification fee (and whether it's required), storefront price,
  manual payment instructions (put your real MoMo/bank details here), enabled payment providers,
  referral rewards, SMS flag, ad policy note.

## 8. Advertising (`/admin/ads`)

- Set placement prices (homepage top/middle/bottom, search results, category, yards, directory,
  product pages).
- Review campaigns: **Approve** makes a paid campaign live; **Reject** with a reason notifies the
  advertiser. Impressions/clicks are tracked per campaign and visible in the advertiser dashboard.
- Sponsored content is always labelled; keep the marketplace clean by rejecting misleading creatives.

## 9. Categories & data (`/admin/taxonomy`)

- **Categories**: add categories/subcategories (name, slug, parent, icon), disable/enable them.
- **Geography**: all 10 provinces and districts are preloaded; add new towns (with district and
  aliases) as they grow — buyers filter by these everywhere.
- **Vehicles**: add makes and models (year ranges, body type) to keep fitment search current.

## 10. CMS & content (`/admin/cms`)

- **Homepage sections**: show/hide any homepage block (categories, featured, request-a-part, fleet,
  shops, yards, mechanics, garages, provinces, brands, how-it-works, become-seller…).
- **Legal & info pages**: edit every policy page (`/p/...`) — terms, privacy, seller agreement,
  buyer guidelines, refund policy, prohibited items, fraud prevention, FAQs, etc.
- **Guides/blog**: publish articles for organic search traffic.

## 11. Reviews & reports (`/admin/reviews`)

- Reports from users (fake sellers, scams, stolen photos…) — **Resolve** or **Dismiss** with a note.
- Reviews — hide or delete abusive/fake reviews; verified-booking reviews are flagged.

## 12. Audit log & message log

- **Audit log** (`/admin/audit`): immutable record of every admin action (moderation, verification,
  payments, pricing changes, user actions) with actor, entity and metadata.
- **Message log** (`/admin/messages`): every email/SMS the platform generated. Entries stay QUEUED
  until SMTP/SMS providers are configured — nothing is silently "sent".

## Admin roles

| Role | Access |
| --- | --- |
| Super Administrator / Administrator | Everything |
| Moderator | Listings, requests, reviews, reports |
| Finance | Payments, monetization |
| Support | Users, bookings |
| Verification Officer | Verification queue |
| Advertising Manager | Ads |
| Content Manager | CMS, categories, geography, vehicles |

Set roles from **Users** (super-admins only). Assign staff as ADMIN users with the right `adminRole`.
