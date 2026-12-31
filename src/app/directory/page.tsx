import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge, Card, Stars, VerifiedBadge, EmptyState } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { Building2, MapPin, Truck, Wrench, Cog } from "lucide-react";

export const metadata: Metadata = {
  title: "Automotive Business Directory Zambia",
  description: "Browse verified spare-parts shops, breaking yards, mechanics and garages across Zambia. Find trusted automotive businesses in every province.",
  alternates: { canonical: "/directory" },
};

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<{ type?: string; province?: string; q?: string }> }) {
  const { type = "sellers", province, q } = await searchParams;
  const provinces = await prisma.province.findMany({ orderBy: { sortOrder: "asc" } });
  const provinceFilter = province ? { province: { name: { contains: province } } } : {};

  const [sellers, yards, mechanics, garages] = await Promise.all([
    type === "sellers"
      ? prisma.sellerProfile.findMany({
          where: { ...provinceFilter, ...(q ? { businessName: { contains: q } } : {}) },
          orderBy: [{ isVerified: "desc" }, { ratingAvg: "desc" }],
          take: 24,
          include: { town: { select: { name: true } }, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
        })
      : Promise.resolve([]),
    type === "yards"
      ? prisma.breakingYardProfile.findMany({
          where: { ...provinceFilter, ...(q ? { name: { contains: q } } : {}) },
          orderBy: [{ isVerified: "desc" }, { ratingAvg: "desc" }],
          take: 24,
          include: { town: { select: { name: true } }, _count: { select: { donorVehicles: true, products: { where: { status: "ACTIVE" } } } } },
        })
      : Promise.resolve([]),
    type === "mechanics"
      ? prisma.mechanicProfile.findMany({
          where: { ...provinceFilter, ...(q ? { displayName: { contains: q } } : {}) },
          orderBy: [{ featuredUntil: "desc" }, { isVerified: "desc" }, { ratingAvg: "desc" }],
          take: 24,
          include: { town: { select: { name: true } }, user: { select: { avatarUrl: true } } },
        })
      : Promise.resolve([]),
    type === "garages"
      ? prisma.garageProfile.findMany({
          where: { ...provinceFilter, ...(q ? { name: { contains: q } } : {}) },
          orderBy: [{ featuredUntil: "desc" }, { isVerified: "desc" }, { ratingAvg: "desc" }],
          take: 24,
          include: { town: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const tabs = [
    { key: "sellers", label: "Spare-parts shops", href: "/directory?type=sellers", icon: Building2 },
    { key: "yards", label: "Breaking yards", href: "/directory?type=yards", icon: Truck },
    { key: "mechanics", label: "Mechanics", href: "/directory?type=mechanics", icon: Wrench },
    { key: "garages", label: "Garages", href: "/directory?type=garages", icon: Cog },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">Automotive business directory</h1>
      <p className="mt-2 text-ink-500">Verified spare-parts businesses, breaking yards, mechanics and garages across Zambia.</p>

      <div className="mt-6 flex gap-1 overflow-x-auto no-scrollbar border-b border-ink-200">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 -mb-px px-3.5 py-2.5 text-sm font-medium ${type === t.key ? "border-brand-600 text-brand-700" : "border-transparent text-ink-500 hover:text-ink-800"}`}
          >
            <t.icon size={15} /> {t.label}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={`/directory?type=${type}`} className={`chip ${!province ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700"}`}>All Zambia</Link>
        {provinces.map((p) => (
          <Link key={p.id} href={`/directory?type=${type}&province=${encodeURIComponent(p.name)}`} className={`chip ${province === p.name ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
            {p.name.replace(" Province", "")}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {type === "sellers" && sellers.map((s) => (
          <Link key={s.id} href={`/store/${s.slug}`} className="card-hover p-5">
            <div className="flex items-start justify-between gap-2">
              <BusinessAvatar name={s.businessName} logoUrl={s.logoUrl} className="h-11 w-11 text-lg rounded-lg" />
              {s.isVerified && <VerifiedBadge />}
            </div>
            <h3 className="mt-3 font-semibold text-ink-900">{s.businessName}</h3>
            <p className="text-xs text-ink-500">{s.town?.name} · {s._count.products} listings</p>
            <div className="mt-2"><Stars rating={s.ratingAvg} count={s.ratingCount} /></div>
          </Link>
        ))}
        {type === "yards" && yards.map((y) => (
          <Link key={y.id} href={`/breaking-yards/${y.slug}`} className="card-hover p-5">
            <div className="flex items-start justify-between gap-2">
              <BusinessAvatar name={y.name} logoUrl={y.logoUrl} className="h-11 w-11 text-lg rounded-lg" />
              {y.isVerified && <VerifiedBadge label="Verified yard" />}
            </div>
            <h3 className="mt-3 font-semibold text-ink-900">{y.name}</h3>
            <p className="text-xs text-ink-500">{y.town?.name} · {y._count.donorVehicles} donor vehicles · {y._count.products} parts</p>
            <div className="mt-2"><Stars rating={y.ratingAvg} count={y.ratingCount} /></div>
          </Link>
        ))}
        {type === "mechanics" && mechanics.map((m) => (
          <Link key={m.id} href={`/mechanics/${m.slug}`} className="card-hover p-5">
            <div className="flex items-start justify-between gap-2">
              <BusinessAvatar name={m.displayName} logoUrl={m.user?.avatarUrl} className="h-11 w-11 text-lg rounded-full" />
              <div className="flex gap-1.5">
                {m.mobileService && <Badge tone="blue">Mobile</Badge>}
                {m.isVerified && <VerifiedBadge />}
              </div>
            </div>
            <h3 className="mt-3 font-semibold text-ink-900">{m.displayName}</h3>
            <p className="text-xs text-ink-500">{m.town?.name} · {m.yearsExperience}y experience</p>
            <div className="mt-2"><Stars rating={m.ratingAvg} count={m.ratingCount} /></div>
          </Link>
        ))}
        {type === "garages" && garages.map((g) => (
          <Link key={g.id} href={`/garages/${g.slug}`} className="card-hover p-5">
            <div className="flex items-start justify-between gap-2">
              <BusinessAvatar name={g.name} logoUrl={g.logoUrl} className="h-11 w-11 text-lg rounded-lg" />
              {g.isVerified && <VerifiedBadge />}
            </div>
            <h3 className="mt-3 font-semibold text-ink-900">{g.name}</h3>
            <p className="text-xs text-ink-500">{g.town?.name}{g.staffCount ? ` · ${g.staffCount} staff` : ""}</p>
            <div className="mt-2"><Stars rating={g.ratingAvg} count={g.ratingCount} /></div>
          </Link>
        ))}
      </div>

      {sellers.length === 0 && yards.length === 0 && mechanics.length === 0 && garages.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No businesses found"
            description={`No businesses match this filter yet. Try another province or business type.${type === "sellers" ? " Are you a spare-parts business? Register and get listed free." : ""}`}
            action={<Link href={`/register?role=${type === "yards" ? "BREAKING_YARD" : type === "mechanics" ? "MECHANIC" : type === "garages" ? "GARAGE" : "SELLER"}`} className="btn-primary">Register a business</Link>}
          />
        </div>
      )}
    </div>
  );
}
