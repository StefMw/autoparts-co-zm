import { PrismaClient } from "@prisma/client";
import { loadDotEnv, prismaOptions } from "./lib/db-url.mjs";
loadDotEnv();
const p = new PrismaClient(prismaOptions());
const byStatus = await p.product.groupBy({ by: ["status"], _count: true });
console.log("product statuses:", JSON.stringify(byStatus));
const listings = p.listing ? await p.listing.count() : "n/a (model not in schema)";
console.log("listing rows:", listings);
await p.$disconnect();
