import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";
import { CategoryForm, CategoryToggle, TownForm, MakeForm, ModelForm } from "./forms";

export const metadata = { title: "Admin - Categories & data" };

export default async function AdminTaxonomyPage() {
  const [categories, provinces, districts, towns, makes, models, engines] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], include: { _count: { select: { products: true } } } }),
    prisma.province.findMany({ orderBy: { sortOrder: "asc" }, include: { districts: { orderBy: { name: "asc" } } } }),
    prisma.district.findMany({ orderBy: { name: "asc" }, include: { province: { select: { name: true } } } }),
    prisma.town.count(),
    prisma.vehicleMake.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { models: true, products: true } } } }),
    prisma.vehicleModel.count(),
    prisma.vehicleEngine.count(),
  ]);

  const roots = categories.filter((c) => !c.parentId);
  const districtOptions = districts.map((d) => ({ id: d.id, label: `${d.name} (${d.province.name.replace(" Province", "")})` }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Categories, geography &amp; vehicles</h1>
        <p className="text-sm text-ink-500">
          The reference data powering search, fitment and localisation. {roots.length} categories · {districts.length} districts · {towns} towns · {makes.length} makes · {models} models · {engines} engines.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Product categories</h2>
        <div className="mt-3"><CategoryForm parents={roots.map((r) => ({ id: r.id, name: r.name }))} /></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {roots.map((c) => {
            const children = categories.filter((x) => x.parentId === c.id);
            return (
              <div key={c.id} className="rounded-lg border border-ink-100 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-900">{c.icon ? `${c.icon} ` : ""}{c.name}</p>
                  <div className="flex items-center gap-1">
                    <Badge tone={c.active ? "green" : "gray"}>{c._count.products} listings</Badge>
                    <CategoryToggle id={c.id} active={c.active} />
                  </div>
                </div>
                {children.length > 0 && (
                  <p className="mt-1 text-xs text-ink-400">{children.map((ch) => ch.name).join(" · ")}</p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Geography ({towns} towns preloaded)</h2>
        <p className="text-sm text-ink-500">Zambia&apos;s provinces and districts ship preloaded. Add new towns or settlements here - buyers and sellers across all 10 provinces depend on accurate locations.</p>
        <div className="mt-3"><TownForm districts={districtOptions} /></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {provinces.map((p) => (
            <div key={p.id} className="rounded-lg bg-ink-50 p-3">
              <p className="text-sm font-semibold text-ink-900">{p.name.replace(" Province", "")}</p>
              <p className="text-xs text-ink-400">{p.districts.length} districts</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Vehicle database ({makes.length} makes · {models} models)</h2>
        <div className="mt-4"><MakeForm /></div>
        <div className="mt-5"><ModelForm makes={makes.map((m) => ({ id: m.id, name: m.name }))} /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          {makes.map((m) => (
            <div key={m.id} className="rounded-lg border border-ink-100 px-2.5 py-1.5 text-xs">
              <b className="text-ink-800">{m.name}</b> <span className="text-ink-400">{m._count.models} models · {m._count.products} parts</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
