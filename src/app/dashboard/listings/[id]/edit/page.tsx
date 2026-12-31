import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ListingForm, type ListingFormValues } from "../../listing-form";

export const metadata = { title: "Edit listing" };

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "ADMIN"].includes(user.role)) redirect("/dashboard/listings");

  const product = await prisma.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!product) notFound();
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return <p className="text-sm text-ink-500">You can only edit your own listings.</p>;
  }

  const [categories, makes, towns] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], select: { id: true, name: true, parentId: true } }),
    prisma.vehicleMake.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, models: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, engines: { select: { id: true, size: true, fuel: true, code: true } } } } },
    }),
    prisma.town.findMany({ where: { isMajor: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const cat = categories.find((c) => c.id === product.categoryId);
  const initial: ListingFormValues = {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    priceType: product.priceType,
    condition: product.condition,
    partOrigin: product.partOrigin,
    brand: product.brand,
    partNumber: product.partNumber,
    oemNumber: product.oemNumber,
    altPartNumbers: product.altPartNumbers,
    stockQty: product.stockQty,
    deliveryAvailable: product.deliveryAvailable,
    collectionAvailable: product.collectionAvailable,
    deliveryNote: product.deliveryNote,
    categoryId: product.categoryId,
    parentCategoryId: cat?.parentId || product.categoryId,
    makeId: product.makeId,
    modelId: product.modelId,
    engineId: product.engineId,
    yearFrom: product.yearFrom,
    yearTo: product.yearTo,
    townId: product.townId,
    areaText: product.areaText,
    images: product.images,
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-ink-900">Edit listing</h1>
      <ListingForm
        categories={categories}
        makes={makes.map((m) => ({
          id: m.id, name: m.name,
          models: m.models.map((md) => ({
            id: md.id, name: md.name,
            engines: md.engines.map((e) => ({ id: e.id, name: [e.size, e.fuel?.toLowerCase(), e.code].filter(Boolean).join(" ") })),
          })),
        }))}
        towns={towns}
        initial={initial}
        isYard={user.role === "BREAKING_YARD"}
      />
    </div>
  );
}
