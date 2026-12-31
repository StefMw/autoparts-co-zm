// ============================================================
// MONETIZATION SEED DATA
// Initial suggested prices (ZMW). EVERY value is also editable
// from Admin > Monetization without touching code.
// ============================================================

export const SUBSCRIPTION_PLANS = [
  // ---- Seller plans ----
  {
    code: "FREE", audience: "SELLER", name: "Free Seller",
    description: "Get started selling your spare parts at no cost.",
    priceMonthly: 0, priceYearly: 0,
    activeListingLimit: 3, leadCreditsPerMonth: 2,
    analytics: false, bulkUpload: false, featuredEligible: false,
    prioritySupport: false, storefrontIncluded: false,
    sortOrder: 1,
    features: ["3 active listings", "Basic seller profile", "Standard search visibility", "Basic enquiries", "2 lead credits / month", "Limited analytics"],
  },
  {
    code: "STARTER", audience: "SELLER", name: "Starter",
    description: "For individuals and small sellers growing their stock.",
    priceMonthly: 150, priceYearly: 1500, yearlyDiscountPct: 17,
    activeListingLimit: 30, leadCreditsPerMonth: 10,
    analytics: true, bulkUpload: false, featuredEligible: true,
    prioritySupport: false, storefrontIncluded: false,
    sortOrder: 2,
    features: ["30 active listings", "Enhanced business profile", "More enquiries", "Basic performance analytics", "Access to promotional boosts", "10 lead credits / month"],
  },
  {
    code: "BUSINESS", audience: "SELLER", name: "Business",
    description: "For established spare parts shops and importers.",
    priceMonthly: 350, priceYearly: 3500, yearlyDiscountPct: 17,
    activeListingLimit: 150, leadCreditsPerMonth: 30,
    analytics: true, bulkUpload: true, featuredEligible: true,
    prioritySupport: false, storefrontIncluded: false,
    sortOrder: 3,
    features: ["150 active listings", "Verified business application", "Better listing exposure", "Advanced analytics", "Bulk CSV/Excel product upload", "Business catalogue", "30 lead credits / month"],
  },
  {
    code: "PREMIUM_DEALER", audience: "SELLER", name: "Premium Dealer",
    description: "Maximum exposure for large dealers and wholesalers.",
    priceMonthly: 750, priceYearly: 7500, yearlyDiscountPct: 17,
    activeListingLimit: 500, leadCreditsPerMonth: 100,
    analytics: true, bulkUpload: true, featuredEligible: true,
    prioritySupport: true, storefrontIncluded: true,
    badgeColor: "amber",
    sortOrder: 4,
    features: ["500 active listings", "Priority placement", "Premium business profile", "Advanced lead management", "Featured shop opportunities", "Comprehensive analytics", "Promotional campaign access", "Dedicated support", "Premium storefront included", "100 lead credits / month"],
  },
  // ---- Mechanic plans ----
  {
    code: "MECH_FREE", audience: "MECHANIC", name: "Free Mechanic",
    description: "Create your professional profile for free.",
    priceMonthly: 0, priceYearly: 0,
    activeListingLimit: 0, leadCreditsPerMonth: 2,
    sortOrder: 1,
    features: ["Public mechanic profile", "List up to 3 services", "Receive bookings", "2 lead credits / month"],
  },
  {
    code: "MECH_PRO", audience: "MECHANIC", name: "Mechanic Professional",
    description: "More visibility and bookings for professional mechanics.",
    priceMonthly: 100, priceYearly: 1000, yearlyDiscountPct: 17,
    activeListingLimit: 0, leadCreditsPerMonth: 10,
    analytics: true, featuredEligible: true,
    sortOrder: 2,
    features: ["Enhanced profile visibility", "Unlimited services", "Booking calendar & availability", "Featured mechanic eligibility", "Performance analytics", "10 lead credits / month"],
  },
  {
    code: "MECH_MOBILE_PREMIUM", audience: "MECHANIC", name: "Mobile Mechanic Premium",
    description: "For mobile mechanics covering wider service areas.",
    priceMonthly: 180, priceYearly: 1800, yearlyDiscountPct: 17,
    activeListingLimit: 0, leadCreditsPerMonth: 20,
    analytics: true, featuredEligible: true,
    prioritySupport: true,
    sortOrder: 3,
    features: ["Everything in Professional", "Top mobile mechanic placement", "Wider service radius", "Roadside & emergency leads", "20 lead credits / month", "Priority support"],
  },
  // ---- Garage plans ----
  {
    code: "GARAGE_PRO", audience: "GARAGE", name: "Garage Professional",
    description: "Full workshop profile, bookings and analytics.",
    priceMonthly: 300, priceYearly: 3000, yearlyDiscountPct: 17,
    activeListingLimit: 0, leadCreditsPerMonth: 30,
    analytics: true, bulkUpload: false, featuredEligible: true,
    prioritySupport: true,
    sortOrder: 1,
    features: ["Full workshop profile", "Unlimited service catalogue", "Booking calendar", "Staff & work showcase", "Promotions", "Business analytics", "30 lead credits / month"],
  },
];

export const PROMOTION_PRODUCTS = [
  { code: "BOOST_3D", name: "Listing Boost - 3 days", description: "Highlight your listing in search for 3 days.", price: 30, durationDays: 3, appliesTo: ["search", "category"], sortOrder: 1 },
  { code: "BOOST_7D", name: "Listing Boost - 7 days", description: "Highlight your listing in search for 7 days.", price: 60, durationDays: 7, appliesTo: ["search", "category"], sortOrder: 2 },
  { code: "BOOST_14D", name: "Listing Boost - 14 days", description: "Highlight your listing in search for 14 days.", price: 100, durationDays: 14, appliesTo: ["search", "category"], sortOrder: 3 },
  { code: "HOMEPAGE_7D", name: "Homepage Featured Listing", description: "Your listing on the homepage for 7 days.", price: 150, durationDays: 7, appliesTo: ["homepage"], sortOrder: 4 },
  { code: "CATEGORY_7D", name: "Premium Category Placement", description: "Top of your category page for 7 days.", price: 100, durationDays: 7, appliesTo: ["category"], sortOrder: 5 },
  { code: "URGENT", name: "Urgent Sale Badge", description: "Add an URGENT badge to sell faster.", price: 20, durationDays: 7, appliesTo: ["badge"], sortOrder: 6 },
  { code: "TOP_SEARCH", name: "Top Search Placement", description: "Appear at the top of relevant searches for 7 days.", price: 90, durationDays: 7, appliesTo: ["search"], sortOrder: 7 },
];

export const LEAD_PACKAGES = [
  { name: "Starter Pack", credits: 10, price: 50, sortOrder: 1 },
  { name: "Growth Pack", credits: 50, price: 200, sortOrder: 2 },
  { name: "Dealer Pack", credits: 200, price: 600, sortOrder: 3 },
  { name: "Fleet Pack", credits: 500, price: 1200, sortOrder: 4 },
];

export const AD_PLACEMENTS = [
  { code: "HOME_TOP", name: "Homepage Top Banner", description: "Leaderboard banner at the very top of the homepage.", widthHint: "970x120", priceWeekly: 300, sortOrder: 1 },
  { code: "HOME_MID", name: "Homepage Middle Banner", description: "Large banner between homepage sections.", widthHint: "970x160", priceWeekly: 250, sortOrder: 2 },
  { code: "HOME_BOTTOM", name: "Homepage Bottom Banner", description: "Banner above the footer on the homepage.", widthHint: "970x120", priceWeekly: 150, sortOrder: 3 },
  { code: "SEARCH_RESULTS", name: "Spare Parts Search Results", description: "Sponsored card inside spare-parts search results.", widthHint: "Responsive", priceWeekly: 200, sortOrder: 4 },
  { code: "CATEGORY", name: "Category Page Banner", description: "Banner on product category pages.", widthHint: "970x120", priceWeekly: 150, sortOrder: 5 },
  { code: "YARD_PAGES", name: "Breaking Yard Pages", description: "Banner on breaking-yard directory and yard pages.", widthHint: "728x90", priceWeekly: 100, sortOrder: 6 },
  { code: "MECHANIC_DIR", name: "Mechanic Directory", description: "Featured slot on the mechanic directory.", widthHint: "728x90", priceWeekly: 100, sortOrder: 7 },
  { code: "DIRECTORY", name: "Business Directory", description: "Premium slot on the automotive business directory.", widthHint: "728x90", priceWeekly: 100, sortOrder: 8 },
  { code: "PRODUCT_PAGE", name: "Product Detail Pages", description: "Banner on spare-part detail pages.", widthHint: "728x90", priceWeekly: 120, sortOrder: 9 },
];

export const HOME_SECTIONS = [
  { key: "hero", title: "Search spare parts, breaking yards and mechanics", subtitle: "One request, many quotations - Zambia's automotive marketplace", sortOrder: 1 },
  { key: "vehicle_search", title: "Search by your vehicle", subtitle: "Find parts guaranteed to fit your vehicle", sortOrder: 2 },
  { key: "categories", title: "Popular spare-parts categories", subtitle: "Browse thousands of parts by category", sortOrder: 3 },
  { key: "featured", title: "Featured spare parts", subtitle: "Hand-picked listings from verified sellers", sortOrder: 4 },
  { key: "recent", title: "Recently added spare parts", subtitle: "Fresh listings from across Zambia", sortOrder: 5 },
  { key: "shops", title: "Verified automotive shops", subtitle: "Trusted spare-parts businesses", sortOrder: 6 },
  { key: "yards", title: "Breaking yards", subtitle: "Used parts from vehicles being dismantled", sortOrder: 7 },
  { key: "mechanics", title: "Find a mechanic", subtitle: "Book trusted mechanics and mobile mechanics", sortOrder: 8 },
  { key: "garages", title: "Popular garages", subtitle: "Workshops near you", sortOrder: 9 },
  { key: "request_part", title: "Can't find the part? Request it", subtitle: "One request to hundreds of suppliers and breaking yards", sortOrder: 10 },
  { key: "fleet", title: "Fleet maintenance marketplace", subtitle: "Bulk spare parts and service quotations for fleets", sortOrder: 11 },
  { key: "businesses", title: "Featured automotive businesses", subtitle: "Premium business directory", sortOrder: 12 },
  { key: "provinces", title: "Browse by province", subtitle: "Spare parts and services near you", sortOrder: 13 },
  { key: "brands", title: "Popular automotive brands", subtitle: "Parts for the vehicles Zambians drive", sortOrder: 14 },
  { key: "how_it_works", title: "How Autoparts.co.zm works", subtitle: "Three simple steps", sortOrder: 15 },
  { key: "become_seller", title: "Become a seller", subtitle: "Reach thousands of buyers across Zambia", sortOrder: 16 },
  { key: "become_mechanic", title: "Become a mechanic", subtitle: "Grow your business with bookings and leads", sortOrder: 17 },
];

// Platform settings seeded on first run; all editable in Admin > Settings
export const PLATFORM_SETTINGS: { key: string; value: unknown; type: string; group: string; label: string; description?: string }[] = [
  { key: "site.currency", value: "ZMW", type: "string", group: "general", label: "Currency", description: "Display currency for the whole platform" },
  { key: "site.country", value: "Zambia", type: "string", group: "general", label: "Country" },
  { key: "site.timezone", value: "Africa/Lusaka", type: "string", group: "general", label: "Timezone" },
  { key: "site.language", value: "English", type: "string", group: "general", label: "Default language" },
  { key: "listing.duration_days", value: 30, type: "number", group: "listings", label: "Standard listing duration (days)" },
  { key: "listing.auto_approve_verified", value: false, type: "boolean", group: "listings", label: "Auto-approve listings from verified sellers" },
  { key: "listing.free_extra_fee", value: 0, type: "number", group: "listings", label: "Extra listing fee for Free plan (Kwacha, 0 = disabled)" },
  { key: "booking.commission_min_pct", value: 5, type: "number", group: "bookings", label: "Minimum booking commission %" },
  { key: "booking.commission_max_pct", value: 12, type: "number", group: "bookings", label: "Maximum booking commission %" },
  { key: "booking.default_commission_pct", value: 8, type: "number", group: "bookings", label: "Default booking commission % (per service category override)" },
  { key: "verification.fee", value: 100, type: "number", group: "monetization", label: "Business verification fee (Kwacha)" },
  { key: "storefront.price_monthly", value: 150, type: "number", group: "monetization", label: "Premium storefront price (Kwacha/month)" },
  { key: "payments.manual_instructions", value: "Pay by bank transfer or Mobile Money and enter the transaction reference.\n\nMTN MoMo: 0966-000-000 (Autoparts Ltd)\nAirtel Money: 0977-000-000 (Autoparts Ltd)\nBank: Zanaco, Autoparts Ltd, 0123456789 (Kwacha account)\n\nPayments are verified by our finance team before your service is activated.", type: "json", group: "payments", label: "Manual payment instructions", description: "Shown at checkout for the Manual provider. Edit with your real account details." },
  { key: "payments.providers_enabled", value: ["MANUAL", "FLUTTERWAVE"], type: "json", group: "payments", label: "Enabled payment providers", description: "Flutterwave only becomes selectable once API keys are configured" },
  { key: "payments.expires_hours", value: 48, type: "number", group: "payments", label: "Manual payment expiry (hours)" },
  { key: "email.from", value: "Autoparts.co.zm <no-reply@autoparts.co.zm>", type: "string", group: "notifications", label: "Email from address" },
  { key: "sms.enabled", value: false, type: "boolean", group: "notifications", label: "SMS notifications enabled", description: "Requires an SMS provider key; otherwise messages are logged only" },
  { key: "referral.reward_seller", value: 25, type: "number", group: "growth", label: "Referral reward for seller signup (Kwacha credit)" },
  { key: "referral.reward_buyer", value: 5, type: "number", group: "growth", label: "Referral reward for buyer signup (Kwacha credit)" },
  { key: "leads.cost_per_contact", value: 1, type: "number", group: "leads", label: "Lead credits spent to unlock a parts request" },
  { key: "ads.impression_cap_note", value: "Sponsored content is always labelled. Advertising is served from approved campaigns only.", type: "string", group: "ads", label: "Advertising policy note" },
];

export const SEARCH_SYNONYMS = [
  { term: "shock", mapsTo: "shock absorber" },
  { term: "shocks", mapsTo: "shock absorber" },
  { term: "brakepad", mapsTo: "brake pads" },
  { term: "disk", mapsTo: "brake disc" },
  { term: "tyre", mapsTo: "tyre" },
  { term: "tires", mapsTo: "tyre" },
  { term: "spare", mapsTo: "spare part" },
  { term: "gearbox", mapsTo: "transmission" },
  { term: "mesh", mapsTo: "radiator" },
  { term: "belty", mapsTo: "fan belt" },
];
