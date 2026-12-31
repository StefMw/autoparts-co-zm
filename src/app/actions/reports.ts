"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { emitFraudReport } from "@/lib/email/events";

export async function submitReportAction(
  targetType: string,
  targetId: string,
  reason: string,
  details?: string
): Promise<{ ok: boolean; error?: string }> {
  const validTargets = ["LISTING", "USER", "REVIEW", "MESSAGE", "REQUEST", "YARD_PART"];
  if (!validTargets.includes(targetType)) return { ok: false, error: "Invalid report target" };
  const user = await getCurrentUser();

  await prisma.report.create({
    data: {
      reporterId: user?.id,
      targetType: targetType as never,
      targetId,
      reason: reason.slice(0, 200),
      details: details?.slice(0, 2000),
    },
  });
  await emitFraudReport(
    user ? `${user.name} (${user.email})` : "a guest user",
    `${targetType} ${targetId}`,
    `${reason}${details ? `: ${details.slice(0, 140)}` : ""}`
  ).catch(() => {});
  return { ok: true };
}
