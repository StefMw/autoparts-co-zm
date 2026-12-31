"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notify";

export async function submitOfferAction(
  productId: string,
  amount: number,
  message?: string
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to make an offer" };
  if (!amount || amount <= 0 || amount > 10_000_000) return { ok: false, error: "Enter a valid amount" };

  const product = await prisma.product.findFirst({
    where: { id: productId, status: "ACTIVE" },
    include: { seller: { include: { user: true } }, yard: { include: { user: true } } },
  });
  if (!product) return { ok: false, error: "Listing not available" };
  const owner = product.seller?.user || product.yard?.user;
  if (!owner || owner.id === user.id) return { ok: false, error: "You cannot offer on your own listing" };

  await prisma.offer.create({
    data: { productId, buyerId: user.id, amount, message: message?.slice(0, 500) },
  });
  await prisma.product.update({ where: { id: productId }, data: { offerCount: { increment: 1 } } });
  await notify(owner.id, {
    type: "ENQUIRY",
    title: `New offer: K${amount.toLocaleString()} on ${product.title.slice(0, 40)}`,
    body: message?.slice(0, 120) || `${user.name} offered ${amount} Kwacha.`,
    link: "/dashboard/listings",
  });
  return { ok: true };
}

export async function respondOfferAction(
  offerId: string,
  action: "ACCEPTED" | "REJECTED" | "COUNTERED",
  counterAmount?: number
): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { product: { include: { seller: { include: { user: true } }, yard: { include: { user: true } } } } },
  });
  if (!offer) return { ok: false };
  const owner = offer.product.seller?.user || offer.product.yard?.user;
  if (!owner || owner.id !== user.id) return { ok: false };

  await prisma.offer.update({
    where: { id: offerId },
    data: { status: action, counterAmount: action === "COUNTERED" ? counterAmount : null },
  });
  await notify(offer.buyerId, {
    type: "ENQUIRY",
    title:
      action === "ACCEPTED"
        ? `Your offer of K${offer.amount.toLocaleString()} was accepted`
        : action === "COUNTERED"
          ? `Counter offer received: K${counterAmount?.toLocaleString()}`
          : `Your offer was declined`,
    body: offer.product.title.slice(0, 100),
    link: `/listing/${offer.product.slug}`,
  });
  return { ok: true };
}
