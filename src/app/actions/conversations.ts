"use server";

import { prisma } from "@/lib/db";
import { emitNewMessage } from "@/lib/email/events";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notify";

export async function startConversationAction(input: {
  context: "PRODUCT" | "REQUEST" | "BOOKING" | "GENERAL";
  productId?: string;
  requestId?: string;
  bookingId?: string;
  sellerUserId: string;
  title?: string;
  message: string;
}): Promise<{ ok: boolean; conversationId?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to contact sellers" };
  if (user.id === input.sellerUserId) return { ok: false, error: "You cannot message your own listing" };

  // Find or create the conversation
  let conv = await prisma.conversation.findFirst({
    where: {
      buyerId: user.id,
      sellerUserId: input.sellerUserId,
      productId: input.productId || null,
      context: input.context,
    },
  });
  if (!conv) {
    conv = await prisma.conversation.create({
      data: {
        context: input.context,
        productId: input.productId,
        requestId: input.requestId,
        bookingId: input.bookingId,
        buyerId: user.id,
        sellerUserId: input.sellerUserId,
        title: input.title?.slice(0, 120),
      },
    });
  }
  await prisma.message.create({
    data: { conversationId: conv.id, senderId: user.id, body: input.message.slice(0, 2000) },
  });
  await prisma.conversation.update({
    where: { id: conv.id },
    data: { lastMessageAt: new Date(), sellerUnread: { increment: 1 } },
  });
  if (input.productId) {
    await prisma.product.update({
      where: { id: input.productId },
      data: { enquiryCount: { increment: 1 } },
    }).catch(() => {});
  }
  await notify(input.sellerUserId, {
    type: "MESSAGE",
    title: `New message from ${user.name}`,
    body: input.message.slice(0, 120),
    link: `/dashboard/messages/${conv.id}`,
  });
  return { ok: true, conversationId: conv.id };
}

export async function sendMessageAction(conversationId: string, body: string, imageUrl?: string | null): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in" };
  const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) return { ok: false, error: "Conversation not found" };
  if (conv.buyerId !== user.id && conv.sellerUserId !== user.id) return { ok: false, error: "Not your conversation" };
  if (conv.blockedBy) return { ok: false, error: "This conversation is blocked" };

  // Only image URLs produced by our own upload endpoint are accepted.
  const safeImage = imageUrl && /^\/uploads\/[A-Za-z0-9._-]+$/.test(imageUrl) ? imageUrl : null;
  if (!body.trim() && !safeImage) return { ok: false, error: "Message is empty" };

  await prisma.message.create({
    data: { conversationId, senderId: user.id, body: body.slice(0, 2000), imageUrl: safeImage },
  });
  const isBuyer = conv.buyerId === user.id;
  await prisma.conversation.update({
    where: { id: conversationId },
    data: {
      lastMessageAt: new Date(),
      ...(isBuyer ? { sellerUnread: { increment: 1 } } : { buyerUnread: { increment: 1 } }),
    },
  });
  const other = isBuyer ? conv.sellerUserId : conv.buyerId;
  await notify(other, {
    type: "MESSAGE",
    title: `New message from ${user.name}`,
    body: body.slice(0, 120),
    link: `/dashboard/messages/${conversationId}`,
  });
  if (other) await emitNewMessage(conversationId, other, user.name, body).catch(() => {});
  return { ok: true };
}

export async function markConversationReadAction(conversationId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) return;
  // SECURITY: only conversation participants may update read state.
  if (conv.buyerId !== user.id && conv.sellerUserId !== user.id) return;
  const isBuyer = conv.buyerId === user.id;
  await prisma.conversation.update({
    where: { id: conversationId },
    data: isBuyer ? { buyerUnread: 0 } : { sellerUnread: 0 },
  });
  await prisma.message.updateMany({
    where: { conversationId, senderId: { not: user.id }, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function blockConversationAction(conversationId: string): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conv || (conv.buyerId !== user.id && conv.sellerUserId !== user.id)) return { ok: false };
  await prisma.conversation.update({ where: { id: conversationId }, data: { blockedBy: user.id } });
  return { ok: true };
}
