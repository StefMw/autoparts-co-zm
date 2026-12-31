import { PrismaClient } from "@prisma/client";
import { loadDotEnv, prismaOptions } from "./lib/db-url.mjs";
loadDotEnv();
const p = new PrismaClient(prismaOptions());

const total = await p.product.count();
const withImg = await p.product.count({ where: { images: { some: {} } } });
const noImg = await p.product.findMany({ where: { images: { none: {} } }, select: { title: true, status: true } });
const byStatus = await p.product.groupBy({ by: ["status"], _count: true });
const urls = await p.productImage.findMany({ distinct: ["url"], select: { url: true } });
const sellers = await p.sellerProfile.findMany({ select: { id: true, businessName: true, userId: true }, take: 20 });
const yards = await p.breakingYardProfile.findMany({ select: { id: true, name: true, userId: true } });
const users = await p.user.findMany({ select: { id: true, role: true, email: true }, take: 40 });
console.log(JSON.stringify({ total, withImg, noImg, byStatus, urls: urls.map((u) => u.url), sellers, yards, users }, null, 1));
await p.$disconnect();
