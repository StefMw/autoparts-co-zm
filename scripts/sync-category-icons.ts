// One-off: sync Category.icon from prisma/data/categories.ts to the DB.
// Run: npx tsx scripts/sync-category-icons.ts
import { PrismaClient } from "@prisma/client";
import { CATEGORIES } from "../prisma/data/categories";

const prisma = new PrismaClient();

async function main() {
  let updated = 0;
  for (const cat of CATEGORIES) {
    const res = await prisma.category.updateMany({
      where: { slug: cat.slug, parentId: null },
      data: { icon: cat.icon },
    });
    updated += res.count;
  }
  console.log(`updated ${updated}/${CATEGORIES.length} category icons`);

  // Report duplicates to guarantee icon uniqueness across the set
  const all = await prisma.category.findMany({ where: { parentId: null }, select: { name: true, slug: true, icon: true } });
  const seen = new Map<string, string[]>();
  for (const c of all) {
    if (!c.icon) continue;
    seen.set(c.icon, [...(seen.get(c.icon) || []), c.name]);
  }
  const dupes = [...seen.entries()].filter(([, v]) => v.length > 1);
  console.log(dupes.length ? `DUPLICATE ICONS: ${JSON.stringify(dupes)}` : "no duplicate icons across categories");
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
