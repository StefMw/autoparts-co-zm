import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { MessageComposer } from "./composer";
import { BlockButton } from "./block-button";
import { markConversationReadAction } from "@/app/actions/conversations";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/messages");

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!conversation) notFound();
  const isBuyerSide = conversation.buyerId === user.id;
  const isSellerSide = conversation.sellerUserId === user.id;
  if (!isBuyerSide && !isSellerSide && user.role !== "ADMIN") notFound();

  await markConversationReadAction(id);
  const other = isBuyerSide ? conversation.seller.name : conversation.buyer.name;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">{other}</h1>
          <p className="text-xs text-ink-400">{conversation.title || "Direct conversation"}</p>
        </div>
        <div className="text-right">
          {!conversation.blockedBy && <BlockButton conversationId={id} />}
          <a href="/dashboard/messages" className="btn-ghost btn-sm block">← Back</a>
        </div>
      </div>

      <Card className="flex max-h-[55vh] flex-col overflow-y-auto p-4">
        <div className="space-y-3">
          {conversation.messages.map((m) => {
            const mine = m.senderId === user.id;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-800"}`}>
                  {m.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.imageUrl} alt="" className="mb-1 max-h-40 rounded-lg" />
                  )}
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-ink-400"}`}>{m.createdAt.toLocaleString("en-ZM")}</p>
                </div>
              </div>
            );
          })}
          {conversation.messages.length === 0 && <p className="py-6 text-center text-sm text-ink-400">No messages yet - say hello.</p>}
        </div>
      </Card>

      {!conversation.blockedBy && <MessageComposer conversationId={id} />}
      {conversation.blockedBy && <p className="text-sm text-red-600">This conversation has been blocked{conversation.blockedBy === user.id ? " by you" : ""}.</p>}
    </div>
  );
}
