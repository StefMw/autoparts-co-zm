import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EmptyState, Badge, Tabs, Pagination } from "@/components/ui";

export const metadata = { title: "Messages" };

const PER_PAGE = 15;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const { filter = "all", page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const user = await getCurrentUser();
  if (!user) return null;

  const mine = { OR: [{ buyerId: user.id }, { sellerUserId: user.id }] };
  const unreadMine = { OR: [{ buyerId: user.id, buyerUnread: { gt: 0 } }, { sellerUserId: user.id, sellerUnread: { gt: 0 } }] };
  const where = filter === "unread" ? unreadMine : mine;

  const [conversations, total, unreadCount] = await Promise.all([
    prisma.conversation.findMany({
      where,
      orderBy: { lastMessageAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        buyer: { select: { name: true } },
        seller: { select: { name: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.conversation.count({ where }),
    prisma.conversation.count({ where: unreadMine }),
  ]);

  const tabs = [
    { key: "all", label: "All", href: "/dashboard/messages" },
    { key: "unread", label: "Unread", href: "/dashboard/messages?filter=unread", count: unreadCount },
  ];

  const roleIsBuyerSide = (c: { buyerId: string }) => c.buyerId === user.id;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Messages</h1>
      <p className="text-sm text-ink-500">Keep communication on-platform - conversations are your record if a dispute needs review.</p>

      <Tabs tabs={tabs} current={filter} />

      {conversations.length === 0 && (
        <EmptyState title={filter === "unread" ? "Nothing unread" : "No conversations yet"} description={filter === "unread" ? "You are all caught up. Switch to the All tab to see every conversation." : "Message a seller from any listing, or respond to buyers from your enquiries."} />
      )}

      <div className="space-y-2">
        {conversations.map((c) => {
          const isBuyerSide = roleIsBuyerSide(c);
          const unread = isBuyerSide ? c.buyerUnread : c.sellerUnread;
          const other = isBuyerSide ? c.seller.name : c.buyer.name;
          return (
            <Link key={c.id} href={`/dashboard/messages/${c.id}`} className="card-hover block p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold text-ink-900">{other}</p>
                    {c.blockedBy && <Badge tone="red">Blocked</Badge>}
                  </div>
                  <p className="truncate text-sm text-ink-500">{c.messages[0]?.body || "No messages yet"}</p>
                </div>
                <div className="shrink-0 text-right">
                  {unread > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">{unread}</span>}
                  <p className="mt-1 text-xs text-ink-400">{c.lastMessageAt.toDateString()}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {total > PER_PAGE && (
        <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/dashboard/messages" query={{ filter: filter === "unread" ? filter : undefined }} />
      )}
    </div>
  );
}
