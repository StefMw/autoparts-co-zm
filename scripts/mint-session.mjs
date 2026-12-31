// Mints a session cookie for testing (dev only - same signing as lib/auth).
// Usage: node scripts/mint-session.mjs <email>
import { SignJWT } from "jose";
import { PrismaClient } from "@prisma/client";
import { loadDotEnv, prismaOptions } from "./lib/db-url.mjs";

loadDotEnv();
const prisma = new PrismaClient(prismaOptions());
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "dev-secret-change-me-autoparts");
const email = process.argv[2];

const user = await prisma.user.findUnique({ where: { email } });
if (!user) { console.error("user not found"); process.exit(1); }

const token = await new SignJWT({ uid: user.id, role: user.role, admin: user.adminRole, v: user.tokenVersion ?? 0 })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("30d")
  .sign(secret);
console.log(token);
await prisma.$disconnect();
