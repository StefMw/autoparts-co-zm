import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, StatusBadge, Badge } from "@/components/ui";
import { PartRow } from "./part-row";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Donor vehicle parts" };

export default async function DonorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !["BREAKING_YARD", "ADMIN"].includes(user.role)) notFound();

  const donor = await prisma.donorVehicle.findUnique({
    where: { id },
    include: {
      make: { select: { name: true } },
      model: { select: { name: true } },
      parts: { orderBy: [{ status: "asc" }, { name: "asc" }] },
    },
  });
  if (!donor || (user.role !== "ADMIN" && donor.yardId !== user.yardProfile?.id)) notFound();

  const [categories, partCategories] = await Promise.all([
    prisma.category.findMany({ where: { parentId: null, active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ select: { id: true, name: true } }),
  ]);
  const catName = new Map(partCategories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-5">
      <div>
        <a href="/dashboard/yard" className="text-sm text-brand-700 hover:underline">← All donor vehicles</a>
        <h1 className="mt-2 text-2xl font-bold text-ink-900">{donor.make.name} {donor.model.name} {donor.year || ""}</h1>
        <p className="text-sm text-ink-400">{donor.parts.length} tracked components · {donor.status.replace("_", " ").toLowerCase()}</p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Add a part</h2>
        <PartRow donorId={donor.id} categories={categories} />
      </Card>

      <div className="space-y-2">
        {donor.parts.map((p) => (
          <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="min-w-0">
              <p className="font-medium text-ink-900">{p.name}</p>
              <p className="text-xs text-ink-400">
                {p.categoryId ? catName.get(p.categoryId) || "uncategorised" : "uncategorised"} · {p.partState.replace("_", " ").toLowerCase()} · qty {p.qty}
                {p.qualityNote ? ` · ${p.qualityNote}` : ""}
                {p.productId ? " · published as listing" : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-ink-800">{p.priceOnRequest || p.price === null ? "On request" : formatKwacha(p.price)}</span>
              <StatusBadge status={p.status} />
            </div>
          </Card>
        ))}
        {donor.parts.length === 0 && (
          <Card className="p-6 text-center text-sm text-ink-400">No parts tracked yet - add components above as you dismantle.</Card>
        )}
      </div>
    </div>
  );
}
