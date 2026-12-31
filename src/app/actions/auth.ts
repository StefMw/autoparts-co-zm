"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  createSession, destroySession, hashPassword, verifyPassword, getSessionPayload,
  requireUser, allUserRoles,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notify";
import { randomSuffix } from "@/lib/utils";
import { normaliseZmPhone } from "@/lib/phone";
import { emitUserRegistered, emitOtpEmail, emitPasswordResetRequested, emitPasswordChanged, emitLoginNotification, emitSuspiciousActivity } from "@/lib/email/events";

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function loginAction(_prev: { error?: string } | null, formData: FormData) {
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "");
  if (!email || !password) return { error: "Email and password are required" };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    // Track failures for suspicious-login detection.
    const recentFailures = await prisma.auditLog.count({ where: { action: "LOGIN_FAILED", entityType: "User", entityId: email, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    await prisma.auditLog.create({ data: { action: "LOGIN_FAILED", entityType: "User", entityId: email } });
    if (recentFailures >= 4) {
      const holder = await prisma.user.findUnique({ where: { email } });
      if (holder) {
        await emitSuspiciousActivity("multiple_failed_logins", `${recentFailures + 1} failed password attempts in the last hour`, `${holder.name} (${holder.email})`);
      }
    }
    return { error: "Invalid email or password" };
  }
  if (user.accountStatus === "BANNED") return { error: "This account has been banned. Contact support@autoparts.co.zm." };
  if (user.accountStatus === "SUSPENDED") return { error: "This account is suspended. Contact support for reinstatement." };

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  // New-device notification: fire only for a changed fingerprint to avoid noise.
  const hdrs = await headers();
  const fingerprint = `${hdrs.get("user-agent") || "unknown"}`;
  const lastFp = await prisma.auditLog.findFirst({ where: { action: "LOGIN_OK", entityType: "User", entityId: user.id }, orderBy: { createdAt: "desc" } });
  const suspicious = (await prisma.auditLog.count({ where: { action: "LOGIN_FAILED", entityType: "User", entityId: email, createdAt: { gte: new Date(Date.now() - 1_800_000) } } })) >= 3;
  await prisma.auditLog.create({ data: { action: "LOGIN_OK", entityType: "User", entityId: user.id, meta: JSON.stringify({ fp: fingerprint.slice(0, 200) }) } });
  if (lastFp && (JSON.parse(lastFp.meta || "{}") as { fp?: string }).fp !== fingerprint.slice(0, 200)) {
    await emitLoginNotification(user.id, suspicious, fingerprint.slice(0, 80) || "New device");
  } else if (suspicious) {
    await emitLoginNotification(user.id, true, fingerprint.slice(0, 80) || "Recent device");
  }
  await createSession({
    uid: user.id,
    role: user.role,
    admin: user.adminRole,
    v: user.tokenVersion ?? 0,
  });
  redirect(next && next.startsWith("/") ? next : "/dashboard");
}

export async function registerAction(_prev: { error?: string; field?: string } | null, formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const phoneRaw = String(formData.get("phone") || "").trim();
  // Zambia country code is +260 (not +26). Normalise 0-prefixed locals,
  // 260-prefixed and bare 9-digit numbers into full MSISDNs.
  const phone = phoneRaw ? normaliseZmPhone(phoneRaw) : null;
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "BUYER") as "BUYER" | "SELLER" | "MECHANIC" | "GARAGE" | "BREAKING_YARD" | "FLEET";
  const townId = String(formData.get("townId") || "");
  const businessName = String(formData.get("businessName") || "").trim();
  const referral = String(formData.get("ref") || "").trim();

  if (!name || !email || !password) return { error: "Name, email and password are required", field: "name" };
  if (password.length < 8) return { error: "Password must be at least 8 characters", field: "password" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address", field: "email" };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "An account with this email already exists", field: "email" };
  if (phone) {
    const phoneTaken = await prisma.user.findUnique({ where: { phone } });
    if (phoneTaken) return { error: "This phone number is already registered", field: "phone" };
  }

  const validRoles = ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"];
  const finalRole = validRoles.includes(role) ? role : "BUYER";
  if (finalRole !== "BUYER" && !businessName) {
    return { error: "Business / profile name is required for business accounts", field: "businessName" };
  }

  const needsProfile = ["SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"].includes(finalRole);
  const displayName = needsProfile ? businessName : name;

  const verificationCode = String(Math.floor(100000 + Math.random() * 900000));
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;

  // referral tracking
  let referredById: string | null = null;
  if (referral) {
    const referrer = await prisma.user.findUnique({ where: { referralCode: referral.toUpperCase() } });
    if (referrer) referredById = referrer.id;
  }

  const user = await prisma.user.create({
    data: {
      email,
      phone,
      passwordHash: await hashPassword(password),
      name: displayName,
      role: finalRole,
      emailVerified: false,
      verificationCode,
      verificationExpiresAt: new Date(Date.now() + 24 * 3600_000),
      townId: town?.id,
      provinceId: town?.provinceId,
      referralCode: randomSuffix(8).toUpperCase(),
      isDemo: false,
    },
  });

  // create the relevant profile skeleton
  const slugBase = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  const slug = `${slugBase}-${randomSuffix(4)}`;
  if (finalRole === "SELLER") {
    await prisma.sellerProfile.create({
      data: { userId: user.id, businessName: displayName, slug, kind: "SHOP", phone, townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId },
    });
  } else if (finalRole === "BREAKING_YARD") {
    await prisma.breakingYardProfile.create({
      data: { userId: user.id, name: displayName, slug, phone, townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId },
    });
  } else if (finalRole === "MECHANIC") {
    await prisma.mechanicProfile.create({
      data: { userId: user.id, displayName, slug, townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId, mobileService: false },
    });
    for (let wd = 0; wd < 6; wd++) {
      const mech = await prisma.mechanicProfile.findUnique({ where: { userId: user.id } });
      if (mech) await prisma.mechanicAvailability.create({ data: { mechanicId: mech.id, weekday: wd, startMins: 8 * 60, endMins: 17 * 60 } });
    }
  } else if (finalRole === "GARAGE") {
    await prisma.garageProfile.create({
      data: { userId: user.id, name: displayName, slug, phone, townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId },
    });
  } else if (finalRole === "FLEET") {
    await prisma.fleetProfile.create({
      data: { userId: user.id, companyName: displayName, slug, contactPhone: phone, townId: town?.id },
    });
  }

  if (referredById) {
    await prisma.referral.create({
      data: { referrerId: referredById, invitedUserId: user.id, invitedEmail: email },
    });
  }

  await notify(user.id, {
    type: "SYSTEM",
    title: "Welcome to Autoparts.co.zm",
    body: finalRole === "BUYER"
      ? "Search parts, save favourites and request quotations for hard-to-find parts."
      : "Complete your business profile and verify your account to build buyer trust.",
    link: finalRole === "BUYER" ? "/spare-parts" : "/dashboard/settings",
  });
  await emitUserRegistered(user.id);

  await createSession({ uid: user.id, role: user.role, admin: user.adminRole, v: user.tokenVersion ?? 0 });
  redirect(`/verify${process.env.DEV_SHOW_OTP === "true" ? `?dev_code=${verificationCode}` : ""}`);
}

/** Zambia phone normalisation lives in @/lib/phone (shared with API routes). */

export async function verifyOtpAction(_prev: { error?: string; ok?: boolean } | null, formData: FormData) {
  const code = String(formData.get("code") || "").trim();
  const session = await getSessionPayload();
  if (!session) return { error: "Please log in again" };
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user) return { error: "Account not found" };
  if (user.emailVerified) return { ok: true };
  if (!user.verificationCode || user.verificationExpiresAt! < new Date()) return { error: "Code expired. Request a new one." };
  if (user.verificationCode !== code) return { error: "Incorrect code" };
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, phoneVerified: !!user.phone, verificationCode: null, verificationExpiresAt: null },
  });
  redirect("/dashboard");
}

/**
 * Re-send the verification code email.
 * Returns state for the "Resend code" form so the user sees clear
 * feedback, and is throttled to one email per minute per account
 * (based on the OTP messages already queued) to protect the mail
 * server from hammering.
 */
export async function resendOtpAction(
  _prev: { sent?: boolean; error?: string } | null,
): Promise<{ sent?: boolean; error?: string }> {
  const session = await getSessionPayload();
  if (!session) return { error: "Please log in again" };
  const recent = await prisma.emailMessage.count({
    where: {
      toUserId: session.uid,
      // Registration sends "account.verify_email"; resend sends "account.otp".
      // Count either so the one-per-minute throttle always applies.
      templateKey: { in: ["account.otp", "account.verify_email"] },
      createdAt: { gt: new Date(Date.now() - 60_000) },
    },
  });
  if (recent > 0) {
    return { error: "A code was just sent. Wait one minute, then try again if it has not arrived." };
  }
  const user = await prisma.user.findUnique({ where: { id: session.uid }, select: { emailVerified: true } });
  if (!user) return { error: "Account not found" };
  if (user.emailVerified) return { sent: true };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await prisma.user.update({
    where: { id: session.uid },
    data: { verificationCode: code, verificationExpiresAt: new Date(Date.now() + 24 * 3600_000) },
  });
  await emitOtpEmail(session.uid);
  return { sent: true };
}

export async function forgotPasswordAction(_prev: { error?: string; sent?: boolean } | null, formData: FormData) {
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });
  // do not reveal existence
  if (user) {
    const token = randomSuffix(24);
    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: token, resetExpiresAt: new Date(Date.now() + 3600_000) },
    });
    await emitPasswordResetRequested(user.id);
    return { sent: true };
  }
  return { sent: true };
}

export async function resetPasswordAction(_prev: { error?: string; ok?: boolean } | null, formData: FormData) {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  if (password.length < 8) return { error: "Password must be at least 8 characters" };
  const user = await prisma.user.findFirst({
    where: { resetToken: token, resetExpiresAt: { gt: new Date() } },
  });
  if (!user) return { error: "Invalid or expired reset link" };
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      resetToken: null,
      resetExpiresAt: null,
      // Invalidate every existing session for this account.
      tokenVersion: { increment: 1 },
    },
  });
  await emitPasswordChanged(user.id);
  return { ok: true };
}

/** Switch the active business role for this session (spec Part 4.1). */
export async function switchActiveRoleAction(role: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const held = allUserRoles(user);
  if (!held.includes(role as never)) return { ok: false, error: "Role not held by this account" };
  await createSession({ uid: user.id, role: role as never, admin: user.adminRole, v: user.tokenVersion ?? 0 });
  return { ok: true };
}
