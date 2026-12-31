import { PrismaClient } from "@prisma/client";
import { loadDotEnv, prismaOptions } from "./lib/db-url.mjs";
loadDotEnv();
const p = new PrismaClient(prismaOptions());
const y = await p.breakingYardProfile.findFirst({ select: { slug: true } });
console.log(y?.slug || "NONE");
await p.$disconnect();
