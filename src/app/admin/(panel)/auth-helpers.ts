// Shared admin guard helpers for panel server actions.
import { getCurrentUser, isAdminRole, canAccessAdmin } from "@/lib/auth";

export async function requireAdminFor(area: string | null) {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role, user.adminRole)) throw new Error("FORBIDDEN");
  if (area && !canAccessAdmin(user.adminRole, area)) throw new Error("FORBIDDEN_AREA");
  return user;
}

export async function auditAction(actorId: string | undefined, action: string, entityType: string, entityId?: string, meta?: Record<string, unknown>) {
  const { prisma } = await import("@/lib/db");
  await prisma.auditLog.create({
    data: { actorId, action, entityType, entityId, meta: meta ? JSON.stringify(meta) : undefined },
  });
}
