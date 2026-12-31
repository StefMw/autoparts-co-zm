import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ListingForm, type ListingFormValues } from "../listing-form";

export const metadata = { title: "Post an ad" };

export default async function NewListingPage() {
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "ADMIN"].includes(user.role)) {
    return <p className="text-sm text-ink-500">Seller or breaking-yard account required to post listings.</p>;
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

  const initial: ListingFormValues = {};

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-ink-900">Post an ad</h1>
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
