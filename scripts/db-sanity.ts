// Quick DB sanity check.
// Run: DATABASE_URL="file:$PWD/db/custom.db" npx tsx scripts/db-sanity.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const prov = await prisma.paymentProviderConfig.findMany({ select: { code: true, enabled: true, mode: true }, orderBy: { code: "asc" } });
  console.log("providers:", prov.map((x) => `${x.code}:${x.enabled ? "on" : "off"}/${x.mode}`).join(", "));
  console.log("users:", await prisma.user.count());
  console.log("products:", await prisma.product.count());
  console.log("payments:", await prisma.payment.count());
  console.log("DPO webhookLogs:", await prisma.webhookLog.count({ where: { provider: "DPO" } }));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
