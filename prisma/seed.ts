// ============================================================
// AUTOPARTS.CO.ZM SEED
// System data (geography, vehicles, categories, monetization,
// CMS) + demo content clearly flagged isDemo=true.
//
// Run: npm run db:seed   (after npm run db:push)
// The seed is idempotent: re-running skips existing core data.
// ============================================================
import { PrismaClient, UserRole, AdminRole, AccountStatus, ProductCondition, PartOrigin, ListingStatus, PriceType, SellerKind } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PROVINCES, DISTRICTS, TOWNS, AREAS } from "./data/geo";
import { VEHICLES, DONOR_PART_CHECKLIST } from "./data/vehicles";
import { CATEGORIES, SERVICE_CATEGORIES } from "./data/categories";
import { SUBSCRIPTION_PLANS, PROMOTION_PRODUCTS, LEAD_PACKAGES, AD_PLACEMENTS, HOME_SECTIONS, PLATFORM_SETTINGS, SEARCH_SYNONYMS } from "./data/monetization";
import { EXTRA_LISTINGS } from "./data/demo-extra";
import { partImages, img } from "./data/part-images";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "Demo#Pass2026!";

async function main() {
  // Production-safe mode: SEED_MODE=reference (or `--reference`) seeds ONLY
  // system data (geography, vehicles, categories, plans, CMS) — no demo
  // users, listings, requests or accounts.
  const refOnly = process.env.SEED_MODE === "reference" || process.argv.includes("--reference");
  console.log(`=== Seeding Autoparts.co.zm ===${refOnly ? " [reference data only]" : ""}`);

  await seedGeography();
  await seedVehicles();
  await seedCategories();
  await seedServiceCategories();
  await seedMonetization();
  await seedCms();
  if (refOnly) {
    console.log("=== Reference seed complete (demo content skipped) ===");
    return;
  }
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await seedDemo(passwordHash);

  console.log("=== Seed complete ===");
  console.log(`Demo password for all demo accounts: ${DEMO_PASSWORD}`);
  console.log("Create the real super-admin via /admin/setup (never rely on demo accounts).");
}

// ---------------- Geography ----------------
// Idempotent: re-running refreshes/extends an existing database
// (new districts, towns, areas and 2021 province realignments) and
// keeps every record editable later from Admin > Geography.
async function seedGeography() {
  console.log("Seeding/updating Zambia geography (10 provinces, 116 districts, towns, areas)...");
  const provinceIds = new Map<string, string>();
  for (const [i, p] of PROVINCES.entries()) {
    const row = await prisma.province.upsert({
      where: { name: p.name },
      update: { code: p.code, sortOrder: i },
      create: { name: p.name, code: p.code, sortOrder: i },
    });
    provinceIds.set(p.code, row.id);
  }

  // --- One-off repairs for records seeded before the 2021 realignments ---
  // SI No.114 of 2021: Chirundu (from Lusaka) and Itezhi-Tezhi (from
  // Central) returned to Southern Province; Chama returned to Eastern.
  for (const mv of [
    { name: "Chirundu", to: "SOUTHERN" },
    { name: "Itezhi-Tezhi", to: "SOUTHERN" },
    { name: "Chama", to: "EASTERN" },
  ]) {
    const target = provinceIds.get(mv.to)!;
    const d = await prisma.district.findFirst({ where: { name: mv.name } });
    if (d && d.provinceId !== target) {
      await prisma.district.update({ where: { id: d.id }, data: { provinceId: target } });
      await prisma.town.updateMany({ where: { districtId: d.id }, data: { provinceId: target } });
    }
  }
  // Chambishi is a town in Kalulushi District, not a district.
  const chambishiDistrict = await prisma.district.findFirst({ where: { name: "Chambishi" } });
  if (chambishiDistrict) {
    const kalulushi = await prisma.district.findFirst({ where: { name: "Kalulushi" } });
    if (kalulushi) {
      await prisma.town.updateMany({
        where: { districtId: chambishiDistrict.id },
        data: { districtId: kalulushi.id, provinceId: kalulushi.provinceId },
      });
    }
    await prisma.district.update({ where: { id: chambishiDistrict.id }, data: { active: false } });
  }
  // Msanzala is a constituency of Lusangazi District, not a district.
  const msanzala = await prisma.district.findFirst({ where: { name: "Msanzala" } });
  if (msanzala) {
    const lusangazi = await prisma.district.findFirst({ where: { name: "Lusangazi" } });
    if (lusangazi) {
      await prisma.town.updateMany({
        where: { districtId: msanzala.id },
        data: { districtId: lusangazi.id, provinceId: lusangazi.provinceId },
      });
    }
    await prisma.district.update({ where: { id: msanzala.id }, data: { active: false } });
  }
  // Official spelling is Chiengi.
  const cheengi = await prisma.district.findFirst({ where: { name: "Cheengi" } });
  if (cheengi) {
    await prisma.district.update({ where: { id: cheengi.id }, data: { name: "Chiengi", aliases: "Cheengi" } });
  }
  const cheengiTown = await prisma.town.findFirst({ where: { name: "Cheengi" } });
  if (cheengiTown) {
    await prisma.town.update({ where: { id: cheengiTown.id }, data: { name: "Chiengi", aliases: "Cheengi" } });
  }

  const districtIds = new Map<string, string>();
  for (const [code, districts] of Object.entries(DISTRICTS)) {
    const provinceId = provinceIds.get(code)!;
    for (const name of districts) {
      let row = await prisma.district.findFirst({ where: { name, provinceId } });
      if (!row) row = await prisma.district.findFirst({ where: { name } });
      row = row
        ? await prisma.district.update({ where: { id: row.id }, data: { provinceId, active: true } })
        : await prisma.district.create({ data: { name, provinceId } });
      districtIds.set(`${code}:${name}`, row.id);
    }
  }

  const townIds = new Map<string, string>();
  for (const t of TOWNS) {
    const districtId = districtIds.get(`${t.province}:${t.district}`);
    if (!districtId) {
      console.warn(`WARN: district not found for town ${t.name} (${t.province}/${t.district})`);
      continue;
    }
    const data = {
      name: t.name,
      districtId,
      provinceId: provinceIds.get(t.province)!,
      aliases: t.aliases?.join(",") || null,
      isMajor: !!t.isMajor,
      lat: t.lat,
      lng: t.lng,
      active: true,
    };
    let row = await prisma.town.findFirst({ where: { name: t.name, districtId } });
    if (!row) row = await prisma.town.findFirst({ where: { name: t.name } });
    row = row
      ? await prisma.town.update({ where: { id: row.id }, data })
      : await prisma.town.create({ data });
    townIds.set(t.name, row.id);
    const areas = AREAS[t.name];
    if (areas) {
      for (const area of areas) {
        const existing = await prisma.area.findFirst({ where: { name: area, townId: row.id } });
        if (!existing) await prisma.area.create({ data: { name: area, townId: row.id } });
      }
    }
  }
  console.log(`  ${provinceIds.size} provinces, ${districtIds.size} districts, ${townIds.size} towns`);
}

// ---------------- Vehicles ----------------
// Idempotent: re-running adds new makes/models/engines and refreshes
// existing ones without duplicating anything.
async function seedVehicles() {
  console.log("Seeding/updating vehicle makes/models/engines...");
  let models = 0;
  let engines = 0;
  for (const [i, make] of VEHICLES.entries()) {
    const mk = await prisma.vehicleMake.upsert({
      where: { name: make.name },
      update: { slug: make.slug, aliases: make.aliases?.join(",") || null, kind: make.kind || "car", sortOrder: i, active: true },
      create: { name: make.name, slug: make.slug, aliases: make.aliases?.join(",") || null, kind: make.kind || "car", sortOrder: i },
    });
    for (const model of make.models) {
      const data = {
        makeId: mk.id,
        name: model.name,
        slug: model.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        yearFrom: model.yearFrom,
        yearTo: model.yearTo,
        bodyType: model.bodyType,
        popular: !!model.popular,
        active: true,
      };
      const md = await prisma.vehicleModel.upsert({
        where: { makeId_name: { makeId: mk.id, name: model.name } },
        update: data,
        create: data,
      });
      models++;
      for (const engine of model.engines || []) {
        const existing = await prisma.vehicleEngine.findFirst({
          where: {
            modelId: md.id,
            code: engine.code ?? undefined,
            size: engine.size ?? undefined,
            fuel: engine.fuel ?? undefined,
          },
        });
        if (!existing) {
          await prisma.vehicleEngine.create({
            data: {
              modelId: md.id,
              size: engine.size,
              fuel: engine.fuel,
              code: engine.code,
              trans: engine.trans,
              drive: engine.drive,
              description: engine.description,
              yearFrom: engine.yearFrom,
              yearTo: engine.yearTo,
            },
          });
        }
        engines++;
      }
    }
  }
  console.log(`  ${VEHICLES.length} makes, ${models} models, ${engines} engines`);
}

// ---------------- Categories ----------------
async function seedCategories() {
  // Refresh-safe upsert (slug-stable): additions to the taxonomy reach
  // existing databases; names/icons of existing categories are refreshed
  // without touching admin-configured "active" flags or product links.
  console.log("Seeding product categories (upsert)...");
  let subs = 0;
  for (const [i, cat] of CATEGORIES.entries()) {
    const parent = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon, sortOrder: i },
      create: { name: cat.name, slug: cat.slug, icon: cat.icon, sortOrder: i },
    });
    for (const [j, child] of cat.children.entries()) {
      const existing = await prisma.category.findUnique({ where: { slug: child.slug } });
      if (existing) {
        await prisma.category.update({
          where: { id: existing.id },
          data: { name: child.name, parentId: parent.id, sortOrder: j },
        });
      } else {
        await prisma.category.create({
          data: { name: child.name, slug: child.slug, parentId: parent.id, sortOrder: j },
        });
      }
      subs++;
    }
  }
  console.log(`  ${CATEGORIES.length} categories, ${subs} subcategories`);
}

async function seedServiceCategories() {
  // Refresh-safe upsert: additions to the data files reach existing databases too.
  console.log("Seeding service categories (upsert)...");
  for (const [i, sc] of SERVICE_CATEGORIES.entries()) {
    await prisma.serviceCategory.upsert({
      where: { slug: sc.slug },
      update: { name: sc.name, icon: sc.icon, description: sc.description, commissionPct: sc.commissionPct, sortOrder: i },
      create: { name: sc.name, slug: sc.slug, icon: sc.icon, description: sc.description, commissionPct: sc.commissionPct, sortOrder: i },
    });
  }
}

// ---------------- Monetization & settings ----------------
async function seedMonetization() {
  // Refresh-safe: new plans in the data file reach existing databases, while
  // existing (possibly admin-customised) prices are never overwritten.
  console.log("Seeding subscription plans (upsert)...");
  for (const p of SUBSCRIPTION_PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { code: p.code },
      update: {},
      create: { ...p, features: JSON.stringify(p.features) } as never,
    });
  }
  for (const p of PROMOTION_PRODUCTS) {
    await prisma.promotionProduct.upsert({
      where: { code: p.code },
      update: { name: p.name, price: p.price, durationDays: p.durationDays, active: true },
      create: { ...p, appliesTo: JSON.stringify(p.appliesTo) },
    });
  }
  for (const p of LEAD_PACKAGES) {
    const existing = await prisma.leadPackage.findFirst({ where: { name: p.name } });
    if (existing) {
      await prisma.leadPackage.update({ where: { id: existing.id }, data: { credits: p.credits, price: p.price, active: true } });
    } else {
      await prisma.leadPackage.create({ data: p });
    }
  }
  for (const p of AD_PLACEMENTS) {
    await prisma.adPlacement.upsert({
      where: { code: p.code },
      update: { name: p.name, priceWeekly: p.priceWeekly, active: true },
      create: p,
    });
  }
  for (const s of HOME_SECTIONS) {
    await prisma.homeSection.upsert({
      where: { key: s.key },
      update: { title: s.title, enabled: true },
      create: s,
    });
  }
  for (const s of SEARCH_SYNONYMS) {
    await prisma.searchSynonym.upsert({
      where: { term: s.term },
      update: { mapsTo: s.mapsTo },
      create: s,
    });
  }
  for (const s of PLATFORM_SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: {},
      create: { key: s.key, value: JSON.stringify(s.value), type: s.type, group: s.group, label: s.label, description: s.description },
    });
  }
  console.log("Monetization + settings seeded");
}

// ---------------- CMS ----------------
async function seedCms() {
  const pages: { slug: string; title: string; body: string }[] = [
    {
      slug: "about", title: "About Autoparts.co.zm",
      body: `Autoparts.co.zm is Zambia's central automotive marketplace - the first place Zambians look when they need spare parts, a breaking yard, a mechanic, a garage or any automotive service.\n\nWe connect buyers with spare-parts shops, importers, breaking yards, mechanics, garages and mobile technicians across all ten provinces. Instead of searching hundreds of advertisements, buyers can compare sellers, prices, locations and availability in one place - and when a part is genuinely hard to find, one "Request a Part" submission is distributed to relevant suppliers who respond with quotations.\n\nFor businesses we provide professional dashboards, lead generation, inventory tools for breaking yards, advertising placements and premium storefronts. Our goal is simple: make automotive trade in Zambia faster, fairer and more transparent.\n\nAutoparts.co.zm is a marketplace: we connect buyers and sellers, provide tools and verify businesses, but we do not take ownership of goods. See our Terms and Buyer Guidelines for details.`,
    },
    {
      slug: "contact", title: "Contact Us",
      body: `Support hours: Monday to Saturday, 08:00-18:00 (Africa/Lusaka).\n\nEmail: support@autoparts.co.zm\nPhone/WhatsApp: +260 96 000 0000\nSales & advertising: sales@autoparts.co.zm\nFraud reports: trust@autoparts.co.zm\n\nRegistered office: Lusaka, Zambia.\n\nIf you are reporting a suspicious listing, include the listing link and a short description - our trust team responds within one business day.`,
    },
    {
      slug: "terms", title: "Terms and Conditions",
      body: `1. About these terms\nAutoparts.co.zm ("the Platform") is a marketplace that connects buyers with sellers, breaking yards, mechanics and garages. By registering or using the Platform you agree to these terms.\n\n2. Accounts\nYou must provide accurate information, keep your credentials secure and be at least 18 years old to sell. Accounts may be suspended or banned for fraud, abuse or repeated policy violations.\n\n3. Listings\nSellers are responsible for the accuracy, legality and quality of their listings. Prohibited items (see the Prohibited Items Policy) may not be listed. The Platform may moderate, reject or remove any listing.\n\n4. Transactions\nUnless explicitly stated, payments between buyers and sellers are arranged directly between those parties. The Platform does not take ownership of goods and does not guarantee transactions. Escrow, where offered in future, will be governed by separate terms.\n\n5. Fees\nSubscription plans, promotions, lead credits, advertising and commissions are priced as displayed at checkout and are configurable by the Platform. Prices shown are in Zambian Kwacha (ZMW) unless stated otherwise.\n\n6. Bookings\nBookings made through the Platform are between the customer and the mechanic/garage. Commissions may apply to completed bookings as displayed before checkout.\n\n7. Verification\nVerified badges indicate that a business submitted documents which our team reviewed. Verification is an identity signal, not a guarantee of product quality.\n\n8. Liability\nThe Platform is provided "as is". To the extent permitted by Zambian law, the Platform is not liable for indirect losses arising from transactions between users.\n\n9. Governing law\nThese terms are governed by the laws of the Republic of Zambia.`,
    },
    {
      slug: "privacy", title: "Privacy Policy",
      body: `We respect your privacy and process personal data in line with applicable Zambian data protection requirements.\n\nWhat we collect: registration details (name, email, phone), location preferences, listing content you upload, enquiry and booking history, payment references, and technical data such as device type and pages visited.\n\nHow we use it: to operate your account, show relevant listings, process payments and subscriptions, prevent fraud, provide support, and improve the Platform.\n\nWho we share it with: payment providers (to process payments), service providers under contract, and law enforcement where legally required. We never sell your personal data.\n\nContact details: sellers choose which contact details are visible on their public profile. Phone numbers are only shown where a seller has opted to display them.\n\nRetention: you can request deletion of your account at any time; we retain records required by law (e.g. invoices) for the statutory period.\n\nContact: privacy@autoparts.co.zm`,
    },
    {
      slug: "seller-agreement", title: "Seller Agreement",
      body: `This agreement applies to individuals, shops, dealers and breaking yards listing products on the Platform.\n\n1. Accurate listings: titles, descriptions, compatibility, prices, stock and location must be accurate. Compatibility claims must be based on real vehicle fitment, not make/model guessing alone.\n2. Condition honesty: new, used, refurbished, genuine OEM and aftermarket status must be declared correctly.\n3. Images: use your own photos. Stolen or misleading photos are removed and repeat offences lead to a ban.\n4. Stock: mark listings as Sold promptly. Expired listings are hidden after the plan duration.\n5. Enquiries: respond within a reasonable time. Ignoring quotations may reduce your placement.\n6. Fees: subscription limits, promotion prices and lead credit prices are as published in your dashboard and may change with notice.\n7. Prohibited: counterfeit goods, stolen parts, safety-critical parts misrepresented as new, and any item on the Prohibited Items list.`,
    },
    {
      slug: "buyer-guidelines", title: "Buyer Guidelines",
      body: `Buying safely on Autoparts.co.zm:\n\n1. Confirm fitment: check the part number, OEM number and vehicle compatibility. When in doubt, message the seller with your VIN or registration.\n2. Meet safely: meet sellers in public places or at their business premises; inspect parts before paying.\n3. Use the Platform: keep communication on-platform. Conversations and quotations provide a record if something goes wrong.\n4. Pay carefully: for big purchases, pay into a verified business account and get a receipt.\n5. Reviews: leave honest reviews after transactions - they help other buyers.\n6. Report: report suspicious listings immediately via the Report button.`,
    },
    {
      slug: "mechanic-terms", title: "Mechanic Terms",
      body: `These terms apply to independent mechanics, mobile mechanics and garages offering services.\n\n1. Qualifications: your profile must accurately represent your skills, experience and certificates.\n2. Bookings: respond to booking requests promptly; repeated no-shows lead to reduced visibility and suspension.\n3. Quotations: quote clearly (parts/labour split where possible). Fixed prices bind you; quote-based services must be confirmed with the customer before work starts.\n4. Commissions: completed bookings may attract the commission displayed for the relevant service category.\n5. Conduct: work lawfully, respect customer property, and never misrepresent diagnoses. Customers rely on your professional judgement.\n6. Reviews: never offer incentives for positive reviews.`,
    },
    {
      slug: "advertising-terms", title: "Advertising Terms",
      body: `1. Placements: advertising inventory includes homepage banners, search result sponsored cards, category, yard, directory and product page placements.\n2. Approval: all campaigns are reviewed before going live. We reject misleading, unsafe, adult, political and prohibited-content advertising.\n3. Labelling: sponsored content is always labelled.\n4. Billing: campaigns are prepaid unless credit terms are agreed in writing. Impressions and clicks are tracked in the advertiser dashboard.\n5. Performance: the Platform does not guarantee clicks or conversions.\n6. Creative: advertisers warrant they own the rights to supplied creatives.`,
    },
    {
      slug: "subscription-terms", title: "Subscription Terms",
      body: `1. Plans: seller, mechanic and garage plans are billed monthly or yearly in advance.\n2. Renewal: subscriptions renew automatically at period end unless cancelled beforehand.\n3. Upgrades/downgrades: take effect immediately; we credit unused time where applicable.\n4. Cancellation: cancel any time from your dashboard; your plan stays active until the period ends.\n5. Limits: listing limits and included lead credits reset with each billing period; unused lead credits do not roll over.\n6. Refunds: see the Refund Policy.`,
    },
    {
      slug: "refund-policy", title: "Refund Policy",
      body: `Platform fees:\n- Duplicate payments are refunded in full.\n- Promotions not yet activated can be cancelled for a full refund before their start date.\n- Subscriptions can be cancelled before renewal; the current period is non-refundable unless the Platform failed to deliver the service.\n- Verified refunds are processed within 10 business days to the original payment method.\n\nMarketplace transactions:\n- Payments between buyers and sellers are outside the Platform unless escrow is explicitly offered. Disputes should first be raised with the seller; unresolved disputes can be escalated to our trust team, which may ban offenders but does not adjudicate refunds.`,
    },
    {
      slug: "prohibited-items", title: "Prohibited Items Policy",
      body: `The following may never be listed:\n- Stolen vehicles or parts; parts without proof of ownership when requested.\n- Counterfeit products passed off as genuine OEM.\n- Safety-critical components (airbags, seatbelts, brake components) that are damaged, deployed or misrepresented.\n- Emissions-defeat devices; speed-camera jammers.\n- Weapons, drugs, wildlife products, human remains.\n- Vehicle registration plates or documents not lawfully possessed.\n- Anything illegal under Zambian law.\n\nListings breaching this policy are removed without refund, and accounts may be banned and reported to authorities.`,
    },
    {
      slug: "fraud-prevention", title: "Fraud Prevention Guidelines",
      body: `For buyers:\n- Be wary of prices far below market value.\n- Verify the business's verified badge and check reviews.\n- Never send money before seeing the part.\n- Keep conversations on-platform.\n\nFor sellers:\n- Confirm payments in your account before releasing goods.\n- Beware of fake mobile-money screenshots; verify in your own wallet app.\n- Never share your TPIN, PINs or passwords.\n\nOur trust team monitors reports, duplicate images, abnormal pricing and account behaviour around the clock. Report anything suspicious - reports are reviewed within one business day.`,
    },
    {
      slug: "dispute-resolution", title: "Dispute Resolution",
      body: `Step 1: contact the other party through Platform messaging with a clear description and photos.\n\nStep 2: if unresolved in 5 days, escalate via the Report button or trust@autoparts.co.zm. Provide the conversation link, quotations, booking references and receipts.\n\nStep 3: our trust team reviews evidence and may warn, restrict or ban accounts. The Platform facilitates resolution but does not adjudicate direct payments between users.\n\nStep 4: where amounts are significant, users may pursue remedies under Zambian law; the Platform will cooperate with lawful requests.`,
    },
    {
      slug: "faqs", title: "Frequently Asked Questions",
      body: `How do I find the right part for my vehicle?\nUse "Search by vehicle" - pick make, model, year and engine - and we filter compatible listings. Always confirm part numbers before buying.\n\nWhat is Request a Part?\nSubmit one request describing the part and your vehicle. Relevant suppliers and breaking yards receive it and respond with quotations you can compare. Sellers spend lead credits to respond, keeping requests relevant.\n\nHow do breaking yards work here?\nYards register donor vehicles being dismantled and track every available component. You can browse by yard or search for parts from specific donor vehicles.\n\nHow do I pay?\nMTN Mobile Money, Airtel Money, bank transfer or card (where enabled). Platform fees activate after payment verification - never instantly on a browser message.\n\nHow do bookings with mechanics work?\nChoose a service, describe the problem, pick a date. The mechanic accepts and may quote first. After completion you confirm and review.\n\nCan I advertise?\nYes - businesses can book banner placements and sponsored cards from the advertiser dashboard. All campaigns are reviewed and labelled.`,
    },
  ];
  for (const p of pages) {
    await prisma.cmsPage.upsert({
      where: { slug: p.slug },
      update: {},
      create: p,
    });
  }
  const articles: { slug: string; title: string; excerpt: string; body: string; status: "PUBLISHED"; publishedAt: Date }[] = [
    {
      slug: "genuine-vs-aftermarket-parts-zambia", title: "Genuine OEM vs Aftermarket Parts: What Zambian Drivers Should Know",
      excerpt: "How to choose between genuine and aftermarket parts - and when used parts from breaking yards make sense.",
      body: `When a part fails, you have three realistic options in Zambia: genuine OEM, aftermarket, or a used part from a breaking yard.\n\nGenuine OEM parts are made by (or for) the vehicle manufacturer. Fit and quality are predictable, but they cost more and may need to be ordered. For safety-critical components - brake hydraulics, steering, airbags - genuine or certified parts are usually worth it.\n\nAftermarket parts are produced by independent manufacturers. Quality ranges from excellent (brand-name suppliers) to poor (unbranded imports). Buy aftermarket from reputable shops, ask about warranty, and be suspicious of prices too good to be true.\n\nUsed parts from breaking yards are the smart choice for expensive body panels, doors, lights, rims and interior trim - especially for discontinued models. On Autoparts.co.zm every used part shows its donor vehicle, so you can see exactly which vehicle it came from.\n\nWhatever you buy: match the part number or OEM number, not just the model name. If you are unsure, submit a Request a Part with a photo - suppliers will confirm fitment before quoting.`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 6 * 24 * 3600_000),
    },
    {
      slug: "buying-used-engine-guide", title: "Buying a Used Engine in Zambia: A Practical Checklist",
      excerpt: "Mileage, compression, donor history and the questions to ask before paying for a second-hand engine.",
      body: `A used engine can save you 50-70% versus a reconditioned unit - if you buy well.\n\n1. Know your engine code. A "Hilux 2.5" can mean a 2KD-FTV or an older 2L. The code is usually on a plate on the block.\n2. Ask for the donor vehicle history: year, mileage and why it was scrapped. A front-end collision donor with a healthy engine is ideal.\n3. Compression test: serious yards will let you hear the engine run or provide a compression number.\n4. Inspect externally: oil leaks around the head, cracked mounts, damaged threads, missing sensors.\n5. Match ancillaries: turbo, injectors, ECU and wiring loom compatibility differ across model years.\n6. Get it in writing: working condition, exchange window if it does not fit, and what is included.\n\nOn Autoparts.co.zm, breaking yards list donor vehicles with year and engine details - and you can message the yard directly with your registration to confirm fitment.`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 12 * 24 * 3600_000),
    },
    {
      slug: "fleet-maintenance-costs-zambia", title: "Controlling Fleet Maintenance Costs in Zambia",
      excerpt: "How transport, mining and delivery companies cut downtime with bulk quotations and supplier comparison.",
      body: `For a company running 10-200 vehicles, maintenance is one of the largest operating costs after fuel.\n\nThe biggest leak is sourcing friction: telephoning suppliers one by one, accepting the first price, and losing days waiting for parts. Companies that formalise sourcing typically cut parts costs 10-20%.\n\nPractical steps:\n1. Standardise consumables (oil, filters, brake pads) and buy them under a standing arrangement.\n2. For repairs and major parts, request quotations from at least three suppliers - including breaking yards for body panels and expensive assemblies.\n3. Track cost-per-vehicle-per-month; outliers reveal both bad vehicles and bad suppliers.\n4. Keep service histories; resale value depends on it.\n\nThe Autoparts.co.zm fleet maintenance marketplace lets registered companies post bulk requests - for parts, servicing or repairs - and receive competing quotations from vetted suppliers in one place.`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 20 * 24 * 3600_000),
    },
  ];
  for (const a of articles) {
    await prisma.blogArticle.upsert({
      where: { slug: a.slug },
      update: {},
      create: a,
    });
  }
  console.log("CMS + blog seeded");
}

// ---------------- Demo content ----------------
async function seedDemo(passwordHash: string) {
  const existing = await prisma.user.findFirst({ where: { isDemo: true } });
  if (existing) {
    console.log("Demo data: already seeded, skipping");
    return;
  }
  console.log("Seeding demo content (users, shops, yards, mechanics, listings, bookings)...");

  const towns = await prisma.town.findMany({ include: { district: { include: { province: true } } } });
  const townByName = new Map(towns.map((t) => [t.name, t]));
  const pickTown = (name: string) => townByName.get(name)!;
  const LUSAKA = pickTown("Lusaka");
  const KITWE = pickTown("Kitwe");
  const NDOLA = pickTown("Ndola");
  const LIVINGSTONE = pickTown("Livingstone");
  const CHINGOLA = pickTown("Chingola");
  const KABWE = pickTown("Kabwe");
  const SOLWEZI = pickTown("Solwezi");
  const CHIPATA = pickTown("Chipata");
  const MONGU = pickTown("Mongu");
  const KASAMA = pickTown("Kasama");

  const cats = await prisma.category.findMany({ where: { parentId: null } });
  const subcats = await prisma.category.findMany({ where: { parentId: { not: null } } });
  const catBySlug = new Map([...cats, ...subcats].map((c) => [c.slug, c]));
  const makes = await prisma.vehicleMake.findMany({ include: { models: true } });
  const makeByName = new Map(makes.map((m) => [m.name, m]));
  const serviceCats = await prisma.serviceCategory.findMany();
  const scBySlug = new Map(serviceCats.map((s) => [s.slug, s]));
  const plans = await prisma.subscriptionPlan.findMany();
  const planByCode = new Map(plans.map((p) => [p.code, p]));

  const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600_000);
  const inDays = (n: number) => new Date(Date.now() + n * 24 * 3600_000);

  // ---- Demo users ----
  const mkUser = async (data: {
    email: string; name: string; role: UserRole; phone?: string; adminRole?: AdminRole;
    town?: typeof LUSAKA; verified?: boolean; about?: string;
  }) => {
    return prisma.user.create({
      data: {
        email: data.email,
        phone: data.phone,
        passwordHash,
        name: data.name,
        role: data.role,
        adminRole: data.adminRole,
        accountStatus: "ACTIVE",
        emailVerified: true,
        phoneVerified: !!data.phone,
        townId: data.town?.id,
        provinceId: data.town?.provinceId,
        about: data.about,
        referralCode: Math.random().toString(36).slice(2, 10).toUpperCase(),
        isDemo: true,
      },
    });
  };

  const admin = await mkUser({
    email: "admin@autoparts.co.zm", name: "Platform Administrator", role: "ADMIN",
    adminRole: "SUPER_ADMIN", town: LUSAKA, phone: "0966000001",
    about: "Platform super administrator (demo account - replace via /admin/setup in production).",
  });

  const buyer1 = await mkUser({ email: "buyer@autoparts.co.zm", name: "Chanda Mwansa", role: "BUYER", town: LUSAKA, phone: "0977000001" });
  const buyer2 = await mkUser({ email: "buyer2@autoparts.co.zm", name: "Mutale Bwalya", role: "BUYER", town: KITWE, phone: "0977000002" });

  // ---- Seller shops ----
  const mkSeller = async (u: { email: string; name: string; phone: string }, s: {
    businessName: string; kind?: SellerKind; town: typeof LUSAKA; description: string; storeEnabled?: boolean;
  }, planCode?: string) => {
    const user = await mkUser({ email: u.email, name: u.name, role: "SELLER", phone: u.phone, town: s.town });
    const seller = await prisma.sellerProfile.create({
      data: {
        userId: user.id,
        businessName: s.businessName,
        slug: s.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).slice(2, 6),
        kind: s.kind || "SHOP",
        description: s.description,
        logoUrl: null,
        coverUrl: null,
        phone: u.phone,
        whatsapp: u.phone,
        addressText: `${s.town.name}, ${s.town.district.name}`,
        provinceId: s.town.provinceId,
        districtId: s.town.districtId,
        townId: s.town.id,
        openingHours: JSON.stringify({ mon: "08:00-17:30", tue: "08:00-17:30", wed: "08:00-17:30", thu: "08:00-17:30", fri: "08:00-17:30", sat: "08:00-14:00", sun: "Closed" }),
        socials: JSON.stringify({ facebook: `https://facebook.com/${s.businessName.replace(/\s+/g, "").toLowerCase()}` }),
        isVerified: true,
        storeEnabled: !!s.storeEnabled,
        isDemo: true,
        ratingAvg: 4.2 + Math.random() * 0.7,
        ratingCount: 8 + Math.floor(Math.random() * 40),
      },
    });
    if (planCode) {
      const plan = planByCode.get(planCode)!;
      await prisma.subscription.create({
        data: { userId: user.id, planId: plan.id, status: "ACTIVE", currentPeriodEnd: inDays(30), isDemo: true },
      });
    }
    return { user, seller };
  };

  const abc = await mkSeller(
    { email: "sales@abcmotors.co.zm", name: "ABC Motors Trading", phone: "0966111111" },
    { businessName: "ABC Motors & Spares", kind: "DEALER", town: LUSAKA, description: "Established dealer and importer of genuine and aftermarket spare parts for Japanese and European vehicles. Branches in Lusaka and Kitwe. Wholesale and retail.", storeEnabled: true },
    "PREMIUM_DEALER"
  );
  const kauto = await mkSeller(
    { email: "info@kwachaauto.co.zm", name: "Kwacha Auto Ltd", phone: "0966222222" },
    { businessName: "Kwacha Auto Spares", town: KITWE, description: "Copperbelt parts specialist: engine components, suspension, brakes and electricals for common Japanese pickups and sedans.", storeEnabled: true },
    "BUSINESS"
  );
  const townTyres = await mkSeller(
    { email: "sales@twntyres.co.zm", name: "Town & Country Tyres", phone: "0966333333" },
    { businessName: "Town & Country Tyres", town: NDOLA, description: "Tyres, rims, wheel alignment and balancing. New and used tyres with fitting on-site." },
    "BUSINESS"
  );
  const ind1 = await mkSeller(
    { email: "john.parts@gmail.com", name: "John Phiri", phone: "0966444444" },
    { businessName: "John's Auto Parts", kind: "INDIVIDUAL", town: LIVINGSTONE, description: "Independent seller of quality used parts collected over 15 years." },
    "STARTER"
  );
  const ind2 = await mkSeller(
    { email: "grace.batteries@gmail.com", name: "Grace Tembo", phone: "0966555555" },
    { businessName: "Grace Batteries & Oils", kind: "INDIVIDUAL", town: KABWE, description: "Batteries, engine oils and filters delivered around Kabwe and Kapiri Mposhi." },
    "STARTER"
  );
  const solParts = await mkSeller(
    { email: "solweziparts@gmail.com", name: "Solwezi Parts Hub", phone: "0966666666" },
    { businessName: "Solwezi Parts Hub", town: SOLWEZI, description: "Mining-region parts specialist: trucks, plant machinery and 4x4 components." },
    "BUSINESS"
  );

  // ---- Breaking yards ----
  const mkYard = async (u: { email: string; name: string; phone: string }, y: {
    name: string; town: typeof LUSAKA; description: string;
  }) => {
    const user = await mkUser({ email: u.email, name: u.name, role: "BREAKING_YARD", phone: u.phone, town: y.town });
    const yard = await prisma.breakingYardProfile.create({
      data: {
        userId: user.id,
        name: y.name,
        slug: y.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).slice(2, 6),
        description: y.description,
        phone: u.phone,
        whatsapp: u.phone,
        addressText: `${y.town.name}, ${y.town.district.name}`,
        provinceId: y.town.provinceId,
        districtId: y.town.districtId,
        townId: y.town.id,
        openingHours: JSON.stringify({ mon: "07:30-17:00", tue: "07:30-17:00", wed: "07:30-17:00", thu: "07:30-17:00", fri: "07:30-17:00", sat: "08:00-13:00", sun: "Closed" }),
        isVerified: true,
        isDemo: true,
        ratingAvg: 4.0 + Math.random() * 0.8,
        ratingCount: 5 + Math.floor(Math.random() * 25),
      },
    });
    return { user, yard };
  };

  const yard1 = await mkYard(
    { email: "yard@luanglayards.co.zm", name: "Luangla Breaking Yards", phone: "0977111111" },
    { name: "Luangla Breaking Yards", town: LUSAKA, description: "Large dismantling yard on the Great East Road. Specialised in Toyota and Nissan pickups, with a tracked inventory of every component from each donor vehicle." }
  );
  const yard2 = await mkYard(
    { email: "cbyard@gmail.com", name: "Copperbelt Vehicle Breakers", phone: "0977222222" },
    { name: "Copperbelt Vehicle Breakers", town: KITWE, description: "Dismantling sedans, pickups and light trucks since 2009. We ship parts countrywide via bus courier." }
  );
  const yard3 = await mkYard(
    { email: "zambezibreakers@gmail.com", name: "Zambezi Auto Breakers", phone: "0977333333" },
    { name: "Zambezi Auto Breakers", town: LIVINGSTONE, description: "Southern province breaking yard: Toyota, Mitsubishi, Isuzu. Walk in or request a part - we respond same day." }
  );

  // ---- Mechanics ----
  const mkMechanic = async (u: { email: string; name: string; phone: string }, m: {
    displayName: string; town: typeof LUSAKA; bio: string; specialties: string[]; years: number; mobile: boolean; hourly?: number;
  }, planCode?: string) => {
    const user = await mkUser({ email: u.email, name: u.name, role: "MECHANIC", phone: u.phone, town: m.town });
    const mech = await prisma.mechanicProfile.create({
      data: {
        userId: user.id,
        displayName: m.displayName,
        slug: m.displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).slice(2, 6),
        bio: m.bio,
        specialties: JSON.stringify(m.specialties),
        qualifications: JSON.stringify(["TEVETA Level 3 Automotive", "Trade Test Certificate"]),
        yearsExperience: m.years,
        mobileService: m.mobile,
        serviceRadiusKm: m.mobile ? 25 : 10,
        hourlyRate: m.hourly,
        provinceId: m.town.provinceId,
        districtId: m.town.districtId,
        townId: m.town.id,
        coverageAreas: JSON.stringify([m.town.name, m.town.district.name]),
        openingHours: JSON.stringify({ mon: "08:00-18:00", tue: "08:00-18:00", wed: "08:00-18:00", thu: "08:00-18:00", fri: "08:00-18:00", sat: "08:00-14:00" }),
        isVerified: true,
        isDemo: true,
        ratingAvg: 4.1 + Math.random() * 0.8,
        ratingCount: 4 + Math.floor(Math.random() * 30),
      },
    });
    if (planCode) {
      const plan = planByCode.get(planCode)!;
      await prisma.subscription.create({
        data: { userId: user.id, planId: plan.id, status: "ACTIVE", currentPeriodEnd: inDays(30), isDemo: true },
      });
    }
    // availability Mon-Sat 08:00-17:00
    for (let wd = 0; wd < 6; wd++) {
      await prisma.mechanicAvailability.create({
        data: { mechanicId: mech.id, weekday: wd, startMins: 8 * 60, endMins: 17 * 60 },
      });
    }
    return { user, mech };
  };

  const mech1 = await mkMechanic(
    { email: "david.mech@gmail.com", name: "David Zulu", phone: "0977444444" },
    { displayName: "David Zulu - Auto Electrician", town: LUSAKA, bio: "Auto electrician with 12 years on Toyota, Nissan and Mazda. Diagnostics, alternators, starter motors, wiring faults and ECU work.", specialties: ["Auto electrical", "Diagnostics", "Alternators & starters"], years: 12, mobile: false, hourly: 150 },
    "MECH_PRO"
  );
  const mech2 = await mkMechanic(
    { email: "mobilemech.kc@gmail.com", name: "Kennedy Chirwa", phone: "0977555555" },
    { displayName: "Kennedy Chirwa - Mobile Mechanic", town: LUSAKA, bio: "Mobile mechanic covering Lusaka's western suburbs. Roadside assistance, servicing, brakes and suspension at your home or office.", specialties: ["Mobile servicing", "Brakes", "Suspension", "Roadside assistance"], years: 8, mobile: true, hourly: 130 },
    "MECH_MOBILE_PREMIUM"
  );
  const mech3 = await mkMechanic(
    { email: "esther.mech@gmail.com", name: "Esther Nyirenda", phone: "0977666666" },
    { displayName: "Esther Nyirenda - Diesel Specialist", town: KITWE, bio: "Diesel injection and turbo specialist on the Copperbelt. Common-rail diagnostics, injector testing and turbo rebuilds.", specialties: ["Diesel injection", "Turbochargers", "Engine repair"], years: 15, mobile: false, hourly: 180 },
    "MECH_PRO"
  );
  const mech4 = await mkMechanic(
    { email: "peter.mech@gmail.com", name: "Peter Hachibande", phone: "0977777777" },
    { displayName: "Peter Hachibande", town: LIVINGSTONE, bio: "General mechanic: engines, gearboxes and clutch work. Workshop on Mosi-oa-Tunya Road.", specialties: ["Engine repair", "Gearbox", "Clutch"], years: 10, mobile: false, hourly: 120 }
  );

  // ---- Garages ----
  const mkGarage = async (u: { email: string; name: string; phone: string }, gg: {
    name: string; town: typeof LUSAKA; description: string; staff: number;
  }, planCode?: string) => {
    const user = await mkUser({ email: u.email, name: u.name, role: "GARAGE", phone: u.phone, town: gg.town });
    const garage = await prisma.garageProfile.create({
      data: {
        userId: user.id,
        name: gg.name,
        slug: gg.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).slice(2, 6),
        description: gg.description,
        phone: u.phone,
        whatsapp: u.phone,
        addressText: `${gg.town.name}, ${gg.town.district.name}`,
        provinceId: gg.town.provinceId,
        districtId: gg.town.districtId,
        townId: gg.town.id,
        openingHours: JSON.stringify({ mon: "08:00-17:00", tue: "08:00-17:00", wed: "08:00-17:00", thu: "08:00-17:00", fri: "08:00-17:00", sat: "08:00-13:00" }),
        staffCount: gg.staff,
        isVerified: true,
        isDemo: true,
        ratingAvg: 4.0 + Math.random() * 0.8,
        ratingCount: 10 + Math.floor(Math.random() * 30),
      },
    });
    if (planCode) {
      const plan = planByCode.get(planCode)!;
      await prisma.subscription.create({
        data: { userId: user.id, planId: plan.id, status: "ACTIVE", currentPeriodEnd: inDays(30), isDemo: true },
      });
    }
    return { user, garage };
  };

  const garage1 = await mkGarage(
    { email: "service@kasarani.co.zm", name: "Kasarani Motors", phone: "0977888888" },
    { name: "Kasarani Motors Workshop", town: LUSAKA, description: "Full-service garage in Lusaka: servicing, diagnostics, brakes, suspension, engine and gearbox work. Fleet accounts welcome.", staff: 9 },
    "GARAGE_PRO"
  );
  const garage2 = await mkGarage(
    { email: "ndolapanel@gmail.com", name: "Ndola Panel & Spray", phone: "0977999999" },
    { name: "Ndola Panel & Spray Centre", town: NDOLA, description: "Panel beating and spray painting: accident repairs, resprays, insurance work and colour matching.", staff: 6 },
    "GARAGE_PRO"
  );
  const garage3 = await mkGarage(
    { email: "kabweauto@gmail.com", name: "Kabwe Auto Care", phone: "0966123456" },
    { name: "Kabwe Auto Care", town: KABWE, description: "Servicing, tyres, batteries and general repairs on the Great North Road.", staff: 4 }
  );

  // ---- Fleet company ----
  const fleetUser = await mkUser({ email: "fleet@zamtrans.co.zm", name: "ZamTrans Logistics", role: "FLEET", town: LUSAKA, phone: "0966990000" });
  await prisma.fleetProfile.create({
    data: {
      userId: fleetUser.id,
      companyName: "ZamTrans Logistics",
      slug: "zamtrans-logistics",
      industry: "Transport & Logistics",
      fleetSize: 45,
      vehicleTypes: JSON.stringify(["Hino 300/500", "Isuzu NPR", "Toyota Hilux", "UD 40/45"]),
      contactPhone: "0966990000",
      addressText: "Lusaka, Zambia",
      townId: LUSAKA.id,
    },
  });

  // ---- Services ----
  const mkService = async (
    provider: "MECHANIC" | "GARAGE",
    p: { mechanicId?: string; garageId?: string },
    scSlug: string,
    name: string,
    priceType: "FIXED" | "FROM" | "QUOTE",
    priceFixed?: number,
    priceFrom?: number,
    locationType: "WORKSHOP" | "MOBILE" | "BOTH" = "WORKSHOP",
    durationMins?: number
  ) => {
    return prisma.service.create({
      data: {
        providerType: provider,
        mechanicId: p.mechanicId,
        garageId: p.garageId,
        categoryId: scBySlug.get(scSlug)!.id,
        name,
        priceType,
        priceFixed,
        priceFrom,
        locationType,
        durationMins,
        description: `${name} - professional service. ${
          priceType === "FIXED" ? `Fixed price ${priceFixed} ZMW.` : priceType === "FROM" ? `From ${priceFrom} ZMW depending on vehicle.` : "Quotation provided after inspection."
        }`,
      },
    });
  };

  await mkService("MECHANIC", { mechanicId: mech1.mech.id }, "computer-diagnostics", "Full computer diagnostics scan", "FIXED", 200, undefined, "WORKSHOP", 60);
  await mkService("MECHANIC", { mechanicId: mech1.mech.id }, "electrical-repairs", "Alternator repair/replacement", "FROM", undefined, 450, "BOTH", 120);
  await mkService("MECHANIC", { mechanicId: mech1.mech.id }, "electrical-repairs", "Starter motor repair", "FROM", undefined, 400);
  await mkService("MECHANIC", { mechanicId: mech2.mech.id }, "vehicle-servicing", "Mobile full service (oil, filters, checks)", "FROM", undefined, 550, "MOBILE", 120);
  await mkService("MECHANIC", { mechanicId: mech2.mech.id }, "brake-repairs", "Brake pads replacement (front)", "FROM", undefined, 350, "MOBILE", 90);
  await mkService("MECHANIC", { mechanicId: mech2.mech.id }, "roadside-assistance", "Roadside callout (jumpstart, minor fix)", "FIXED", 250, undefined, "MOBILE", 60);
  await mkService("MECHANIC", { mechanicId: mech3.mech.id }, "engine-repair", "Diesel injector removal & testing", "QUOTE", undefined, undefined, "WORKSHOP", 180);
  await mkService("MECHANIC", { mechanicId: mech3.mech.id }, "aircon-repairs", "AC regas & leak test", "FIXED", 500, undefined, "WORKSHOP", 90);
  await mkService("MECHANIC", { mechanicId: mech4.mech.id }, "clutch-replacement", "Clutch replacement", "QUOTE");
  await mkService("MECHANIC", { mechanicId: mech4.mech.id }, "engine-repair", "Engine top gasket work", "QUOTE");
  await mkService("GARAGE", { garageId: garage1.garage.id }, "vehicle-servicing", "Major service (filters + fluids + inspection)", "FROM", undefined, 900, "WORKSHOP", 180);
  await mkService("GARAGE", { garageId: garage1.garage.id }, "computer-diagnostics", "Diagnostics & fault finding", "FIXED", 250, undefined, "WORKSHOP", 60);
  await mkService("GARAGE", { garageId: garage1.garage.id }, "suspension-repairs", "Suspension repair & alignment check", "FROM", undefined, 600);
  await mkService("GARAGE", { garageId: garage2.garage.id }, "panel-beating", "Panel beating (per panel)", "QUOTE", undefined, undefined, "WORKSHOP");
  await mkService("GARAGE", { garageId: garage2.garage.id }, "spray-painting", "Full respray", "QUOTE");
  await mkService("GARAGE", { garageId: garage3.garage.id }, "battery-replacement", "Battery test & replacement", "FIXED", 100, undefined, "WORKSHOP", 30);
  await mkService("GARAGE", { garageId: garage3.garage.id }, "oil-changes", "Engine oil & filter change", "FROM", undefined, 300, "WORKSHOP", 45);

  // ---- Demo listings ----
  interface ListingSpec {
    seller?: string; yard?: string;
    title: string; cat: string; price: number;
    condition: ProductCondition; origin: PartOrigin;
    make?: string; model?: string; yearFrom?: number; yearTo?: number;
    town: string; brand?: string; partNumber?: string; oem?: string;
    desc: string; qty?: number; delivery?: boolean; images: string[];
    days?: number; status?: ListingStatus; featured?: "search" | "home" | "category";
  }

  const listings: ListingSpec[] = [
    // ABC Motors (premium dealer)
    { seller: "abc", title: "Toyota Hilux 2016 2.8 GD-6 Front Brake Pads Set (Genuine)", cat: "brake-pads", price: 1250, condition: "BRAND_NEW", origin: "GENUINE_OEM", make: "Toyota", model: "Hilux", yearFrom: 2015, yearTo: 2021, town: "Lusaka", brand: "Toyota", partNumber: "04465-0K220", oem: "04465-0K220", desc: "Genuine Toyota front brake pad set for Hilux Revo 2.8 GD-6. Sealed OEM packaging with Toyota part number 04465-0K220. Fits 2015-2021 Revo and Rogue. Collection in Lusaka or courier countrywide.", qty: 12, delivery: true, images: partImages("brake-pads"), days: 3, featured: "home" },
    { seller: "abc", title: "Toyota Land Cruiser 1HZ Complete Engine - Low Mileage Import", cat: "engine-assemblies", price: 85000, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Land Cruiser", yearFrom: 1990, yearTo: 2007, town: "Lusaka", brand: "Toyota", oem: "1HZ", desc: "Complete 4.2L 1HZ diesel engine removed from a 2005 Land Cruiser 70-series import with 138,000km. Engine ran before removal, compression tested, no smoke. Includes turbo, injectors and wiring. View and test at our Lusaka workshop.", qty: 1, images: partImages("engine"), days: 8, featured: "search" },
    { seller: "abc", title: "Alternator Toyota Corolla / Fielder 1.5 (OEM Refurbished)", cat: "alternators", price: 1850, condition: "REFURBISHED", origin: "GENUINE_OEM", make: "Toyota", model: "Fielder", yearFrom: 2006, yearTo: 2012, town: "Lusaka", brand: "Denso", desc: "Refurbished Denso alternator for Corolla Axio/Fielder 1.5 2NZ-FE. Professionally rebuilt with new bearings, regulator and brushes. 3-month warranty.", qty: 6, delivery: true, images: partImages("alternator"), days: 5 },
    { seller: "abc", title: "Mercedes-Benz Sprinter 315 Headlight (New)", cat: "headlights", price: 6800, condition: "BRAND_NEW", origin: "GENUINE_OEM", make: "Mercedes-Benz", model: "Sprinter", yearFrom: 2006, yearTo: 2017, town: "Lusaka", brand: "Mercedes-Benz", desc: "New headlamp assembly for Mercedes Sprinter 906 (2006-2017). Left and right available. Halogen version.", qty: 4, delivery: true, images: partImages("headlight"), days: 2 },
    { seller: "abc", title: "Genuine Toyota Water Pump - Hilux KUN25 2.5 D-4D", cat: "water-pumps", price: 1650, condition: "BRAND_NEW", origin: "GENUINE_OEM", make: "Toyota", model: "Hilux", yearFrom: 2005, yearTo: 2015, town: "Lusaka", brand: "Toyota", partNumber: "16100-09560", desc: "Genuine Toyota water pump with gasket for Hilux KUN25/KUN26 2KD-FTV engines. Sealed packaging.", qty: 8, delivery: true, images: partImages("water-pump"), days: 6 },
    { seller: "abc", title: "Nissan NP300 Hardbody Tail Light Pair (New Aftermarket)", cat: "tail-lights", price: 950, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Nissan", model: "NP300 Hardbody", yearFrom: 2015, yearTo: 2024, town: "Lusaka", brand: "Depo", desc: "Pair of new aftermarket tail lights for Nissan NP300 Hardbody (D23 S/C & D/C). Quality Depo units.", qty: 5, delivery: true, images: partImages("tail-light"), days: 4 },
    // Kwacha Auto (Copperbelt)
    { seller: "kauto", title: "Toyota Hilux D4D Turbocharger 2KD-FTV CT16 (Used, Tested)", cat: "turbochargers", price: 7500, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Hilux", yearFrom: 2005, yearTo: 2015, town: "Kitwe", brand: "Denso", oem: "17201-0L040", desc: "CT16 turbocharger from a running Hilux 2KD-FTV. No shaft play, tested boost. Ideal replacement for Whistling or seized turbos.", qty: 1, images: partImages("turbo"), days: 9 },
    { seller: "kauto", title: "Mazda BT-50 / Ford Ranger Front Shock Absorbers Pair", cat: "shock-absorbers", price: 2200, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Mazda", model: "BT-50", yearFrom: 2006, yearTo: 2011, town: "Kitwe", brand: "Monroe", desc: "Pair of Monroe gas shocks for BT-50 and Ranger 2006-2011. New in box.", qty: 3, delivery: true, images: partImages("shocks"), days: 7 },
    { seller: "kauto", title: "Toyota Corolla 110 Door Mirror Electric LH", cat: "mirrors", price: 450, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Corolla", yearFrom: 2000, yearTo: 2006, town: "Kitwe", desc: "Used electric door mirror, left side, for Corolla 110 series. Good glass, working motor.", qty: 2, images: partImages("mirror"), days: 10 },
    { seller: "kauto", title: "Isuzu KB / Rodeo Wheel Bearing Kit Front", cat: "wheel-bearings-hubs", price: 680, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Isuzu", model: "KB", yearFrom: 2003, yearTo: 2015, town: "Kitwe", brand: "SKF", desc: "SKF front wheel bearing kit for Isuzu KB 240/250/300. Includes seals and circlip.", qty: 10, delivery: true, images: partImages("bearing"), days: 12 },
    { seller: "kauto", title: "Starter Motor Toyota 1KZ / Hilux Surf (Reconditioned)", cat: "starter-motors", price: 1600, condition: "RECONDITIONED", origin: "GENUINE_OEM", make: "Toyota", model: "Surf", yearFrom: 1995, yearTo: 2002, town: "Kitwe", desc: "Reconditioned starter for 1KZ-TE engines. New solenoid and brushes, bench tested.", qty: 2, images: partImages("starter"), days: 14 },
    // Town & Country Tyres
    { seller: "townTyres", title: "Goodyear Wrangler AT SilentTrac 265/65R17 (Set of 4)", cat: "tyres", price: 9800, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Toyota", model: "Hilux", town: "Ndola", brand: "Goodyear", desc: "Set of 4 new Goodyear Wrangler All-Terrain tyres 265/65R17. Fitting, balancing and valves included at our Ndola branch. Hilux, Ranger, BT-50, D-Max.", qty: 3, images: partImages("tyres"), days: 5, featured: "category" },
    { seller: "townTyres", title: "Used Tyres 15\" & 16\" - Assorted, 70%+ Tread", cat: "tyres", price: 350, condition: "USED", origin: "AFTERMARKET", town: "Ndola", desc: "Quality imported used tyres from 70% tread. Popular sizes 175/65R14, 185/65R15, 195/65R15, 205/55R16. Per-tyre price, fitting K30.", qty: 60, delivery: true, images: partImages("used-tyres"), days: 15 },
    { seller: "townTyres", title: "Toyota Hilux D4D Alloy Rims 16\" (Set of 4, Used)", cat: "rims", price: 4200, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Hilux", yearFrom: 2010, yearTo: 2018, town: "Ndola", desc: "Set of 4 genuine 16-inch Hilux alloy rims. Straight, no cracks, some kerb marks. Tyres negotiable.", qty: 1, images: partImages("rims"), days: 20 },
    // John (individual, Livingstone)
    { seller: "ind1", title: "Toyota Vitz 1.0 Headlights Pair (Used, Good Glass)", cat: "headlights", price: 1100, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Vitz", yearFrom: 2005, yearTo: 2010, town: "Livingstone", desc: "Used headlights for Vitz SCP90. No cracks, good glass, lenses a bit hazy - polish included.", qty: 1, images: partImages("headlight"), days: 11 },
    { seller: "ind1", title: "Toyota Raum / Belta Rear Bumper (Used)", cat: "bumpers", price: 800, condition: "USED", origin: "GENUINE_OEM", make: "Toyota", model: "Belta", yearFrom: 2005, yearTo: 2012, town: "Livingstone", desc: "Used rear bumper pearl white. Small scratch on left corner, no cracks.", qty: 1, images: partImages("bumper"), days: 18 },
    { seller: "ind1", title: "Honda Fit GD1 Radio & Speakers Set", cat: "audio-systems", price: 550, condition: "USED", origin: "GENUINE_OEM", make: "Honda", model: "Fit", yearFrom: 2001, yearTo: 2007, town: "Livingstone", desc: "Complete original radio with front and rear speakers removed from a Fit GD1. Working order.", qty: 1, images: partImages("radio"), days: 25 },
    // Grace (individual, Kabwe)
    { seller: "ind2", title: "Exide 65Ah Car Battery - New with 12 Month Warranty", cat: "car-batteries", price: 1150, condition: "BRAND_NEW", origin: "AFTERMARKET", town: "Kabwe", brand: "Exide", desc: "New Exide 65Ah 12V battery. Fits most Japanese sedans and small pickups. Free fitting in Kabwe, delivery to Kapiri Mposhi.", qty: 15, delivery: true, images: partImages("battery"), days: 7, featured: "search" },
    { seller: "ind2", title: "Total Quartz 10W-40 Engine Oil 5L (New)", cat: "engine-oil", price: 480, condition: "BRAND_NEW", origin: "AFTERMARKET", town: "Kabwe", brand: "Total", desc: "Total Quartz 5000 Diesel 10W-40, 5 litres. Sealed. Semi-synthetic, ideal for diesel pickups. Collection or delivery Kabwe/Kapiri.", qty: 40, delivery: true, images: partImages("oil"), days: 9 },
    { seller: "ind2", title: "Oil Filter Toyota 90915-YZZE1 (New)", cat: "oil-filters", price: 90, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Toyota", town: "Kabwe", brand: "Toyota", partNumber: "90915-YZZE1", desc: "Genuine-spec oil filter fits most Toyota 1KR/1NZ/2NZ/2ZR engines. Vitz, Axio, Fielder, Probox, Belta, IST, Passo.", qty: 50, delivery: true, images: partImages("oil-filter"), days: 3 },
    // Solwezi Parts Hub
    { seller: "solParts", title: "Hino 500 Brake Chamber T30/30 (New)", cat: "air-brake-components", price: 1450, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Hino", model: "500 Series", town: "Solwezi", desc: "New T30/30 service brake chambers for Hino 500 and similar trucks. Sold in pairs.", qty: 6, delivery: true, images: partImages("brake-chamber"), days: 16 },
    { seller: "solParts", title: "Komatsu PC200 Hydraulic Filter Kit (New)", cat: "plant-filters", price: 2350, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Komatsu", model: "PC200 Excavator", town: "Solwezi", desc: "Complete hydraulic filter service kit for PC200-8: pilot, return and suction filters with O-rings.", qty: 4, delivery: true, images: partImages("hydraulic-filter"), days: 22 },
    { seller: "solParts", title: "Land Rover Defender 300TDi Snorkel Kit (New)", cat: "snorkels", price: 1800, condition: "BRAND_NEW", origin: "AFTERMARKET", make: "Land Rover", model: "Defender", yearFrom: 1993, yearTo: 2016, town: "Solwezi", desc: "Raised air intake snorkel kit for Defender 90/110 300TDi/TD5. Includes all hardware and template.", qty: 2, delivery: true, images: partImages("snorkel"), days: 30 },
    // A rejected/pending listing to show moderation
    { seller: "ind1", title: "Cheap Brake Pads Unbranded (Any Car)", cat: "brake-pads", price: 100, condition: "BRAND_NEW", origin: "AFTERMARKET", town: "Livingstone", desc: "Unbranded brake pads any car cheap cheap.", qty: 30, status: "PENDING_APPROVAL", images: partImages("brake-pads"), days: 1 },
    // Second wave: full-catalogue coverage (see prisma/data/demo-extra.ts)
    ...EXTRA_LISTINGS,
  ];

  const sellerMap = new Map<string, { user: { id: string }; seller: { id: string; townId: string | null; districtId: string | null; provinceId: string | null; businessName: string; kind: string } }>([
    ["abc", abc], ["kauto", kauto], ["townTyres", townTyres], ["ind1", ind1], ["ind2", ind2], ["solParts", solParts],
  ]);

  let created = 0;
  for (const L of listings) {
    const owner = L.seller ? sellerMap.get(L.seller)! : null;
    const town = townByName.get(L.town)!;
    const cat = catBySlug.get(L.cat)!;
    const make = L.make ? makeByName.get(L.make) : undefined;
    const model = make && L.model ? make.models.find((m) => m.name === L.model) : undefined;
    const status = L.status || "ACTIVE";
    const featuredUntil = L.featured === "search" || L.featured === "category" ? inDays(7) : null;
    const homeUntil = L.featured === "home" ? inDays(7) : null;
    const product = await prisma.product.create({
      data: {
        slug: L.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 70) + "-" + Math.random().toString(36).slice(2, 6),
        title: L.title,
        description: L.desc,
        price: L.price,
        priceType: (L.price <= 300 || L.cat === "engine-oil" || L.cat === "oil-filters" || L.cat === "car-batteries") ? "FIXED" : "NEGOTIABLE",
        condition: L.condition,
        partOrigin: L.origin,
        brand: L.brand,
        partNumber: L.partNumber,
        oemNumber: L.oem,
        stockQty: L.qty ?? 1,
        deliveryAvailable: !!L.delivery,
        collectionAvailable: true,
        deliveryNote: L.delivery ? "Bus courier to major towns 2-4 days; quoted at checkout." : null,
        categoryId: cat.id,
        sellerId: owner?.seller.id,
        yardId: null,
        sellerKind: (owner ? (owner.seller.kind as SellerKind) : "INDIVIDUAL"),
        makeId: make?.id,
        modelId: model?.id,
        yearFrom: L.yearFrom,
        yearTo: L.yearTo,
        provinceId: town.provinceId,
        districtId: town.districtId,
        townId: town.id,
        areaText: town.name,
        status,
        expiresAt: inDays(30),
        featuredUntil,
        homepageFeaturedUntil: homeUntil,
        categoryFeaturedUntil: L.featured === "category" ? inDays(7) : null,
        views: 20 + Math.floor(Math.random() * 600),
        enquiryCount: Math.floor(Math.random() * 8),
        favouriteCount: Math.floor(Math.random() * 20),
        isDemo: true,
        createdAt: daysAgo(L.days || 5),
      },
    });
    for (const [i, url] of L.images.entries()) {
      await prisma.productImage.create({ data: { productId: product.id, url, sortOrder: i, alt: L.title } });
    }
    if (make && model) {
      await prisma.productCompatibility.create({
        data: { productId: product.id, makeId: make.id, modelId: model.id, yearFrom: L.yearFrom, yearTo: L.yearTo },
      });
    }
    created++;
  }

  // ---- Donor vehicles + parts for breaking yards ----
  const donorSpecs: { yard: string; make: string; model: string; year: number; colour: string; engineText: string; mileage: number; status: "PARTS_AVAILABLE" | "DISMANTLING" | "IN_YARD" | "COMPLETED"; days: number; parts: number[] }[] = [
    { yard: "yard1", make: "Toyota", model: "Hilux", year: 2016, colour: "Silver", engineText: "2.8 GD-6 Diesel", mileage: 145000, status: "PARTS_AVAILABLE", days: 30, parts: [0, 1, 4, 5, 6, 7, 12, 13, 18, 19, 20, 21, 30, 32, 33, 34, 35, 38, 40, 42] },
    { yard: "yard1", make: "Toyota", model: "Voxy", year: 2014, colour: "Pearl White", engineText: "2.0 Petrol", mileage: 98000, status: "PARTS_AVAILABLE", days: 20, parts: [0, 1, 4, 6, 7, 12, 13, 18, 19, 27, 28, 29, 30, 33, 38] },
    { yard: "yard1", make: "Nissan", model: "Navara", year: 2012, colour: "Black", engineText: "2.5 YD25 Diesel", mileage: 210000, status: "DISMANTLING", days: 10, parts: [0, 1, 4, 5, 18, 19, 20, 21, 35, 40] },
    { yard: "yard2", make: "Mitsubishi", model: "Outlander", year: 2010, colour: "Grey", engineText: "2.4 Petrol", mileage: 176000, status: "PARTS_AVAILABLE", days: 25, parts: [0, 1, 4, 6, 12, 13, 18, 27, 28, 30, 33, 38] },
    { yard: "yard2", make: "Isuzu", model: "KB", year: 2013, colour: "White", engineText: "2.5 4JK1 Diesel", mileage: 189000, status: "PARTS_AVAILABLE", days: 15, parts: [0, 1, 2, 4, 5, 6, 7, 12, 13, 18, 19, 20, 21, 30, 35, 38, 40, 42] },
    { yard: "yard2", make: "Toyota", model: "Corolla", year: 2009, colour: "Blue", engineText: "1.8 2ZR-FE Petrol", mileage: 156000, status: "PARTS_AVAILABLE", days: 40, parts: [0, 1, 4, 6, 7, 12, 13, 18, 27, 28, 29, 30, 33, 34, 38] },
    { yard: "yard3", make: "Mitsubishi", model: "L200", year: 2011, colour: "Red", engineText: "2.5 4D56 Diesel", mileage: 198000, status: "DISMANTLING", days: 8, parts: [0, 1, 4, 5, 6, 18, 19, 20, 21, 35] },
    { yard: "yard3", make: "Toyota", model: "Vitz", year: 2013, colour: "Silver", engineText: "1.0 1KR-FE Petrol", mileage: 87000, status: "PARTS_AVAILABLE", days: 12, parts: [0, 1, 4, 6, 7, 12, 13, 18, 19, 27, 28, 30, 33, 38] },
    { yard: "yard3", make: "Nissan", model: "Hardbody", year: 2008, colour: "Green", engineText: "2.7 TD27 Diesel", mileage: 265000, status: "COMPLETED", days: 60, parts: [4, 5, 6, 18, 19, 20, 21, 40] },
  ];
  const yardMap = new Map<string, { user: { id: string }; yard: { id: string } }>([["yard1", yard1], ["yard2", yard2], ["yard3", yard3]]);

  let donors = 0;
  let yardParts = 0;
  for (const d of donorSpecs) {
    const yard = yardMap.get(d.yard)!.yard;
    const make = makeByName.get(d.make)!;
    const model = make.models.find((m) => m.name === d.model);
    const donor = await prisma.donorVehicle.create({
      data: {
        yardId: yard.id,
        makeId: make.id,
        modelId: model!.id,
        year: d.year,
        regPlate: `BAX ${1000 + Math.floor(Math.random() * 8000)}ZM`,
        vinLast4: Math.random().toString().slice(2, 6),
        engineText: d.engineText,
        trans: Math.random() > 0.4 ? "MANUAL" : "AUTOMATIC",
        bodyType: model?.bodyType || "SUV",
        colour: d.colour,
        mileageKm: d.mileage,
        status: d.status,
        notes: `${d.colour} ${d.year} ${d.make} ${d.model}. Parts removed carefully; test before purchase where possible.`,
        images: JSON.stringify(partImages("donor-yard", 2)),
        isDemo: true,
        createdAt: daysAgo(d.days),
      },
    });
    donors++;
    for (const idx of d.parts) {
      const name = DONOR_PART_CHECKLIST[idx];
      const sold = Math.random() < 0.15;
      const price = Math.round(150 + Math.random() * 3500);
      await prisma.donorVehiclePart.create({
        data: {
          donorVehicleId: donor.id,
          name,
          categoryId: null,
          partState: Math.random() < 0.85 ? "USED" : "DAMAGED",
          qualityNote: Math.random() < 0.5 ? "Good working condition, tested." : "Cosmetic marks, fully functional.",
          price: sold ? price : price,
          priceOnRequest: Math.random() < 0.2,
          qty: 1,
          status: sold ? "SOLD" : "AVAILABLE",
        },
      });
      yardParts++;
    }
  }

  // ---- Reviews ----
  const reviewBodies = [
    "Great service, the part matched perfectly and was exactly as described.",
    "Fast response and fair price. Will buy again.",
    "Fixed my car the same day. Very professional mechanic.",
    "Good communication and the gearbox is working well. Recommended.",
    "Part was ready for collection when I arrived. Solid experience.",
    "Honest advice, did not oversell. Thank you.",
  ];
  const reviewTargets: { type: "SELLER" | "MECHANIC" | "GARAGE" | "BREAKING_YARD"; id: string }[] = [
    { type: "SELLER", id: abc.seller.id }, { type: "SELLER", id: kauto.seller.id }, { type: "SELLER", id: townTyres.seller.id },
    { type: "MECHANIC", id: mech1.mech.id }, { type: "MECHANIC", id: mech2.mech.id }, { type: "MECHANIC", id: mech3.mech.id },
    { type: "GARAGE", id: garage1.garage.id }, { type: "GARAGE", id: garage2.garage.id },
    { type: "BREAKING_YARD", id: yard1.yard.id }, { type: "BREAKING_YARD", id: yard2.yard.id },
  ];
  for (const t of reviewTargets) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const rating = Math.random() < 0.75 ? 5 : 4;
      const target: Record<string, string> = {};
      if (t.type === "SELLER") target.sellerId = t.id;
      if (t.type === "MECHANIC") target.mechanicId = t.id;
      if (t.type === "GARAGE") target.garageId = t.id;
      if (t.type === "BREAKING_YARD") target.yardId = t.id;
      await prisma.review.create({
        data: {
          authorId: i % 2 === 0 ? buyer1.id : buyer2.id,
          targetType: t.type,
          rating,
          title: rating === 5 ? "Excellent" : "Good experience",
          body: reviewBodies[Math.floor(Math.random() * reviewBodies.length)],
          isDemo: true,
          ...target,
        },
      });
    }
  }

  // ---- Demo parts requests + quotations ----
  const req1 = await prisma.partsRequest.create({
    data: {
      ref: "RQ-DEMO001",
      buyerId: buyer1.id,
      type: "PART",
      title: "Toyota Hilux 2016 fan belt / serpentine belt 2.8 GD-6",
      description: "Need the serpentine belt and tensioner for a 2016 Hilux 2.8 GD-6 double cab. Part number if possible 90916-02612 or equivalent. Prefer Lusaka or Copperbelt.",
      makeId: makeByName.get("Toyota")!.id,
      modelId: makeByName.get("Toyota")!.models.find((m) => m.name === "Hilux")!.id,
      year: 2016,
      partNumber: "90916-02612",
      budgetMin: 300,
      budgetMax: 800,
      urgency: "URGENT",
      townId: LUSAKA.id,
      provinceId: LUSAKA.provinceId,
      contactPref: "WHATSAPP",
      status: "QUOTED",
      quotedCount: 2,
      closesAt: inDays(7),
      isDemo: true,
      createdAt: daysAgo(2),
    },
  });
  await prisma.quotation.create({ data: { requestId: req1.id, sellerId: abc.seller.id, price: 620, partState: "USED", partOrigin: "GENUINE_OEM", leadTimeDays: 0, deliveryNote: "Same-day collection Lusaka", note: "Genuine belt kit available, tensioner extra K450.", status: "SUBMITTED", leadSpent: true } });
  await prisma.quotation.create({ data: { requestId: req1.id, yardId: yard1.yard.id, price: 350, partState: "USED", partOrigin: "GENUINE_OEM", leadTimeDays: 1, deliveryNote: "Next-day bus to Lusaka", note: "Original Toyota belt from a 2016 donor we just dismantled. Good condition.", status: "SUBMITTED", leadSpent: true } });

  const req2 = await prisma.partsRequest.create({
    data: {
      ref: "RQ-DEMO002",
      buyerId: buyer2.id,
      type: "PART",
      title: "Mitsubishi Outlander 2010 front bumper + grille",
      description: "Front bumper and grille for Outlander 2010 after a bump in Kitwe. Colour does not matter much, will respray. Photos of any damage appreciated before quoting.",
      makeId: makeByName.get("Mitsubishi")!.id,
      modelId: makeByName.get("Mitsubishi")!.models.find((m) => m.name === "Outlander")!.id,
      year: 2010,
      budgetMax: 2500,
      urgency: "NORMAL",
      townId: KITWE.id,
      provinceId: KITWE.provinceId,
      contactPref: "PHONE",
      status: "OPEN",
      closesAt: inDays(10),
      isDemo: true,
      createdAt: daysAgo(1),
    },
  });

  const req3 = await prisma.partsRequest.create({
    data: {
      ref: "RQ-DEMO003",
      buyerId: fleetUser.id,
      type: "FLEET",
      title: "Bulk service kits for 18 Hino 300 & Isuzu NPR trucks",
      description: "Quarterly service kits: oil filters, fuel filters, air filters and 15W-40 engine oil for 18 trucks (12x Hino 300 5.0D, 6x Isuzu NPR). Need a standing quarterly quotation. Delivery to Lusaka depot.",
      companyName: "ZamTrans Logistics",
      fleetSize: 45,
      vehicleTypes: JSON.stringify(["Hino 300", "Isuzu NPR"]),
      categoryId: catBySlug.get("filters-lubricants")!.id,
      budgetMin: 20000,
      budgetMax: 45000,
      urgency: "NORMAL",
      townId: LUSAKA.id,
      provinceId: LUSAKA.provinceId,
      contactPref: "EMAIL",
      status: "OPEN",
      closesAt: inDays(14),
      isDemo: true,
      createdAt: daysAgo(3),
    },
  });

  // ---- Demo bookings ----
  const services = await prisma.service.findMany({ include: { mechanic: true, garage: true } });
  const diagService = services.find((s) => s.name.includes("diagnostics") && s.mechanicId);
  const mobileService = services.find((s) => s.name.includes("Mobile full service"));
  const majorService = services.find((s) => s.name.includes("Major service"));
  const booking1 = await prisma.booking.create({
    data: {
      ref: "BK-DEMO001",
      customerId: buyer1.id,
      serviceId: diagService?.id,
      mechanicId: diagService?.mechanicId,
      categoryId: diagService?.categoryId || scBySlug.get("computer-diagnostics")!.id,
      vehicleDesc: "Toyota Fielder 2010, 1.5 petrol, registration BAX 1234",
      problemDesc: "Engine check light on, rough idle in the mornings. Wants full scan and diagnosis.",
      locationType: "WORKSHOP",
      townId: LUSAKA.id,
      scheduledFor: inDays(2),
      status: "ACCEPTED",
      isDemo: true,
      createdAt: daysAgo(1),
    },
  });
  const booking2 = await prisma.booking.create({
    data: {
      ref: "BK-DEMO002",
      customerId: buyer2.id,
      serviceId: mobileService?.id,
      mechanicId: mobileService?.mechanicId,
      categoryId: mobileService?.categoryId || scBySlug.get("vehicle-servicing")!.id,
      vehicleDesc: "Nissan X-Trail 2008, 2.0 petrol",
      problemDesc: "Full service at home in Kwacha, Kitwe. Oil and filters.",
      locationType: "MOBILE",
      addressText: "Kwacha, Kitwe",
      townId: KITWE.id,
      scheduledFor: inDays(3),
      status: "PENDING",
      isDemo: true,
      createdAt: daysAgo(0),
    },
  });
  const booking3 = await prisma.booking.create({
    data: {
      ref: "BK-DEMO003",
      customerId: buyer1.id,
      serviceId: majorService?.id,
      garageId: majorService?.garageId,
      categoryId: majorService?.categoryId || scBySlug.get("vehicle-servicing")!.id,
      vehicleDesc: "Toyota Hilux 2014, 2.5 D-4D",
      problemDesc: "Major service before a trip to Chipata.",
      locationType: "WORKSHOP",
      townId: LUSAKA.id,
      scheduledFor: daysAgo(10),
      quotedAmount: 950,
      finalAmount: 950,
      status: "CONFIRMED",
      completedAt: daysAgo(9),
      confirmedAt: daysAgo(8),
      commissionPct: 6,
      commissionAmount: 57,
      isDemo: true,
      createdAt: daysAgo(11),
    },
  });
  await prisma.commission.create({
    data: { bookingId: booking3.id, amount: 57, pct: 6, status: "PAID" },
  });
  await prisma.review.create({
    data: {
      authorId: buyer1.id,
      targetType: "GARAGE",
      garageId: garage1.garage.id,
      bookingId: booking3.id,
      rating: 5,
      title: "Fleet-grade service",
      body: "Hilux was ready on time, they showed me the old filters. Highly recommended for pre-trip services.",
      verifiedBooking: true,
      isDemo: true,
    },
  });

  // ---- Messaging demo ----
  const firstProduct = await prisma.product.findFirst({ where: { sellerId: abc.seller.id } });
  if (firstProduct) {
    const conv = await prisma.conversation.create({
      data: {
        context: "PRODUCT",
        productId: firstProduct.id,
        buyerId: buyer1.id,
        sellerUserId: abc.user.id,
        title: firstProduct.title,
        isDemo: true,
        lastMessageAt: daysAgo(1),
      },
    });
    await prisma.message.createMany({
      data: [
        { conversationId: conv.id, senderId: buyer1.id, body: "Hello, is this the Revo 2016-2021 fitment? I have a 2018 Hilux 2.8.", createdAt: daysAgo(2) },
        { conversationId: conv.id, senderId: abc.user.id, body: "Yes, this set fits the Revo 2015-2021 including the 2018 2.8 GD-6. We have 12 sets in stock.", createdAt: daysAgo(1), readAt: daysAgo(1) },
        { conversationId: conv.id, senderId: buyer1.id, body: "Great. Can you do K1,150 for two sets if I collect tomorrow?", createdAt: daysAgo(1) },
      ],
    });
    await prisma.conversation.update({ where: { id: conv.id }, data: { sellerUnread: 1 } });
  }

  // ---- Advertiser + campaign demo ----
  const advertiser = await mkUser({
    email: "ads@zamtyres.co.zm", name: "Zam Tyre Distributors", role: "BUYER", town: LUSAKA, phone: "0966770000",
    about: "National tyre distributor advertising on Autoparts.co.zm.",
  });
  const placement = await prisma.adPlacement.findUnique({ where: { code: "HOME_TOP" } });
  if (placement) {
    await prisma.adCampaign.create({
      data: {
        advertiserId: advertiser.id,
        placementId: placement.id,
        name: "Zam Tyres - Homepage banner (Dec)",
        imageUrl: img("ad-tyres"),
        linkUrl: "/spare-parts?category=tyres",
        status: "ACTIVE",
        startAt: daysAgo(5),
        endAt: inDays(25),
        budget: 300,
        impressions: 1420,
        clicks: 63,
        approvedById: admin.id,
        createdAt: daysAgo(6),
      },
    });
    await prisma.adCampaign.create({
      data: {
        advertiserId: advertiser.id,
        placementId: placement.id,
        name: "Zam Tyres - Homepage banner (Jan, pending)",
        imageUrl: img("ad-tyres"),
        linkUrl: "/spare-parts?category=tyres",
        status: "PENDING_REVIEW",
        startAt: inDays(35),
        endAt: inDays(65),
        budget: 300,
        createdAt: daysAgo(1),
      },
    });
  }

  // ---- Payments demo ----
  await prisma.payment.create({
    data: {
      ref: "AP-DEMO-SUB-001",
      userId: abc.user.id,
      provider: "MANUAL",
      method: "MTN_MOMO",
      purpose: "SUBSCRIPTION",
      purposeRef: planByCode.get("PREMIUM_DEALER")!.id,
      amount: 750,
      status: "COMPLETED",
      meta: JSON.stringify({ planId: planByCode.get("PREMIUM_DEALER")!.id, isYearly: false }),
      verifiedById: admin.id,
      verifiedAt: daysAgo(28),
      createdAt: daysAgo(28),
    } as never,
  });

  // Pending manual payment for admin demo
  await prisma.payment.create({
    data: {
      ref: "AP-DEMO-PEND-001",
      userId: kauto.user.id,
      provider: "MANUAL",
      method: "AIRTEL_MONEY",
      purpose: "LEAD_CREDITS",
      amount: 200,
      status: "AWAITING_VERIFICATION",
      meta: JSON.stringify({ credits: 50, packageName: "Growth Pack" }),
      createdAt: daysAgo(0),
    },
  });

  // Lead ledger demo
  await prisma.leadTransaction.create({ data: { userId: abc.user.id, delta: 100, reason: "SUBSCRIPTION_GRANT", balanceAfter: 100, note: "Premium Dealer monthly credits", createdAt: daysAgo(28) } });
  await prisma.leadTransaction.create({ data: { userId: abc.user.id, delta: -1, reason: "SPEND", balanceAfter: 99, requestId: req1.id, note: "Quotation on RQ-DEMO001", createdAt: daysAgo(2) } });

  console.log(`  ${created} listings, ${donors} donor vehicles, ${yardParts} yard parts, 4 requests, 3 bookings`);
  console.log("Demo accounts (password Demo#Pass2026!):");
  console.log("  admin@autoparts.co.zm  - Super Administrator");
  console.log("  buyer@autoparts.co.zm  - Buyer");
  console.log("  sales@abcmotors.co.zm  - Premium Dealer seller");
  console.log("  yard@luanglayards.co.zm - Breaking yard");
  console.log("  david.mech@gmail.com   - Mechanic");
  console.log("  service@kasarani.co.zm - Garage");
  console.log("  fleet@zamtrans.co.zm   - Fleet company");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
