// Favourites helpers
import "server-only";
import { prisma } from "./db";
import { getCurrentUser } from "./auth";

export async function toggleFavourite(productId: string): Promise<{ ok: boolean; fav: boolean }> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  const existing = await prisma.favourite.findUnique({
    where: { userId_targetType_targetId: { userId: user.id, targetType: "PRODUCT", targetId: productId } },
  });
  if (existing) {
    await prisma.favourite.delete({ where: { id: existing.id } });
    await prisma.product.update({ where: { id: productId }, data: { favouriteCount: { decrement: 1 } } });
    return { ok: true, fav: false };
  }
  await prisma.favourite.create({
    data: { userId: user.id, targetType: "PRODUCT", targetId: productId },
  });
  await prisma.product.update({ where: { id: productId }, data: { favouriteCount: { increment: 1 } } });
  return { ok: true, fav: true };
}

export async function favouriteProductIds(userId?: string): Promise<string[]> {
  if (!userId) return [];
  const favs = await prisma.favourite.findMany({
    where: { userId, targetType: "PRODUCT" },
    select: { targetId: true },
  });
  return favs.map((f) => f.targetId);
}
