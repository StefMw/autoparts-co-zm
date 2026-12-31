import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { AdSlot } from "@/components/site/ad-slot";
import { Badge, ButtonLink, EmptyState, Stars, VerifiedBadge } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { MapPin } from "lucide-react";
import { SERVICE_CATEGORIES } from "../../../prisma/data/categories";

export const metadata: Metadata = {
  title: "Find a Mechanic in Zambia - Mobile & Workshop Mechanics",
  description:
    "Browse verified mechanics across Zambia: auto electricians, diesel specialists, mobile mechanics and diagnostic technicians. Book online with reviews and pricing.",
  alternates: { canonical: "/mechanics" },
};

export default async function MechanicsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const town = typeof sp.town === "string" ? sp.town : undefined;
  const province = typeof sp.province === "string" ? sp.province : undefined;
  const mobile = typeof sp.mobile === "string" ? sp.mobile === "1" : undefined;

  const mechanics = await prisma.mechanicProfile.findMany({
    where: {
      town: town ? { name: { contains: town } } : undefined,
      province: province ? { name: { contains: province } } : undefined,
      mobileService: mobile,
    },
    orderBy: [{ featuredUntil: "desc" }, { ratingAvg: "desc" }],
    include: { town: { select: { name: true } }, user: { select: { avatarUrl: true } } },
  });
  const provinces = await prisma.province.findMany({ orderBy: { sortOrder: "asc" } });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="text-xs text-ink-500"><Link href="/">Home</Link> / <span className="text-ink-800">Find a Mechanic</span></nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Find a mechanic</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Verified mechanics with reviews, transparent pricing and booking. Filter by location or mobile service.
          </p>
        </div>
        <ButtonLink href="/register?role=MECHANIC" variant="outline">Are you a mechanic? Join</ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/mechanics" className={`chip border ${!province && !mobile ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>All Zambia</Link>
        <Link href="/mechanics?mobile=1" className={`chip border ${mobile ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>Mobile only</Link>
        {provinces.map((p) => (
          <Link key={p.id} href={`/mechanics?province=${encodeURIComponent(p.name)}`} className={`chip border ${province === p.name ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>
            {p.name.replace(" Province", "")}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-500">
        <span className="font-medium">Common services:</span>
        {SERVICE_CATEGORIES.slice(0, 8).map((s) => (
          <span key={s.slug}>{s.name} ·</span>
        ))}
      </div>

      <AdSlot placement="MECHANIC_DIR" className="mt-5" heightClass="h-[88px]" />

      {mechanics.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No mechanics found here yet" description="Try another province or clear the mobile filter." action={<ButtonLink href="/mechanics">Show all</ButtonLink>} />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mechanics.map((m) => (
            <Link key={m.id} href={`/mechanics/${m.slug}`} className="card-hover p-5">
              <div className="flex items-start justify-between">
                <BusinessAvatar name={m.displayName} logoUrl={m.user?.avatarUrl} className="h-12 w-12 text-xl rounded-xl" />
                <div className="flex gap-1.5">
                  {m.mobileService && <Badge tone="blue">Mobile</Badge>}
                  {m.isVerified && <VerifiedBadge />}
                </div>
              </div>
              <h2 className="mt-3 font-semibold text-ink-900">{m.displayName}</h2>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} /> {m.town?.name} · {m.yearsExperience}y exp</p>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{m.bio}</p>
              <div className="mt-3 flex items-center justify-between">
                <Stars rating={m.ratingAvg} count={m.ratingCount} />
                {m.hourlyRate && <span className="text-xs font-medium text-ink-700">from K{m.hourlyRate}/hr</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
