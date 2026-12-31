import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EmptyState, ButtonLink } from "@/components/ui";
import { ListingCard } from "@/components/site/listing-card";

export const metadata = { title: "Favourites" };

export default async function FavouritesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const favs = await prisma.favourite.findMany({
    where: { userId: user.id, targetType: "PRODUCT" },
    orderBy: { createdAt: "desc" },
  });
  const products = await prisma.product.findMany({
    where: { id: { in: favs.map((f) => f.targetId) } },
    include: {
      images: { take: 1, orderBy: { sortOrder: "asc" } },
      seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true } },
      yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } },
      category: { select: { name: true } },
      town: { select: { name: true } },
      make: { select: { name: true } },
      model: { select: { name: true } },
    },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Favourites</h1>
      {products.length === 0 ? (
        <EmptyState
          title="No favourites yet"
          description="Tap the heart on any listing to save it here and compare later."
          action={<ButtonLink href="/spare-parts">Browse spare parts</ButtonLink>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ListingCard key={p.id} product={p} favouriteIds={favs.map((f) => f.targetId)} />
          ))}
        </div>
      )}
    </div>
  );
}
