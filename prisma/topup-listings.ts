// ============================================================
// TOP-UP DEMO LISTINGS
// Applies prisma/data/demo-extra.ts listings to an ALREADY
// seeded database (seed.ts skips demo content when demo users
// exist). Idempotent: listings whose title already exists are
// skipped, so it can be re-run safely.
//
// Run: npx tsx prisma/topup-listings.ts
// ============================================================
import { PrismaClient, SellerKind } from "@prisma/client";
import { EXTRA_LISTINGS } from "./data/demo-extra";

const prisma = new PrismaClient();

const SELLER_BY_KEY: Record<string, string> = {
  abc: "ABC Motors & Spares",
  kauto: "Kwacha Auto Spares",
  townTyres: "Town & Country Tyres",
  ind1: "John's Auto Parts",
  ind2: "Grace Batteries & Oils",
  solParts: "Solwezi Parts Hub",
};

async function main() {
  const towns = await prisma.town.findMany({ include: { district: { include: { province: true } } } });
  const townByName = new Map(towns.map((t) => [t.name, t]));
  const categories = await prisma.category.findMany();
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const makes = await prisma.vehicleMake.findMany({ include: { models: true } });
  const makeByName = new Map(makes.map((m) => [m.name, m]));

  const sellerProfiles = await prisma.sellerProfile.findMany({ where: { isDemo: true } });
  const sellerByBusiness = new Map(sellerProfiles.map((s) => [s.businessName, s]));

  const inDays = (n: number) => new Date(Date.now() + n * 24 * 3600_000);
  const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600_000);

  let created = 0;
  let skipped = 0;

  for (const L of EXTRA_LISTINGS) {
    const existing = await prisma.product.findFirst({ where: { title: L.title } });
    if (existing) { skipped++; continue; }

    if (L.seller && !SELLER_BY_KEY[L.seller]) throw new Error(`Unknown seller key: ${L.seller}`);
    const seller = L.seller ? sellerByBusiness.get(SELLER_BY_KEY[L.seller]) : undefined;
    if (L.seller && !seller) throw new Error(`Seller profile not found for: ${L.seller}`);

    const town = townByName.get(L.town);
    if (!town) throw new Error(`Town not found: ${L.town}`);
    const cat = catBySlug.get(L.cat);
    if (!cat) throw new Error(`Category not found: ${L.cat}`);
    const make = L.make ? makeByName.get(L.make) : undefined;
    const model = make && L.model ? make.models.find((m) => m.name === L.model) : undefined;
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
        sellerId: seller?.id,
        yardId: null,
        sellerKind: (seller?.kind as SellerKind) || "INDIVIDUAL",
        makeId: make?.id,
        modelId: model?.id,
        yearFrom: L.yearFrom,
        yearTo: L.yearTo,
        provinceId: town.provinceId,
        districtId: town.districtId,
        townId: town.id,
        areaText: town.name,
        status: L.status || "ACTIVE",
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

  console.log(`Top-up complete: created ${created}, skipped ${skipped}, total now ${await prisma.product.count()}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
