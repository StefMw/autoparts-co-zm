import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const mk = await prisma.vehicleMake.count();
  const md = await prisma.vehicleModel.count();
  const en = await prisma.vehicleEngine.count();
  const pv = await prisma.province.count();
  const d = await prisma.district.count({ where: { active: true } });
  const t = await prisma.town.count({ where: { active: true } });
  const ar = await prisma.area.count();
  console.log({ makes: mk, models: md, engines: en, provinces: pv, districts: d, towns: t, areas: ar });

  const noTown = await prisma.district.findMany({
    where: { active: true, towns: { none: {} } },
    select: { name: true },
  });
  console.log("districts without a town:", noTown.length, noTown.map((x) => x.name).join(","));

  const newMakes = await prisma.vehicleMake.findMany({
    where: { name: { in: ["Daihatsu", "Daewoo", "Proton", "Perodua", "MG", "Chrysler", "Lifan"] } },
    select: { name: true, _count: { select: { models: true } } },
  });
  console.log("new makes:", newMakes.map((m) => `${m.name}(${m._count.models})`).join(" "));

  const spotChecks = [
    ["Toyota", ["Mark II", "Estima", "Avanza", "Prius", "Aqua"]],
    ["Nissan", ["Pathfinder", "Cube", "Cedric", "GT-R"]],
    ["Mercedes-Benz", ["W123", "W124", "X-Class", "GLS"]],
    ["Volkswagen", ["Polo Vivo", "Beetle", "Santana"]],
    ["Hyundai", ["Grand i10", "Sonata", "County"]],
    ["Kia", ["Carnival", "Besta", "Pride"]],
  ] as const;
  for (const [makeName, modelNames] of spotChecks) {
    const mk2 = await prisma.vehicleMake.findUnique({ where: { name: makeName }, select: { id: true } });
    if (!mk2) { console.log("MISSING MAKE", makeName); continue; }
    const found = await prisma.vehicleModel.count({ where: { makeId: mk2.id, name: { in: [...modelNames] } } });
    console.log(`${makeName}: ${found}/${modelNames.length} spot-check models in DB`);
  }

  const newTowns = await prisma.town.count({
    where: { name: { in: ["Kansanshi", "Chibuluma", "Kanyembo", "Jimbe", "Nsumbu", "Lealui", "Sichili", "Mulungushi", "Mungule", "Chipembi", "Shimabala", "Ipusukilo"] } },
  });
  console.log("new towns in DB:", newTowns, "/12");

  const popular = await prisma.vehicleModel.count({ where: { popular: true } });
  console.log("popular models flagged:", popular);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
