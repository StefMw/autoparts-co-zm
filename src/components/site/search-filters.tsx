import { prisma } from "@/lib/db";
import { Input, Select, Badge, conditionLabel } from "@/components/ui";
import { Filter, X } from "lucide-react";
import Link from "next/link";

export interface FilterValues {
  q?: string;
  category?: string;
  make?: string;
  model?: string;
  year?: string;
  minPrice?: string;
  maxPrice?: string;
  condition?: string[];
  origin?: string[];
  province?: string;
  district?: string;
  town?: string;
  sellerKind?: string[];
  verified?: string;
  delivery?: string;
  sort?: string;
}

export async function SearchFilters({ values, basePath = "/spare-parts" }: { values: FilterValues; basePath?: string }) {
  const [categories, makes, provinces] = await Promise.all([
    prisma.category.findMany({ where: { parentId: null, active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.vehicleMake.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.province.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const conditions = ["BRAND_NEW", "USED", "REFURBISHED", "RECONDITIONED", "DAMAGED_PARTS"];
  const origins = ["GENUINE_OEM", "AFTERMARKET"];

  return (
    <aside className="space-y-4">
      <form action={basePath} method="GET" className="card space-y-4 p-4">
        <div className="flex items-center gap-2 border-b border-ink-100 pb-3">
          <Filter size={16} className="text-ink-500" />
          <h2 className="text-sm font-semibold text-ink-900">Filters</h2>
        </div>

        <div>
          <label className="label">Keyword / part number</label>
          <Input name="q" defaultValue={values.q} placeholder="e.g. brake pads, 04465-0K220" />
        </div>

        <div>
          <label className="label">Category</label>
          <Select name="category" defaultValue={values.category || ""}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Make</label>
            <Select name="make" defaultValue={values.make || ""}>
              <option value="">Any make</option>
              {makes.map((m) => (
                <option key={m.id} value={m.slug}>{m.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="label">Year</label>
            <Input name="year" type="number" min="1950" max={new Date().getFullYear() + 2} defaultValue={values.year} placeholder="e.g. 2016" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Min price (K)</label>
            <Input name="minPrice" type="number" min="0" defaultValue={values.minPrice} />
          </div>
          <div>
            <label className="label">Max price (K)</label>
            <Input name="maxPrice" type="number" min="0" defaultValue={values.maxPrice} />
          </div>
        </div>

        <div>
          <label className="label">Condition</label>
          <div className="space-y-1.5">
            {conditions.map((c) => (
              <label key={c} className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" name="condition" value={c} defaultChecked={values.condition?.includes(c)} className="rounded border-ink-300 text-brand-600 focus:ring-brand-200" />
                {conditionLabel(c)}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Type</label>
          <div className="space-y-1.5">
            {origins.map((o) => (
              <label key={o} className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" name="origin" value={o} defaultChecked={values.origin?.includes(o)} className="rounded border-ink-300 text-brand-600 focus:ring-brand-200" />
                {o === "GENUINE_OEM" ? "Genuine OEM" : "Aftermarket"}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Location</label>
          <Select name="province" defaultValue={values.province || ""}>
            <option value="">All provinces</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.name}>{p.name}</option>
            ))}
          </Select>
          <Input className="mt-2" name="town" defaultValue={values.town} placeholder="Town (e.g. Lusaka)" />
        </div>

        <div>
          <label className="label">Seller type</label>
          <div className="space-y-1.5">
            {[
              { v: "SHOP", l: "Shops & dealers" },
              { v: "INDIVIDUAL", l: "Individual sellers" },
              { v: "DEALER", l: "Premium dealers" },
            ].map((s) => (
              <label key={s.v} className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" name="sellerKind" value={s.v} defaultChecked={values.sellerKind?.includes(s.v)} className="rounded border-ink-300 text-brand-600 focus:ring-brand-200" />
                {s.l}
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="verified" value="1" defaultChecked={values.verified === "1"} className="rounded border-ink-300 text-brand-600 focus:ring-brand-200" />
            Verified sellers only
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="delivery" value="1" defaultChecked={values.delivery === "1"} className="rounded border-ink-300 text-brand-600 focus:ring-brand-200" />
            Delivery available
          </label>
        </div>

        <input type="hidden" name="sort" value={values.sort || ""} />
        <div className="flex gap-2 border-t border-ink-100 pt-3">
          <button type="submit" className="btn-primary flex-1">Apply filters</button>
          <Link href={basePath} className="btn-ghost" aria-label="Clear filters">
            <X size={16} />
          </Link>
        </div>
      </form>

      <div className="card p-4">
        <h3 className="text-sm font-semibold text-ink-900">Buying safely</h3>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-500">
          <li>• Confirm part numbers before paying.</li>
          <li>• Meet sellers at their business premises.</li>
          <li>• Keep all communication on-platform.</li>
          <li>• <Link href="/p/fraud-prevention" className="text-brand-700 hover:underline">Read our fraud prevention guide</Link></li>
        </ul>
      </div>
    </aside>
  );
}

export function ActiveFilterChips({ values }: { values: FilterValues }) {
  const chips: { label: string; href: string }[] = [];
  const mk = (over: Partial<FilterValues>) => {
    const params = new URLSearchParams();
    const merged = { ...values, ...over };
    for (const [k, v] of Object.entries(merged)) {
      if (!v) continue;
      if (Array.isArray(v)) for (const item of v) params.append(k, item);
      else params.set(k, v);
    }
    return `/spare-parts?${params.toString()}`;
  };
  if (values.q) chips.push({ label: `"${values.q}"`, href: mk({ q: "" }) });
  if (values.category) chips.push({ label: `Category: ${values.category}`, href: mk({ category: "" }) });
  if (values.make) chips.push({ label: `Make: ${values.make}`, href: mk({ make: "" }) });
  if (values.year) chips.push({ label: `Year: ${values.year}`, href: mk({ year: "" }) });
  if (values.province) chips.push({ label: values.province, href: mk({ province: "" }) });
  if (values.town) chips.push({ label: `Town: ${values.town}`, href: mk({ town: "" }) });
  if (values.minPrice) chips.push({ label: `From K${values.minPrice}`, href: mk({ minPrice: "" }) });
  if (values.maxPrice) chips.push({ label: `To K${values.maxPrice}`, href: mk({ maxPrice: "" }) });
  if (values.verified) chips.push({ label: "Verified only", href: mk({ verified: "" }) });
  if (values.delivery) chips.push({ label: "Delivery", href: mk({ delivery: "" }) });
  if (values.condition?.length) {
    for (const c of values.condition) chips.push({ label: conditionLabel(c), href: mk({ condition: values.condition.filter((x) => x !== c) }) });
  }
  if (values.origin?.length) {
    for (const o of values.origin) chips.push({ label: o === "GENUINE_OEM" ? "Genuine" : "Aftermarket", href: mk({ origin: values.origin.filter((x) => x !== o) }) });
  }
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c, i) => (
        <Link key={i} href={c.href}>
          <Badge tone="brand" className="cursor-pointer hover:bg-brand-200">
            {c.label} <X size={11} />
          </Badge>
        </Link>
      ))}
    </div>
  );
}

export function SortSelect({ values }: { values: FilterValues }) {
  const opts = [
    { v: "", l: "Newest first" },
    { v: "price_asc", l: "Price: low to high" },
    { v: "price_desc", l: "Price: high to low" },
    { v: "popular", l: "Most viewed" },
  ];
  return (
    <Select
      name="sort"
      defaultValue={values.sort || ""}
      className="w-auto py-1.5 text-sm"
      aria-label="Sort results"
    >
      {opts.map((o) => (
        <option key={o.v} value={o.v}>{o.l}</option>
      ))}
    </Select>
  );
}

export async function townName(id: string | null | undefined) {
  if (!id) return null;
  const t = await prisma.town.findUnique({ where: { id }, select: { name: true } });
  return t?.name || null;
}
