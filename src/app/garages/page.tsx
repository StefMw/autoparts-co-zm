import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { AdSlot } from "@/components/site/ad-slot";
import { ButtonLink, EmptyState, Stars, VerifiedBadge } from "@/components/ui";
import { MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "Garages & Workshops in Zambia - Servicing, Repairs, Panel Beating",
  description:
    "Find garages and workshops across Zambia: full-service garages, panel beaters, spray painters, auto electricians. Book services online with reviews.",
  alternates: { canonical: "/garages" },
};

export default async function GaragesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const province = typeof sp.province === "string" ? sp.province : undefined;

  const garages = await prisma.garageProfile.findMany({
    where: { province: province ? { name: { contains: province } } : undefined },
    orderBy: [{ featuredUntil: "desc" }, { ratingAvg: "desc" }],
    include: { town: { select: { name: true } } },
  });
  const provinces = await prisma.province.findMany({ orderBy: { sortOrder: "asc" } });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="text-xs text-ink-500"><Link href="/">Home</Link> / <span className="text-ink-800">Garages</span></nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Garages &amp; workshops</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">Verified workshops with service catalogues, bookings and reviews.</p>
        </div>
        <ButtonLink href="/register?role=GARAGE" variant="outline">Register your garage</ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/garages" className={`chip border ${!province ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>All Zambia</Link>
        {provinces.map((p) => (
          <Link key={p.id} href={`/garages?province=${encodeURIComponent(p.name)}`} className={`chip border ${province === p.name ? "border-brand-400 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-600"}`}>
            {p.name.replace(" Province", "")}
          </Link>
        ))}
      </div>

      <AdSlot placement="DIRECTORY" className="mt-5" heightClass="h-[88px]" />

      {garages.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No garages found here yet" description="Try another province." action={<ButtonLink href="/garages">Show all</ButtonLink>} />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {garages.map((g) => (
            <Link key={g.id} href={`/garages/${g.slug}`} className="card-hover p-5">
              <div className="flex items-start justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-900 text-brand-400">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>
                </span>
                {g.isVerified && <VerifiedBadge />}
              </div>
              <h2 className="mt-3 font-semibold text-ink-900">{g.name}</h2>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} /> {g.town?.name}{g.staffCount ? ` · ${g.staffCount} staff` : ""}</p>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{g.description}</p>
              <div className="mt-3"><Stars rating={g.ratingAvg} count={g.ratingCount} /></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
