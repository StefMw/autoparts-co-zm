import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// Notifications API for the header bell (src/components/site/notifications-bell.tsx).
//   GET            -> { items: Notification[], unread: number } (latest first)
//   GET ?count=1   -> { unread: number } only (cheap polling payload)
//   PATCH          -> mark every notification of the current user as read
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });

  const countOnly = new URL(req.url).searchParams.get("count") === "1";

  if (countOnly) {
    const unread = await prisma.notification.count({
      where: { userId: user.id, readAt: null },
    });
    return NextResponse.json({ unread });
  }

  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return NextResponse.json({ items, unread });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });

  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
