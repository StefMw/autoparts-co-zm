import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// CSV report export (spec Part 20.4: authorised users may export reports).
// All figures come from live database records.
function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  for (const r of rows) lines.push(headers.map((h) => csvEscape(r[h])).join(","));
  return lines.join("\n");
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role, user.adminRole)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const limiter = rateLimit(`export:${clientIp(req)}`, 10, 60_000);
  if (!limiter.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const type = req.nextUrl.searchParams.get("type") || "payments";
  const days = Math.min(365, parseInt(req.nextUrl.searchParams.get("days") || "90", 10) || 90);
  const since = new Date(Date.now() - days * 86_400_000);

  let rows: Record<string, unknown>[] = [];
  let filename = "report.csv";

  if (type === "payments") {
    const payments = await prisma.payment.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: { user: { select: { email: true } } },
    });
    rows = payments.map((p) => ({
      ref: p.ref,
      date: p.createdAt.toISOString(),
      customer_email: p.user.email,
      purpose: p.purpose,
      method: p.method,
      status: p.status,
      amount: p.amount,
      currency: p.currency,
      refund_amount: p.refundAmount,
    }));
    filename = `payments-${days}d.csv`;
  } else if (type === "users") {
    const users = await prisma.user.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: { id: true, email: true, name: true, role: true, accountStatus: true, emailVerified: true, createdAt: true, town: { select: { name: true } } },
    });
    rows = users.map((u) => ({
      id: u.id, email: u.email, name: u.name, role: u.role, status: u.accountStatus,
      email_verified: u.emailVerified, town: u.town?.name || "", created: u.createdAt.toISOString(),
    }));
    filename = `users-${days}d.csv`;
  } else if (type === "listings") {
    const products = await prisma.product.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: { slug: true, title: true, status: true, price: true, condition: true, views: true, enquiryCount: true, createdAt: true, category: { select: { name: true } }, town: { select: { name: true } } },
    });
    rows = products.map((p) => ({
      slug: p.slug, title: p.title, status: p.status, price: p.price, condition: p.condition,
      views: p.views, enquiries: p.enquiryCount, category: p.category.name, town: p.town?.name || "", created: p.createdAt.toISOString(),
    }));
    filename = `listings-${days}d.csv`;
  } else if (type === "requests") {
    const requests = await prisma.partsRequest.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: { ref: true, title: true, type: true, status: true, quotedCount: true, createdAt: true, town: { select: { name: true } } },
    });
    rows = requests.map((r) => ({
      ref: r.ref, title: r.title, type: r.type, status: r.status, quotations: r.quotedCount,
      town: r.town?.name || "", created: r.createdAt.toISOString(),
    }));
    filename = `requests-${days}d.csv`;
  } else if (type === "subscriptions") {
    const subs = await prisma.subscription.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: { plan: { select: { name: true, audience: true, priceMonthly: true } }, user: { select: { email: true } } },
    });
    rows = subs.map((s) => ({
      plan: s.plan.name, audience: s.plan.audience, price_monthly: s.plan.priceMonthly,
      status: s.status, user_email: s.user.email, started: s.createdAt.toISOString(), period_end: s.currentPeriodEnd?.toISOString() || "",
    }));
    filename = `subscriptions-${days}d.csv`;
  } else {
    return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
  }

  const body = toCsv(rows) || "no data";
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
