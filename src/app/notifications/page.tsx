import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, ButtonLink } from "@/components/ui";
import { markAllNotificationsReadAction } from "@/app/actions/billing";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = notifications.filter((n) => !n.readAt).length;

  async function markAll() {
    "use server";
    await markAllNotificationsReadAction();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-ink-900">Notifications</h1>
        {unread > 0 && (
          <form action={markAll}>
            <button className="btn-outline btn-sm">Mark all read ({unread})</button>
          </form>
        )}
      </div>

      {notifications.length === 0 && (
        <EmptyState title="No notifications" description="Enquiries, quotations, bookings and payment updates appear here." action={<ButtonLink href="/spare-parts">Browse parts</ButtonLink>} />
      )}

      <div className="space-y-2">
        {notifications.map((n) => (
          <Card key={n.id} className={`p-4 ${!n.readAt ? "border-l-4 border-l-brand-600" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900">{n.title}</p>
                {n.body && <p className="mt-0.5 text-sm text-ink-500">{n.body}</p>}
              </div>
              <span className="shrink-0 text-xs text-ink-400">{n.createdAt.toLocaleDateString("en-ZM")}</span>
            </div>
            {n.link && <a href={n.link} className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">View →</a>}
          </Card>
        ))}
      </div>
    </div>
  );
}
