import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Provider webhook for email delivery events (bounces, complaints, delivery).
// Resend-compatible payload: { type: "email.bounced"|"email.complaint"|"email.delivered", data: { email_id | to } }
// Configure the endpoint URL + secret in the email provider dashboard; when
// EMAIL_WEBHOOK_SECRET is set, requests must send it as a bearer token.
export async function POST(req: NextRequest) {
  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: { type?: string; data?: Record<string, unknown> };
  try {
    payload = (await req.json()) as { type?: string; data?: Record<string, unknown> };
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const type = payload.type || "";
  const data = payload.data || {};
  const emailId = (data.email_id || data.id || null) as string | null;
  const to = (data.to || data.email || null) as string | null;

  const event = type.includes("bounced") ? "BOUNCED" : type.includes("complaint") ? "COMPLAINED" : type.includes("delivered") ? "DELIVERED" : null;
  if (!event) return NextResponse.json({ ok: true, ignored: type || "unknown" });

  const message = emailId
    ? await prisma.emailMessage.findFirst({ where: { OR: [{ providerMessageId: emailId }, { dedupeKey: emailId }] } })
    : to
      ? await prisma.emailMessage.findFirst({ where: { toEmail: to }, orderBy: { createdAt: "desc" } })
      : null;

  if (message) {
    await prisma.emailEvent.create({
      data: {
        messageId: message.id,
        type: event,
        meta: JSON.stringify({ detail: type, payload: data }),
      },
    });
    if (event === "BOUNCED" || event === "COMPLAINED") {
      await prisma.emailMessage.update({
        where: { id: message.id },
        data: { status: "BOUNCED", lastError: type },
      });
      // Hard bounce: suppress future sends to this address.
      // Hard bounce: suppress future sends to this address via preferences.
      if (event === "BOUNCED" && /permanent|hard/i.test(type)) {
        await prisma.emailMessage.update({
          where: { id: message.id },
          data: { status: "SUPPRESSED", lastError: `Hard bounce: ${type}` },
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
