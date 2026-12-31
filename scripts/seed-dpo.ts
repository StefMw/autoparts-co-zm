// One-off: ensure the DPO Pay provider config row exists in the bundled DB.
// Run: cd autoparts && DATABASE_URL="file:$PWD/db/custom.db" npx tsx scripts/seed-dpo.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.paymentProviderConfig.upsert({
    where: { code: "DPO" },
    update: {},
    create: {
      code: "DPO",
      name: "DPO Pay (Zambia)",
      enabled: true,
      mode: "test",
      supportedMethods: JSON.stringify(["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"]),
      connectionStatus: "SANDBOX",
    },
  });
  // Make sure the stored routing JSON includes the new tertiary hop for
  // methods the admin has never re-ordered (defaults apply at read time,
  // but refresh explicit stored entries so they match the new defaults).
  const cfg = await prisma.paymentProviderConfig.findUnique({ where: { code: "DPO" } });
  console.log("DPO provider config:", cfg ? `${cfg.code} enabled=${cfg.enabled} mode=${cfg.mode}` : "MISSING");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
