// Creates the initial super-administrator (same code path as /admin/setup).
// Usage: node scripts/create-superadmin.mjs <name> <email> <password>
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { loadDotEnv, prismaOptions } from "./lib/db-url.mjs";
loadDotEnv();
const prisma = new PrismaClient(prismaOptions());
const [name, email, password] = process.argv.slice(2);

if (!name || !email || !password || password.length < 10) {
  console.error("Usage: node scripts/create-superadmin.mjs <name> <email> <password(>=10 chars)>");
  process.exit(1);
}

const existing = await prisma.user.findFirst({ where: { role: "ADMIN", adminRole: "SUPER_ADMIN" } });
if (existing) {
  console.log("A super-admin already exists:", existing.email);
  process.exit(0);
}

const user = await prisma.user.create({
  data: {
    email: email.toLowerCase(),
    name,
    passwordHash: await bcrypt.hash(password, 10),
    role: "ADMIN",
    adminRole: "SUPER_ADMIN",
    emailVerified: true,
    accountStatus: "ACTIVE",
  },
});
console.log("Super-admin created:", user.email, "(id", user.id + ")");
await prisma.$disconnect();
