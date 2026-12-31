// Email template registry - the single source of truth.
// Templates are upserted into the DB on bootstrap so administrators can
// edit subject lines, copy and CTAs from Admin > Emails without code
// changes. User-generated values are always escaped at render time.
import "server-only";
import { siteUrl } from "./providers";
import type { TemplateDef } from "./types";

const U = siteUrl();

function t(
  key: string,
  category: TemplateDef["category"],
  name: string,
  subject: string,
  heading: string,
  body: string,
  opts: Partial<Pick<TemplateDef, "ctaText" | "ctaUrl" | "essential" | "pref" | "variables">> = {}
): TemplateDef {
  return { key, category, name, subject, heading, body, ...opts };
}

const DASH = "/dashboard";
const C = (path: string) => `${U}${path}`;

export const TEMPLATES: TemplateDef[] = [
  // ============ ACCOUNT (essential - never gated by preferences) ============
  t("account.welcome", "ACCOUNT", "Welcome email", "Welcome to Autoparts.co.zm, {{customer_name}}!", "Welcome aboard, {{customer_name}}!", `Your Autoparts.co.zm account is ready. You now have access to thousands of genuine and aftermarket spare parts, trusted breaking yards, mechanics and garages across all 10 provinces of Zambia.

**What you can do right now**
- Search parts by vehicle make, model and year
- Send one parts request and receive quotations from multiple suppliers
- Save favourites and follow your enquiries in your dashboard

If you did not create this account, please contact ${"{{support_email}}"} immediately.`, { ctaText: "Go to your dashboard", ctaUrl: `${C(DASH)}`, essential: true, variables: ["customer_name"] }),

  t("account.verify_email", "ACCOUNT", "Email verification", "Verify your email address", "Confirm your email address", `Welcome to Autoparts.co.zm! Please confirm this email address belongs to you by entering the verification code below in your browser, or clicking the button.

**Verification code: {{verification_code}}**

This code expires at {{expiry_date}}. If you did not sign up, you can safely ignore this email.`, { ctaText: "Verify my email", ctaUrl: "{{verification_url}}", essential: true, variables: ["customer_name", "verification_code", "verification_url", "expiry_date"] }),

  t("account.otp", "ACCOUNT", "OTP verification", "Your verification code: {{otp_code}}", "One-time verification code", `Use the one-time password (OTP) below to complete your sign-in or account action.

**OTP: {{otp_code}}**

The code expires at {{expiry_date}} and can be used once. Never share this code with anyone - the Autoparts.co.zm team will never ask for it.`, { essential: true, variables: ["otp_code", "expiry_date"] }),

  t("account.password_reset", "ACCOUNT", "Password reset request", "Reset your password", "Password reset requested", `We received a request to reset the password for the account linked to this email address. Click the button below to choose a new password.

**Reset code: {{reset_code}}**

This link and code are single-use and expire at {{expiry_date}}. If you did not request a reset, your password remains unchanged - you can safely ignore this email or contact {{support_email}} if you are concerned.`, { ctaText: "Choose a new password", ctaUrl: "{{reset_url}}", essential: true, variables: ["customer_name", "reset_code", "reset_url", "expiry_date"] }),

  t("account.password_changed", "ACCOUNT", "Password changed", "Your password was changed", "Password successfully changed", `The password for your Autoparts.co.zm account was changed successfully at {{changed_at}}.

If you made this change, no action is needed. **If you did not authorise this change**, your account may be at risk - please reset your password immediately and contact {{support_email}}.`, { ctaText: "Secure my account", ctaUrl: `${C("/forgot-password")}`, essential: true, variables: ["customer_name", "changed_at"] }),

  t("account.new_login", "ACCOUNT", "New login notification", "New sign-in to your account", "New sign-in detected", `Your account was just signed in from a device we have not seen recently.

**Device:** {{device}}
**When:** {{login_at}}

If this was you, you can ignore this message. If you do not recognise this activity, change your password right away and contact {{support_email}}.`, { ctaText: "Review account security", ctaUrl: `${C("/dashboard/settings")}`, essential: true, variables: ["customer_name", "device", "login_at"] }),

  t("account.suspicious_login", "ACCOUNT", "Suspicious login alert", "Unusual sign-in activity on your account", "Security alert: unusual sign-in", `We detected a sign-in to your account shortly after one or more failed password attempts. This can be a sign that someone else knows your password.

**Device:** {{device}}
**When:** {{login_at}}

**What you should do now**
- Change your password immediately using the button below
- Review your recent activity and contact details
- Contact {{support_email}} if you need assistance`, { ctaText: "Reset my password now", ctaUrl: `${C("/forgot-password")}`, essential: true, variables: ["customer_name", "device", "login_at"] }),

  t("account.email_changed", "ACCOUNT", "Email address changed", "Your email address was updated", "Email address changed", `The email address on your account was changed.

**New email address:** {{new_email}}
**Changed at:** {{changed_at}}

This address will now receive all account communication. If you did not make this change, contact {{support_email}} immediately so we can secure your account.`, { ctaText: "Review my account", ctaUrl: `${C("/dashboard/settings")}`, essential: true, variables: ["customer_name", "new_email", "changed_at"] }),

  t("account.phone_changed", "ACCOUNT", "Phone number changed", "Your phone number was updated", "Phone number changed", `The phone number on your account was changed.

**New phone number:** {{new_phone}}
**Changed at:** {{changed_at}}

If you did not make this change, contact {{support_email}} immediately.`, { ctaText: "Review my account", ctaUrl: `${C("/dashboard/settings")}`, essential: true, variables: ["customer_name", "new_phone", "changed_at"] }),

  t("account.activated", "ACCOUNT", "Account activated", "Your account is active again", "Account activated", `Good news - your Autoparts.co.zm account has been reactivated and is fully operational.

You can sign in and continue buying and selling as usual. If you have any questions, we are happy to help at {{support_email}}.`, { ctaText: "Sign in", ctaUrl: `${C("/login")}`, essential: true, variables: ["customer_name"] }),

  t("account.suspended", "ACCOUNT", "Account suspended", "Your account has been suspended", "Account suspended", `Your Autoparts.co.zm account has been suspended and cannot be used while the suspension is in place.

**Reason:** {{reason}}

During suspension you cannot post listings, send enquiries or complete purchases. If you believe this was made in error, reply to this email or contact {{support_email}} to appeal.`, { ctaText: "Contact support", ctaUrl: `mailto:{{support_email}}`, essential: true, variables: ["customer_name", "reason"] }),

  t("account.reinstated", "ACCOUNT", "Account reinstated", "Your suspension has been lifted", "Account reinstated", `The suspension on your Autoparts.co.zm account has been lifted following review. Your account is active again.

**Notes from our team:** {{notes}}

Welcome back - we look forward to seeing you on the marketplace.`, { ctaText: "Sign in", ctaUrl: `${C("/login")}`, essential: true, variables: ["customer_name", "notes"] }),

  t("account.deletion", "ACCOUNT", "Account deletion", "Your account has been deleted", "Account deletion confirmed", `Your Autoparts.co.zm account and associated personal data have been deleted as requested at {{deleted_at}}.

Some transaction and financial records are retained where required by Zambian law, in line with our Privacy Policy. If this deletion was not requested by you, contact {{support_email}} urgently.`, { essential: true, variables: ["customer_name", "deleted_at"] }),

  // ============ SELLER ============
  t("seller.registered", "SELLER", "Seller registration", "Your seller account is ready", "Welcome to the seller community, {{customer_name}}!", `Your seller account has been created. You can now list spare parts, reach buyers across Zambia and manage everything from your dashboard.

**Suggested first steps**
- Complete your business profile so buyers know who they are dealing with
- Post your first listings with real photos - they perform far better
- Consider a plan upgrade for more listing capacity and priority placement

Our seller success team is available at {{support_email}}.`, { ctaText: "Open seller dashboard", ctaUrl: `${C(DASH)}`, pref: "businessUpdates", variables: ["customer_name"] }),

  t("seller.business_profile", "SELLER", "Business profile created", "Your business profile is live", "Business profile created", `Your business profile for **{{business_display_name}}** is now live on the marketplace.

Buyers can find your business in the directory, view your contact details and reach you directly. Keep your details up to date in your dashboard.`, { ctaText: "View my business profile", ctaUrl: "{{profile_url}}", pref: "businessUpdates", variables: ["customer_name", "business_display_name", "profile_url"] }),

  t("seller.listing_submitted", "SELLER", "Listing submitted", "Listing submitted for review: {{listing_title}}", "Listing received", `We have received your listing **{{listing_title}}** ({{category_name}}, {{price}}).

Our moderation team typically reviews new listings within a few hours. You will receive an email as soon as a decision is made.`, { ctaText: "View my listings", ctaUrl: `${C("/dashboard/listings")}`, pref: "businessUpdates", variables: ["customer_name", "listing_title", "category_name", "price"] }),

  t("seller.listing_approved", "SELLER", "Listing approved", "Approved: {{listing_title}}", "Listing approved", `Great news - **{{listing_title}}** has passed moderation and is now live on the marketplace.

Buyers searching in {{category_name}} and your town can now find it. Listings with more photos and complete vehicle-fitment details sell noticeably faster.`, { ctaText: "View live listing", ctaUrl: "{{listing_url}}", pref: "businessUpdates", variables: ["customer_name", "listing_title", "category_name", "listing_url"] }),

  t("seller.listing_rejected", "SELLER", "Listing rejected", "Not approved: {{listing_title}}", "Listing not approved", `Unfortunately **{{listing_title}}** did not pass moderation and is not live.

**Reason:** {{reason}}

You can edit the listing to address the issue and resubmit it at any time. Common fixes include clearer photos, accurate condition descriptions and correct part numbers.`, { ctaText: "Edit and resubmit", ctaUrl: "{{edit_url}}", pref: "businessUpdates", variables: ["customer_name", "listing_title", "reason", "edit_url"] }),

  t("seller.listing_needs_changes", "SELLER", "Listing requires modification", "Action needed: {{listing_title}}", "Your listing needs a few changes", `Our team reviewed **{{listing_title}}** and it needs small changes before it can go live.

**Requested changes:** {{reason}}

Edit the listing, apply the requested changes and resubmit - our team will review it again quickly.`, { ctaText: "Edit listing", ctaUrl: "{{edit_url}}", pref: "businessUpdates", variables: ["customer_name", "listing_title", "reason", "edit_url"] }),

  t("seller.listing_published", "SELLER", "Listing published", "Now live: {{listing_title}}", "Your listing is live", `**{{listing_title}}** is now published and visible to buyers across Zambia.

Track views, enquiries and favourites from your dashboard. Consider a 3-day boost (K30) if you want it featured at the top of search results.`, { ctaText: "Track performance", ctaUrl: `${C("/dashboard/listings")}`, pref: "businessUpdates", variables: ["customer_name", "listing_title"] }),

  t("seller.listing_expiring", "SELLER", "Listing expiring soon", "Expiring soon: {{listing_title}}", "Your listing expires soon", `**{{listing_title}}** is scheduled to expire on {{expiry_date}}.

Renew it now to stay visible to buyers - renewing keeps your views, favourites and history intact.`, { ctaText: "Renew listing", ctaUrl: `${C("/dashboard/listings")}`, pref: "businessUpdates", variables: ["customer_name", "listing_title", "expiry_date"] }),

  t("seller.listing_expired", "SELLER", "Listing expired", "Expired: {{listing_title}}", "Listing expired", `**{{listing_title}}** has expired and is no longer visible to buyers.

If the part is still available, relist it in a few clicks. If it sold elsewhere, remember to keep your dashboard tidy so buyers always see accurate stock.`, { ctaText: "Relist this part", ctaUrl: `${C("/dashboard/listings")}`, pref: "businessUpdates", variables: ["customer_name", "listing_title"] }),

  t("seller.listing_renewed", "SELLER", "Listing renewed", "Renewed: {{listing_title}}", "Listing renewed", `**{{listing_title}}** has been renewed and is active until {{expiry_date}}.

Your listing history, views and favourites carry over - nothing was lost.`, { ctaText: "View listing", ctaUrl: "{{listing_url}}", pref: "businessUpdates", variables: ["customer_name", "listing_title", "expiry_date", "listing_url"] }),

  t("seller.listing_sold", "SELLER", "Listing marked sold", "Sold: {{listing_title}}", "Congratulations on the sale!", `**{{listing_title}}** has been marked as sold on {{sold_at}}.

**Next steps**
- Arrange safe handover and payment with your buyer
- Keep conversations on-platform for your own protection
- Leave the listing visible as sold, or relist similar stock`, { ctaText: "Manage my listings", ctaUrl: `${C("/dashboard/listings")}`, pref: "businessUpdates", variables: ["customer_name", "listing_title", "sold_at"] }),

  t("seller.new_enquiry", "SELLER", "New product enquiry", "New enquiry about {{listing_title}}", "A buyer is interested in your part", `**{{buyer_name}}** sent an enquiry about **{{listing_title}}**.

**Message preview:** {{message_preview}}

Respond quickly - replies within the first hour dramatically improve your chance of a sale. Reply from your dashboard to keep the conversation protected.`, { ctaText: "Reply to enquiry", ctaUrl: "{{reply_url}}", pref: "businessUpdates", variables: ["customer_name", "buyer_name", "listing_title", "message_preview", "reply_url"] }),

  t("seller.new_quotation_request", "SELLER", "New quotation request", "New parts request: {{request_title}}", "New parts request near {{town_name}}", `A buyer published a parts request that matches your stock profile:

**{{request_title}}**
Part: {{part_needed}} · Vehicle: {{vehicle}} · Urgency: {{urgency}}

Submit your quotation from your dashboard. One lead credit ({{credit_cost}}) is used when you respond. Fast, competitive quotes win most requests.`, { ctaText: "Submit quotation", ctaUrl: "{{quote_url}}", pref: "businessUpdates", variables: ["customer_name", "request_title", "part_needed", "vehicle", "urgency", "town_name", "credit_cost", "quote_url"] }),

  t("seller.new_message", "SELLER", "New message", "New message from {{from_name}}", "You have a new message", `**{{from_name}}** sent you a message regarding {{context}}.

**Preview:** {{message_preview}}

Sign in to reply. Keeping the conversation on-platform protects you against fraud.`, { ctaText: "Open conversation", ctaUrl: "{{reply_url}}", pref: "businessUpdates", variables: ["customer_name", "from_name", "context", "message_preview", "reply_url"] }),

  t("seller.new_favourite", "SELLER", "New favourite", "Someone saved your listing: {{listing_title}}", "Your listing was favourited", `A buyer added **{{listing_title}}** to their favourites. Favourited listings are revisited often - a quick price check or bump can convert this interest into a sale.`, { ctaText: "View listing", ctaUrl: "{{listing_url}}", pref: null, variables: ["customer_name", "listing_title", "listing_url"] }),

  t("seller.verification_submitted", "SELLER", "Verification submitted", "Verification application received: {{business_display_name}}", "Verification application received", `We have received your business verification application for **{{business_display_name}}**.

Our trust & safety team reviews applications within 2-3 business days. We may request additional documents by email. Payment of the application fee does not guarantee approval.`, { ctaText: "View application status", ctaUrl: `${C("/dashboard/verification")}`, pref: "businessUpdates", variables: ["customer_name", "business_display_name"] }),

  t("seller.verification_approved", "SELLER", "Verification approved", "You are now a verified business!", "Verification approved", `Congratulations - **{{business_display_name}}** is now verified on Autoparts.co.zm.

Your public profile, listings and directory entries now display the verified badge. Verified businesses receive significantly more enquiries.`, { ctaText: "See your verified profile", ctaUrl: "{{profile_url}}", pref: null, variables: ["customer_name", "business_display_name", "profile_url"] }),

  t("seller.verification_rejected", "SELLER", "Verification rejected", "Verification not approved", "Verification application declined", `After review, we could not approve verification for **{{business_display_name}}** at this time.

**Reason:** {{reason}}

You are welcome to apply again once the issue is addressed. Contact {{support_email}} if you would like more detail.`, { ctaText: "Contact support", ctaUrl: `mailto:{{support_email}}`, pref: null, variables: ["customer_name", "business_display_name", "reason"] }),

  t("seller.verification_documents", "SELLER", "Additional documents requested", "Documents needed for your verification", "Additional documents requested", `Our team needs a little more information to complete verification for **{{business_display_name}}**.

**Requested:** {{reason}}

Please upload the documents from your dashboard. Your application will resume as soon as they arrive.`, { ctaText: "Upload documents", ctaUrl: `${C("/dashboard/verification")}`, pref: null, variables: ["customer_name", "business_display_name", "reason"] }),

  // ============ BILLING ============
  t("billing.subscription_purchased", "BILLING", "Subscription purchased", "Order received: {{plan_name}} subscription", "Order received - thank you!", `We have received your order for the **{{plan_name}}** subscription ({{billing_period}}).

**Amount:** {{amount}} {{currency}}
**Payment reference:** {{payment_reference}}

Your subscription activates as soon as the payment is confirmed. You can follow the status in your billing dashboard.`, { ctaText: "View billing", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "plan_name", "billing_period", "amount", "currency", "payment_reference"] }),

  t("billing.subscription_activated", "BILLING", "Subscription activated", "{{plan_name}} is now active", "Subscription activated", `Your **{{plan_name}}** subscription is active. Your listing allowance and benefits are unlocked immediately.

**Valid until:** {{expiry_date}}

Manage your plan, invoices and receipts any time from your billing dashboard.`, { ctaText: "Open billing dashboard", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.payment_successful", "BILLING", "Payment successful", "Payment confirmed: {{amount}} {{currency}}", "Payment confirmed", `Your payment has been verified and completed.

**Amount:** {{amount}} {{currency}}
**Method:** {{method_label}}
**Reference:** {{payment_reference}}
**Receipt:** {{receipt_number}}

A full receipt is attached to your billing dashboard and was sent as a separate email.`, { ctaText: "View receipt", ctaUrl: "{{receipt_url}}", pref: null, variables: ["customer_name", "amount", "currency", "method_label", "payment_reference", "receipt_number", "receipt_url"] }),

  t("billing.payment_failed", "BILLING", "Payment failed", "Payment did not go through", "Payment unsuccessful", `Unfortunately your payment of **{{amount}} {{currency}}** could not be completed.

**Reference:** {{payment_reference}}
**Reason:** {{failure_reason}}

No money has left your account. You can retry the payment with the same or a different method - your order is waiting. If the issue persists, contact {{support_email}}.`, { ctaText: "Retry payment", ctaUrl: "{{retry_url}}", pref: null, variables: ["customer_name", "amount", "currency", "payment_reference", "failure_reason", "retry_url"] }),

  t("billing.subscription_expiring_7", "BILLING", "Subscription expiring in 7 days", "{{plan_name}} expires in 7 days", "Your subscription expires in 7 days", `Your **{{plan_name}}** subscription ends on **{{expiry_date}}**.

Renew before expiry to keep your listing allowance, priority placement and benefits uninterrupted.`, { ctaText: "Renew now", ctaUrl: `${C("/dashboard/billing")}`, pref: "businessUpdates", variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.subscription_expiring_3", "BILLING", "Subscription expiring in 3 days", "{{plan_name}} expires in 3 days", "Your subscription expires in 3 days", `Your **{{plan_name}}** subscription ends on **{{expiry_date}}** - three days from now.

Renew today so your listings never lose visibility.`, { ctaText: "Renew now", ctaUrl: `${C("/dashboard/billing")}`, pref: "businessUpdates", variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.subscription_expiring_1", "BILLING", "Subscription expiring tomorrow", "{{plan_name}} expires tomorrow", "Last day: your subscription expires tomorrow", `Your **{{plan_name}}** subscription ends **tomorrow, {{expiry_date}}**.

This is the final reminder before expiry. Renew now to avoid interruption.`, { ctaText: "Renew now", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.subscription_expired", "BILLING", "Subscription expired", "{{plan_name}} has expired", "Subscription expired", `Your **{{plan_name}}** subscription expired on {{expiry_date}}.

Your account is now on the free tier: listing creation is paused until you renew, and existing listings remain visible. Renew to restore your full allowance instantly.`, { ctaText: "Renew subscription", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.subscription_renewed", "BILLING", "Subscription renewed", "{{plan_name}} renewed until {{expiry_date}}", "Subscription renewed - thank you!", `Your **{{plan_name}}** subscription has been renewed and is now valid until **{{expiry_date}}**.

**Amount charged:** {{amount}} {{currency}}
**Receipt:** {{receipt_number}}`, { ctaText: "View receipt", ctaUrl: "{{receipt_url}}", pref: null, variables: ["customer_name", "plan_name", "expiry_date", "amount", "currency", "receipt_number", "receipt_url"] }),

  t("billing.subscription_cancelled", "BILLING", "Subscription cancelled", "Your subscription has been cancelled", "Subscription cancelled", `Your **{{plan_name}}** subscription has been cancelled as requested and will remain active until {{expiry_date}}.

After that date your account moves to the free tier. You can resubscribe at any time - we would be grateful to hear what we could improve at {{support_email}}.`, { ctaText: "Resubscribe", ctaUrl: `${C("/pricing")}`, pref: null, variables: ["customer_name", "plan_name", "expiry_date"] }),

  t("billing.plan_upgraded", "BILLING", "Plan upgraded", "Welcome to {{plan_name}}", "Plan upgraded", `You have upgraded to the **{{plan_name}}** plan. Your new limits and benefits are active immediately.

**Effective from:** {{effective_date}}

Enjoy the extra capacity - and let us know how the new plan is working for you.`, { ctaText: "See what is included", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "plan_name", "effective_date"] }),

  t("billing.plan_downgraded", "BILLING", "Plan downgraded", "Your plan change is scheduled", "Plan downgrade confirmed", `Your downgrade from **{{old_plan}}** to **{{new_plan}}** has been recorded and takes effect on {{effective_date}}, at the end of your current billing period.

Until then, your current plan benefits remain fully active.`, { ctaText: "Review plans", ctaUrl: `${C("/pricing")}`, pref: null, variables: ["customer_name", "old_plan", "new_plan", "effective_date"] }),

  t("billing.invoice_generated", "BILLING", "Invoice generated", "Invoice {{invoice_ref}} from Autoparts.co.zm", "Invoice {{invoice_ref}}", `An invoice has been issued to your account.

**Invoice:** {{invoice_ref}}
**Description:** {{description}}
**Amount:** {{amount}} {{currency}}
**Status:** {{invoice_status}}

All invoices are available in your billing dashboard with matching receipts once paid.`, { ctaText: "Open billing dashboard", ctaUrl: `${C("/dashboard/billing")}`, pref: null, variables: ["customer_name", "invoice_ref", "description", "amount", "currency", "invoice_status"] }),

  t("billing.payment_receipt", "BILLING", "Payment receipt", "Receipt {{receipt_number}} - {{amount}} {{currency}}", "Your payment receipt", `Thank you for your payment. Here is your official receipt.

**Description:** {{description}}
**Amount paid:** {{amount}} {{currency}}
**Payment method:** {{method_label}}
**Payment reference:** {{payment_reference}}
**Receipt number:** {{receipt_number}}
**Order/subscription reference:** {{order_reference}}
**Status:** {{payment_status}}

You can download the PDF receipt at any time from the link below. This receipt is generated automatically once your payment is verified server-side.`, { ctaText: "Download PDF receipt", ctaUrl: "{{receipt_pdf_url}}", essential: true, variables: ["customer_name", "description", "amount", "currency", "method_label", "payment_reference", "receipt_number", "order_reference", "payment_status", "receipt_pdf_url"] }),

  t("billing.refund_initiated", "BILLING", "Refund initiated", "Refund initiated for {{amount}} {{currency}}", "Refund initiated", `We have initiated a refund on your payment **{{payment_reference}}**.

**Refund amount:** {{amount}} {{currency}}
**Reason:** {{reason}}

Refunds are returned via the original payment method and typically appear within 3-10 business days, depending on your bank or mobile money provider.`, { pref: null, variables: ["customer_name", "amount", "currency", "payment_reference", "reason"] }),

  t("billing.refund_completed", "BILLING", "Refund completed", "Refund completed: {{amount}} {{currency}}", "Refund completed", `Your refund has been processed by the payment provider and is on its way back to your account.

**Refund amount:** {{amount}} {{currency}}
**Original payment:** {{payment_reference}}
**Completed at:** {{completed_at}}

If you do not see the funds within 10 business days, contact {{support_email}} and we will trace it with the provider.`, { pref: null, variables: ["customer_name", "amount", "currency", "payment_reference", "completed_at"] }),

  t("billing.ad_package_purchased", "BILLING", "Advertising package purchased", "Your advertising campaign is queued for review", "Advertising package purchased", `Payment for your advertising package (**{{package_name}}**) has been received.

**Amount:** {{amount}} {{currency}}
**Reference:** {{payment_reference}}

Our advertising team reviews new campaigns within one business day. Once approved, your campaign goes live on the placements you selected.`, { ctaText: "Open advertising dashboard", ctaUrl: `${C("/dashboard/ads")}`, pref: null, variables: ["customer_name", "package_name", "amount", "currency", "payment_reference"] }),

  t("billing.featured_activated", "BILLING", "Featured listing activated", "Boost is live: {{listing_title}}", "Featured listing activated", `Your **{{promotion_name}}** promotion for **{{listing_title}}** is now live for {{duration_days}} days (until {{expiry_date}}).

Boosted listings appear above standard results and typically receive several times more views.`, { ctaText: "View my listing", ctaUrl: "{{listing_url}}", pref: null, variables: ["customer_name", "promotion_name", "listing_title", "duration_days", "expiry_date", "listing_url"] }),

  t("billing.leads_purchased", "BILLING", "Lead credits purchased", "{{credits}} lead credits added", "Lead credits purchased", `{{credits}} lead credits have been added to your account.

**Amount:** {{amount}} {{currency}}
**New balance:** {{new_balance}} credits
**Receipt:** {{receipt_number}}

Lead credits are consumed when you respond to parts requests from buyers.`, { ctaText: "Open leads dashboard", ctaUrl: `${C("/dashboard/leads")}`, pref: null, variables: ["customer_name", "credits", "amount", "currency", "new_balance", "receipt_number"] }),

  t("billing.leads_low", "BILLING", "Lead credits running low", "You have {{balance}} lead credits left", "Lead credits running low", `Your lead credit balance is down to **{{balance}} credits**.

When credits run out you will not be able to respond to new parts requests - buyers take their business to whoever answers first. Top up now to keep your pipeline full.`, { ctaText: "Top up credits", ctaUrl: `${C("/dashboard/leads")}`, pref: "businessUpdates", variables: ["customer_name", "balance"] }),

  // ============ BUYER ============
  t("buyer.request_submitted", "BUYER", "Parts request submitted", "Parts request received: {{request_title}}", "Parts request received", `Your parts request **{{request_title}}** has been published.

**Part needed:** {{part_needed}}
**Vehicle:** {{vehicle}}
**Reference:** {{request_reference}}

We are matching your request to sellers, breaking yards and suppliers in {{town_name}} and across Zambia. You will receive an email as quotations arrive.`, { ctaText: "Track my request", ctaUrl: "{{request_url}}", pref: null, variables: ["customer_name", "request_title", "part_needed", "vehicle", "request_reference", "town_name", "request_url"] }),

  t("buyer.request_distributed", "BUYER", "Request distributed", "Your request was sent to {{supplier_count}} suppliers", "Request sent to suppliers", `Your parts request **{{request_title}}** has been distributed to **{{supplier_count}}** matched sellers and breaking yards.

Quotations usually start arriving within the hour. You will be notified by email for each quotation received - compare them side by side in your dashboard.`, { ctaText: "See my request", ctaUrl: "{{request_url}}", pref: null, variables: ["customer_name", "request_title", "supplier_count", "request_url"] }),

  t("buyer.quotation_received", "BUYER", "New quotation received", "New quotation: {{price}} for {{part_needed}}", "New quotation on your parts request", `**{{business_display_name}}** responded to your request **{{request_title}}** with a quotation.

**Quoted price:** {{price}} {{currency}}
**Condition:** {{condition}}
**Availability:** {{availability}}

Compare all quotations in your dashboard before deciding. Keep payment on-platform for your protection.`, { ctaText: "Compare quotations", ctaUrl: "{{request_url}}", pref: null, variables: ["customer_name", "business_display_name", "request_title", "part_needed", "price", "currency", "condition", "availability", "request_url"] }),

  t("buyer.quotation_accepted", "SELLER", "Your quotation was accepted", "Accepted: {{buyer_name}} accepted your quotation", "Quotation accepted", `**{{buyer_name}}** accepted your quotation for **{{request_title}}**.

**Reference:** {{request_ref}}
**Quoted price:** {{price}}

Arrange collection or delivery with the buyer directly, and always confirm payment before releasing parts.`, { ctaText: "Open the request", ctaUrl: "{{request_url}}", pref: null, essential: true, variables: ["customer_name", "request_title", "request_ref", "buyer_name", "price", "request_url"] }),

  t("buyer.enquiry_response", "BUYER", "Seller responded to enquiry", "Response about {{listing_title}}", "The seller replied to your enquiry", `The seller replied to your enquiry about **{{listing_title}}**.

**Reply preview:** {{message_preview}}

Continue the conversation in your dashboard - and remember to inspect before paying and meet in a safe, public location.`, { ctaText: "Read and reply", ctaUrl: "{{reply_url}}", pref: null, variables: ["customer_name", "listing_title", "message_preview", "reply_url"] }),

  t("buyer.booking_submitted", "BUYER", "Booking request submitted", "Booking request sent to {{provider_name}}", "Booking request submitted", `Your service booking with **{{provider_name}}** has been submitted.

**Service:** {{service_name}}
**Preferred date:** {{preferred_date}}
**Reference:** {{booking_reference}}

The provider typically confirms within a few hours. You will receive an email as soon as they respond.`, { ctaText: "Track my booking", ctaUrl: "{{booking_url}}", pref: null, variables: ["customer_name", "provider_name", "service_name", "preferred_date", "booking_reference", "booking_url"] }),

  t("buyer.booking_accepted", "BUYER", "Booking accepted", "Confirmed: {{provider_name}} accepted your booking", "Booking confirmed", `**{{provider_name}}** has confirmed your booking.

**Service:** {{service_name}}
**Scheduled for:** {{preferred_date}}
**Reference:** {{booking_reference}}

If the provider quoted a price, complete the payment from your dashboard to lock the slot in.`, { ctaText: "View booking", ctaUrl: "{{booking_url}}", pref: null, variables: ["customer_name", "provider_name", "service_name", "preferred_date", "booking_reference", "booking_url"] }),

  t("buyer.booking_rejected", "BUYER", "Booking declined", "{{provider_name}} cannot take this booking", "Booking declined by provider", `Unfortunately **{{provider_name}}** cannot take your booking on {{preferred_date}}.

**Their note:** {{note}}

Browse other verified mechanics and garages and rebook - most providers have availability within a day or two.`, { ctaText: "Find another provider", ctaUrl: `${C("/mechanics")}`, pref: null, variables: ["customer_name", "provider_name", "preferred_date", "note"] }),

  t("buyer.booking_rescheduled", "BUYER", "Booking rescheduled", "Booking moved to {{new_date}}", "Booking rescheduled", `Your booking with **{{provider_name}}** has been rescheduled.

**New date/time:** {{new_date}}
**Reference:** {{booking_reference}}

If the new time does not suit you, contact the provider or reschedule from your dashboard.`, { ctaText: "View booking", ctaUrl: "{{booking_url}}", pref: null, variables: ["customer_name", "provider_name", "new_date", "booking_reference", "booking_url"] }),

  t("buyer.booking_cancelled", "BUYER", "Booking cancelled", "Booking {{booking_reference}} cancelled", "Booking cancelled", `Your booking with **{{provider_name}}** scheduled for {{preferred_date}} has been cancelled.

**Reason:** {{reason}}

Any payment made for this booking will be refunded per our Refund Policy.`, { ctaText: "Book again", ctaUrl: `${C("/mechanics")}`, pref: null, variables: ["customer_name", "provider_name", "preferred_date", "reason"] }),

  t("buyer.booking_reminder", "BUYER", "Booking reminder", "Reminder: {{service_name}} tomorrow with {{provider_name}}", "Your booking is coming up", `A friendly reminder about your upcoming booking.

**Service:** {{service_name}}
**Provider:** {{provider_name}}
**When:** {{preferred_date}}
**Reference:** {{booking_reference}}

Need to reschedule? Do it from your dashboard at least a few hours in advance.`, { ctaText: "View booking", ctaUrl: "{{booking_url}}", pref: "bookingReminders", variables: ["customer_name", "service_name", "provider_name", "preferred_date", "booking_reference", "booking_url"] }),

  t("buyer.booking_completed", "BUYER", "Booking completed", "How was your service from {{provider_name}}?", "Booking completed", `Your booking {{booking_reference}} with **{{provider_name}}** has been marked complete.

We hope everything went smoothly. Your feedback keeps the marketplace trustworthy for everyone.`, { ctaText: "Leave a review", ctaUrl: "{{review_url}}", pref: null, variables: ["customer_name", "provider_name", "booking_reference", "review_url"] }),

  t("buyer.review_request", "BUYER", "Review request", "Share your experience with {{provider_name}}", "How did we do?", `You recently completed a booking with **{{provider_name}}** on {{completed_at}}.

An honest review - good or bad - helps other motorists and helps good providers stand out. It takes under a minute.`, { ctaText: "Write a review", ctaUrl: "{{review_url}}", pref: "businessUpdates", variables: ["customer_name", "provider_name", "completed_at", "review_url"] }),

  t("buyer.review_submitted", "BUYER", "Review submitted", "Thank you for your review", "Review submitted - thank you!", `Your review of **{{provider_name}}** has been published. Reviews like yours make Autoparts.co.zm the most trusted place in Zambia to find automotive help.

You can edit your review from your dashboard at any time.`, { pref: null, variables: ["customer_name", "provider_name"] }),

  t("buyer.dispute_update", "BUYER", "Dispute update", "Update on your dispute ({{dispute_reference}})", "Update on your dispute", `There is an update on the dispute you reported.

**Status:** {{status}}
**Note:** {{note}}

Our trust & safety team handles each case personally. If you have more evidence or questions, reply to this email or contact {{support_email}}.`, { essential: true, variables: ["customer_name", "dispute_reference", "status", "note"] }),

  // ============ ADMIN ALERTS ============
  t("admin.verification_application", "ADMIN", "Admin: verification application", "New verification application: {{business_display_name}}", "New business verification application", `A business verification application was submitted and awaits review.

**Business:** {{business_display_name}}
**Badge:** {{badge_type}}
**Applicant:** {{applicant_name}} ({{applicant_email}})

Review it in the admin verification queue.`, { ctaText: "Open verification queue", ctaUrl: `${C("/admin/verification")}`, essential: true, variables: ["business_display_name", "badge_type", "applicant_name", "applicant_email"] }),

  t("admin.suspicious_activity", "ADMIN", "Admin: suspicious activity", "Suspicious activity detected", "Suspicious activity detected", `The platform flagged suspicious activity:

**Type:** {{activity_type}}
**Detail:** {{detail}}
**Related user:** {{user_label}}
**When:** {{event_time}}

Investigate from the admin panel. This alert can be configured under Admin > Emails > Settings.`, { ctaText: "Open admin panel", ctaUrl: `${C("/admin")}`, essential: true, variables: ["activity_type", "detail", "user_label", "event_time"] }),

  t("admin.fraud_report", "ADMIN", "Admin: fraud report", "Fraud report submitted", "New fraud report", `A user submitted a fraud report that requires review.

**Reported by:** {{reporter_label}}
**Target:** {{target_label}}
**Reason:** {{reason}}

Reports must be reviewed within one business day per policy.`, { ctaText: "Open reports queue", ctaUrl: `${C("/admin/reviews")}`, essential: true, variables: ["reporter_label", "target_label", "reason"] }),

  t("admin.payment_webhook_failure", "ADMIN", "Admin: webhook failure", "Payment webhook failure", "Payment webhook failure", `A payment webhook could not be processed - this can delay activations and needs attention.

**Provider:** {{provider}}
**Event type:** {{event_type}}
**Error:** {{error}}

Webhook logs and payloads are available under Admin > Payment Management > Webhook Logs.`, { ctaText: "Inspect webhook logs", ctaUrl: `${C("/admin/payments/webhooks")}`, essential: true, variables: ["provider", "event_type", "error"] }),

  t("admin.repeated_payment_failures", "ADMIN", "Admin: repeated payment failures", "Repeated payment failures on {{provider}}", "Repeated payment failures", `The payment provider **{{provider}}** recorded repeated failures in the last hour:

**Failed payments:** {{failure_count}}
**Success rate:** {{success_rate}}
**Most common reason:** {{common_reason}}

Check provider health under Admin > Payment Management. Consider enabling the secondary provider for affected methods.`, { ctaText: "Open payment health", ctaUrl: `${C("/admin/payments")}`, essential: true, variables: ["provider", "failure_count", "success_rate", "common_reason"] }),

  t("admin.unusual_payment_activity", "ADMIN", "Admin: unusual payment activity", "Unusual payment activity detected", "Unusual payment activity", `The platform detected unusual payment patterns that warrant review:

**Pattern:** {{pattern}}
**Detail:** {{detail}}
**When:** {{event_time}}

Examples: rapid-fire attempts on one account, mismatched currencies, or abnormal amounts.`, { ctaText: "Review transactions", ctaUrl: `${C("/admin/payments")}`, essential: true, variables: ["pattern", "detail", "event_time"] }),

  t("admin.new_advertiser", "ADMIN", "Admin: new advertiser", "New advertiser registered", "New advertiser registered", `A new advertiser signed up and may need onboarding or a custom package.

**Advertiser:** {{advertiser_name}} ({{advertiser_email}})

Reach out via the admin advertising dashboard.`, { ctaText: "Open advertising admin", ctaUrl: `${C("/admin/ads")}`, essential: true, variables: ["advertiser_name", "advertiser_email"] }),

  t("admin.new_campaign", "ADMIN", "Admin: new campaign", "New advertising campaign submitted", "New advertising campaign", `A paid advertising campaign was submitted and is awaiting review.

**Advertiser:** {{advertiser_name}}
**Placement:** {{placement}}
**Budget:** {{amount}} {{currency}}

Approve or reject it from the advertising admin.`, { ctaText: "Review campaign", ctaUrl: `${C("/admin/ads")}`, essential: true, variables: ["advertiser_name", "placement", "amount", "currency"] }),

  t("admin.refund_request", "ADMIN", "Admin: refund request", "Refund request: {{payment_reference}}", "New refund request", `A refund was requested (or initiated automatically) and needs finance review.

**Payment:** {{payment_reference}}
**Amount:** {{amount}} {{currency}}
**Reason:** {{reason}}

Process refunds under Admin > Payment Management > Refunds.`, { ctaText: "Open refunds", ctaUrl: `${C("/admin/payments/refunds")}`, essential: true, variables: ["payment_reference", "amount", "currency", "reason"] }),

  t("admin.support_ticket", "ADMIN", "Admin: support ticket", "New support ticket: {{subject}}", "New support ticket", `A new support ticket arrived.

**From:** {{from_label}}
**Subject:** {{subject}}
**Priority:** {{priority}}

Respond within one business day per SLA.`, { ctaText: "Open messages", ctaUrl: `${C("/admin/messages")}`, essential: true, variables: ["from_label", "subject", "priority"] }),

  t("admin.critical_error", "ADMIN", "Admin: critical error", "Critical application error", "Critical application error", `A critical error occurred in the application:

**Component:** {{component}}
**Error:** {{error}}
**When:** {{event_time}}

This alert cannot be disabled - it is essential for platform reliability.`, { essential: true, variables: ["component", "error", "event_time"] }),

  t("admin.reconciliation_mismatch", "ADMIN", "Admin: reconciliation mismatch", "Reconciliation mismatches found", "Reconciliation mismatches found", `The automated reconciliation run found {{issue_count}} issue(s) that need finance review.

**Providers affected:** {{providers}}
**Run at:** {{run_time}}

Open the reconciliation console to resolve each item. Unresolved mismatches block accurate settlement reporting.`, { ctaText: "Open reconciliation", ctaUrl: `${C("/admin/payments/reconciliation")}`, essential: true, variables: ["issue_count", "providers", "run_time"] }),

  t("admin.provider_down", "ADMIN", "Admin: provider unavailable", "Payment provider unavailable: {{provider}}", "Payment provider unavailable", `The payment provider **{{provider}}** is not responding or is failing health checks.

**Detail:** {{detail}}
**Detected at:** {{detected_at}}

Payments for affected methods are being routed to the secondary provider where configured, or will fail over automatically per your routing settings.`, { ctaText: "Check provider status", ctaUrl: `${C("/admin/payments/providers")}`, essential: true, variables: ["provider", "detail", "detected_at"] }),
];

export const TEMPLATE_MAP = new Map(TEMPLATES.map((tpl) => [tpl.key, tpl]));

/** Common variables injected into every email. */
export function baseVars(extra?: Record<string, unknown>): Record<string, unknown> {
  return {
    business_name: "Autoparts.co.zm",
    support_email: "support@autoparts.co.zm",
    billing_email: "billing@autoparts.co.zm",
    security_email: "security@autoparts.co.zm",
    site_url: U,
    year: String(new Date().getFullYear()),
    currency: "ZMW",
    ...extra,
  };
}
