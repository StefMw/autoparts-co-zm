import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { AdSlot } from "@/components/site/ad-slot";
import { Badge, ButtonLink, EmptyState, Stars, VerifiedBadge } from "@/components/ui";
import { MapPin, Package, Truck } from "lucide-react";

export const metadata: Metadata = {
  title: "Breaking Yards in Zambia - Used Spare Parts from Dismantled Vehicles",
  description:
    "Find registered breaking yards and vehicle dismantlers across Zambia. Browse donor vehicles and tracked inventories of used parts - engines, gearboxes, body panels, doors, lights and more.",
  alternates: { canonical: "/breaking-yards" },
};

export default async function BreakingYardsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const town = typeof sp.town === "string" ? sp.town : undefined;
  const province = typeof sp.province === "string" ? sp.province : undefined;

  const yards = await prisma.breakingYardProfile.findMany({
    where: {
      town: town ? { name: { contains: town } } : undefined,
      province: province ? { name: { contains: province } } : undefined,
    },
    orderBy: { ratingAvg: "desc" },
    include: {
      town: { select: { name: true } },
      _count: { select: { donorVehicles: true, products: { where: { status: "ACTIVE" } } } },
    },
  });

  const provinces = await prisma.province.findMany({ orderBy: { sortOrder: "asc" } });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="text-xs text-ink-500"><Link href="/">Home</Link> / <span className="text-ink-800">Breaking Yards</span></nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Breaking yards &amp; vehicle dismantlers</h1>
          <p className="mt-1 text-sm text-ink-500">
            Registered yards with tracked donor-vehicle inventories. Every component from every vehicle being dismantled — searchable, priced, contactable.
          </p>
        </div>
        <ButtonLink href="/register?role=BREAKING_YARD" variant="outline">Register your yard</ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/breaking-yards" className={`chip border ${!province ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>All Zambia</Link>
        {provinces.map((p) => (
          <Link key={p.id} href={`/breaking-yards?province=${encodeURIComponent(p.name)}`} className={`chip border ${province === p.name ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>
            {p.name.replace(" Province", "")}
          </Link>
        ))}
      </div>

      <AdSlot placement="YARD_PAGES" className="mt-5" heightClass="h-[88px]" />

      {yards.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No breaking yards found here yet" description="Try another province, or submit a parts request - yards will quote you directly." action={<ButtonLink href="/request-a-part">Request a part</ButtonLink>} />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {yards.map((y) => (
            <Link key={y.id} href={`/breaking-yards/${y.slug}`} className="card-hover overflow-hidden">
              <div className="relative h-32 bg-ink-800">
                {y.coverUrl || y.logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={(y.coverUrl || y.logoUrl) as string} alt={y.name} className="h-full w-full object-cover opacity-75" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-800 to-ink-950 text-2xl font-bold text-ink-400" aria-hidden>
                    {y.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="absolute bottom-2 left-3 rounded-md bg-ink-900/80 px-2 py-1 text-xs font-medium text-white">
                  {y._count.donorVehicles} donor vehicles
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate font-semibold text-ink-900">{y.name}</h2>
                  {y.isVerified && <VerifiedBadge label="Verified" />}
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} /> {y.town?.name}</p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{y.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Stars rating={y.ratingAvg} count={y.ratingCount} />
                  <Badge tone="brand"><Package size={11} className="mr-0.5" /> {y._count.products} parts</Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
