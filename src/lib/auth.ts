// Authentication: JWT session cookie + bcrypt passwords + role helpers.
import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import type { UserRole, AdminRole } from "@prisma/client";

const COOKIE = "ap_session";
// Fail fast in production when AUTH_SECRET is missing — a hardcoded fallback
// secret would let anyone forge sessions (spec Part 21).
function sessionSecret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production" && process.env.AP_ALLOW_DEV_SECRET !== "1") {
      throw new Error("AUTH_SECRET is not set — refusing to start with an insecure fallback");
    }
    return new TextEncoder().encode("dev-secret-change-me-autoparts");
  }
  return new TextEncoder().encode(s);
}
const secret = sessionSecret();

export interface SessionPayload {
  uid: string;
  role: UserRole;
  admin: AdminRole | null;
  v: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  try {
    const store = await cookies();
    const token = store.get(COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    if (!payload.uid || !payload.role) return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/** Full user for the current session (checks suspension + session version). */
export async function getCurrentUser() {
  const session = await getSessionPayload();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    include: {
      sellerProfile: true,
      yardProfile: true,
      mechanicProfile: true,
      garageProfile: true,
      fleetProfile: true,
      town: true,
      province: true,
    },
  });
  if (!user) return null;
  if (user.accountStatus === "BANNED" || user.accountStatus === "SUSPENDED") return null;
  // Session-version revocation: password change/reset bumps tokenVersion,
  // invalidating every previously issued session (spec Part 21).
  if ((user.tokenVersion ?? 0) !== (session.v ?? 0)) return null;
  return user;
}

/** All business roles held by an account: the active role plus extraRoles (spec Part 4.1). */
export function allUserRoles(user: { role: UserRole; extraRoles?: string | null }): UserRole[] {
  const roles: UserRole[] = [user.role];
  if (user.extraRoles) {
    try {
      const parsed = JSON.parse(user.extraRoles) as string[];
      for (const r of parsed) {
        if (ADMIN_ROLES_BEFORE_CHECK.includes(r as UserRole) && !roles.includes(r as UserRole)) {
          roles.push(r as UserRole);
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }
  return roles;
}

// Local constant used only by allUserRoles to validate extra role values.
const ADMIN_ROLES_BEFORE_CHECK: UserRole[] = [
  "BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET",
];

export const ADMIN_ROLES: AdminRole[] = [
  "SUPER_ADMIN", "ADMIN", "MODERATOR", "FINANCE", "SUPPORT",
  "VERIFICATION_OFFICER", "ADVERTISING_MANAGER", "CONTENT_MANAGER",
];

export function isAdminRole(role: UserRole, adminRole?: AdminRole | null): boolean {
  return role === "ADMIN" && !!adminRole && ADMIN_ROLES.includes(adminRole);
}

/** Which admin areas a role may access. */
export function adminAccess(adminRole: AdminRole | null): string[] {
  if (adminRole === "SUPER_ADMIN" || adminRole === "ADMIN") {
    return ["*"];
  }
  switch (adminRole) {
    case "MODERATOR": return ["listings", "requests", "reviews", "reports"];
    case "FINANCE": return ["payments", "monetization"];
    case "SUPPORT": return ["users", "bookings"];
    case "VERIFICATION_OFFICER": return ["verification"];
    case "ADVERTISING_MANAGER": return ["ads"];
    case "CONTENT_MANAGER": return ["cms", "categories", "geography", "vehicles"];
    default: return [];
  }
}

export function canAccessAdmin(adminRole: AdminRole | null, area: string): boolean {
  const areas = adminAccess(adminRole);
  return areas.includes("*") || areas.includes(area);
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role, user.adminRole)) throw new Error("FORBIDDEN");
  return user;
}

export async function requireRole(roles: UserRole[]) {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role)) throw new Error("FORBIDDEN");
  return user;
}

/** Like requireRole but also accepts any *extra* role held by the account. */
export async function requireAnyRole(roles: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  const held = allUserRoles(user);
  if (!roles.some((r) => held.includes(r))) throw new Error("FORBIDDEN");
  return user;
}
