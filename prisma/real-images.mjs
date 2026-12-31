// ============================================================
// REAL-IMAGE UPDATER
// Replaces placeholder /demo/*.jpg references with the real
// photography pool in public/demo/parts/<type>-<n>.jpg for:
//   - ProductImage rows (all demo products, 2-3 photos each,
//     lead photo rotated so same-type listings differ)
//   - DonorVehicle.images + DonorVehiclePart.images (JSON)
//   - AdCampaign.imageUrl
// Idempotent: products whose first image already starts with
// /demo/parts/ are skipped unless --force.
// Run: node prisma/real-images.mjs [--force]
// ============================================================
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();
const FORCE = process.argv.includes("--force");
const PARTS_DIR = path.join(process.cwd(), "public", "demo", "parts");

// pool keys per type, discovered from disk
function pool(type) {
  const out = [];
  for (let i = 1; i <= 6; i++) {
    const p = `/demo/parts/${type}-${i}.jpg`;
    if (fs.existsSync(path.join(PARTS_DIR, `${type}-${i}.jpg`))) out.push(p);
  }
  return out;
}

// category slug -> part type (title heuristics override for tyres)
const TYPE_BY_CATEGORY = {
  "brake-pads": "brake-pads",
  "brake-discs": "brake-pads",
  "engine-assemblies": "engine",
  "gearbox-assemblies": "gearbox",
  "alternators": "alternator",
  "starter-motors": "starter",
  "headlights": "headlight",
  "fog-lights": "fog-light",
  "tail-lights": "tail-light",
  "water-pumps": "water-pump",
  "turbochargers": "turbo",
  "shock-absorbers": "shocks",
  "mirrors": "mirror",
  "wheel-bearings-hubs": "bearing",
  "rims": "rims",
  "bumpers": "bumper",
  "audio-systems": "radio",
  "car-batteries": "battery",
  "truck-batteries": "battery",
  "engine-oil": "oil",
  "oil-filters": "oil-filter",
  "air-filters": "air-filter",
  "fuel-filters": "fuel-filter",
  "air-brake-components": "brake-chamber",
  "plant-filters": "hydraulic-filter",
  "snorkels": "snorkel",
};

function tyreType(title) {
  if (/used/i.test(title)) return "used-tyres";
  if (/truck|bus|11\.00|315\/80/i.test(title)) return "ad-tyres";
  return "tyres";
}

function pick(poolArr, offset, count) {
  if (poolArr.length === 0) return [];
  const out = [];
  for (let i = 0; i < Math.min(count, poolArr.length); i++) {
    out.push(poolArr[(offset + i) % poolArr.length]);
  }
  return out;
}

async function main() {
  const typeCounters = new Map();

  // ---------- Products ----------
  const products = await prisma.product.findMany({
    where: { isDemo: true },
    include: { category: { select: { slug: true } }, images: { orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  let updatedProducts = 0, skippedProducts = 0, noPool = 0;
  for (const p of products) {
    if (!FORCE && p.images[0]?.url?.startsWith("/demo/parts/")) { skippedProducts++; continue; }
    let type = TYPE_BY_CATEGORY[p.category?.slug] || null;
    if (p.category?.slug === "tyres") type = tyreType(p.title);
    if (!type) type = "hero-parts";
    const poolArr = pool(type);
    if (poolArr.length === 0) { console.log(`NO POOL for ${type} (${p.title})`); noPool++; continue; }
    const offset = typeCounters.get(type) || 0;
    typeCounters.set(type, offset + 1);
    const urls = pick(poolArr, offset, 3);
    await prisma.productImage.deleteMany({ where: { productId: p.id } });
    for (const [i, url] of urls.entries()) {
      await prisma.productImage.create({ data: { productId: p.id, url, sortOrder: i, alt: p.title } });
    }
    updatedProducts++;
  }

  // ---------- Donor vehicles + parts ----------
  const donors = await prisma.donorVehicle.findMany({ where: { isDemo: true }, include: { parts: true } });
  const yardPool = pool("donor-yard");
  let updatedDonors = 0, updatedDonorParts = 0;
  for (const [di, d] of donors.entries()) {
    if (yardPool.length > 0) {
      const urls = pick(yardPool, di, 2);
      await prisma.donorVehicle.update({ where: { id: d.id }, data: { images: JSON.stringify(urls) } });
      updatedDonors++;
    }
    for (const [pi, part] of d.parts.entries()) {
      const current = JSON.parse(part.images || "[]");
      if (!FORCE && current[0]?.startsWith("/demo/parts/")) continue;
      // yard parts: reuse the donor's type-specific look via generic part shots
      const type = guessPartType(part.name);
      const poolArr = pool(type);
      if (poolArr.length === 0) continue;
      const urls = pick(poolArr, pi, 2);
      await prisma.donorVehiclePart.update({ where: { id: part.id }, data: { images: JSON.stringify(urls) } });
      updatedDonorParts++;
    }
  }

  // ---------- Ad campaigns ----------
  const adPool = pool("ad-tyres");
  const campaigns = await prisma.adCampaign.findMany({ where: { imageUrl: { startsWith: "/demo/" } } });
  let updatedAds = 0;
  for (const [i, c] of campaigns.entries()) {
    if (adPool.length === 0) break;
    await prisma.adCampaign.update({ where: { id: c.id }, data: { imageUrl: adPool[i % adPool.length] } });
    updatedAds++;
  }

  console.log(`products: ${updatedProducts} updated, ${skippedProducts} skipped, ${noPool} without pool`);
  console.log(`donors: ${updatedDonors}, donor parts: ${updatedDonorParts}, ad campaigns: ${updatedAds}`);
  await prisma.$disconnect();
}

function guessPartType(name) {
  const n = name.toLowerCase();
  if (n.includes("engine")) return "engine";
  if (n.includes("gearbox") || n.includes("transmission")) return "gearbox";
  if (n.includes("brake pad")) return "brake-pads";
  if (n.includes("brake")) return "brake-chamber";
  if (n.includes("alternator")) return "alternator";
  if (n.includes("starter")) return "starter";
  if (n.includes("headlight") || n.includes("headlamp") || n.includes("light")) return "headlight";
  if (n.includes("tail")) return "tail-light";
  if (n.includes("water pump")) return "water-pump";
  if (n.includes("turbo")) return "turbo";
  if (n.includes("shock")) return "shocks";
  if (n.includes("mirror")) return "mirror";
  if (n.includes("bearing")) return "bearing";
  if (n.includes("tyre") || n.includes("tire")) return "used-tyres";
  if (n.includes("battery")) return "battery";
  if (n.includes("oil")) return "oil";
  if (n.includes("filter")) return "oil-filter";
  if (n.includes("radiator")) return "water-pump";
  if (n.includes("door") || n.includes("bumper") || n.includes("panel") || n.includes("bonnet")) return "bumper";
  if (n.includes("seat")) return "workshop";
  if (n.includes("rim") || n.includes("wheel")) return "rims";
  return "hero-parts";
}

main().catch((e) => { console.error(e); process.exit(1); });
