import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge, ButtonLink, Card, Stars, VerifiedBadge } from "@/components/ui";
import { jsonParse } from "@/lib/utils";
import { MapPin, Clock, Phone } from "lucide-react";
import { BookingDialog } from "@/components/site/booking-dialog";
import { LocalBusinessJsonLd } from "@/components/site/local-business-jsonld";

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await prisma.garageProfile.findUnique({ where: { slug }, include: { town: true } });
  if (!g) return { title: "Garage not found" };
  return {
    title: `${g.name} - Garage in ${g.town?.name || "Zambia"}`,
    description: g.description || `Book ${g.name}, a garage in ${g.town?.name}.`,
    alternates: { canonical: `/garages/${g.slug}` },
  };
}

export default async function GaragePage({ params }: Props) {
  const { slug } = await params;
  const g = await prisma.garageProfile.findUnique({
    where: { slug },
    include: { town: { include: { district: { include: { province: true } } } }, user: { select: { id: true } } },
  });
  if (!g) notFound();

  await prisma.garageProfile.update({ where: { id: g.id }, data: { views: { increment: 1 } } }).catch(() => {});

  const [services, reviews, serviceCategories] = await Promise.all([
    prisma.service.findMany({ where: { garageId: g.id, active: true }, include: { category: true } }),
    prisma.review.findMany({ where: { garageId: g.id, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 6, include: { author: { select: { name: true } } } }),
    prisma.serviceCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  const hours = jsonParse<Record<string, string>>(g.openingHours, {});

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <LocalBusinessJsonLd
        type="AutoRepair"
        name={g.name}
        path={`/garages/${g.slug}`}
        description={g.description}
        image={g.coverUrl || g.logoUrl || "/og-cover.jpg"}
        telephone={g.phone || g.whatsapp}
        addressText={g.addressText}
        townName={g.town?.name}
        provinceName={g.town?.district?.province?.name}
        ratingAvg={g.ratingAvg}
        ratingCount={g.ratingCount}
      />
      <nav className="text-xs text-ink-500">
        <Link href="/">Home</Link> / <Link href="/garages" className="hover:underline">Garages</Link> / <span className="text-ink-800">{g.name}</span>
      </nav>

      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative h-44 bg-ink-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.coverUrl || g.logoUrl || "/og-cover.jpg"} alt="" className="h-full w-full object-cover opacity-80" />
            </div>
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="flex items-center gap-2 text-2xl font-bold">{g.name} {g.isVerified && <VerifiedBadge label="Verified garage" />}</h1>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500"><MapPin size={14} /> {g.addressText}</p>
                </div>
                <Stars rating={g.ratingAvg} count={g.ratingCount} size={16} />
              </div>
              {g.description && <p className="mt-3 text-sm leading-relaxed text-ink-600">{g.description}</p>}
              {Object.keys(hours).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                  {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => (
                    <span key={d}><Clock size={11} className="mr-0.5 inline" /> {d.toUpperCase()}: {hours[d] || "Closed"}</span>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <section>
            <h2 className="text-lg font-bold">Services</h2>
            {services.length === 0 ? (
              <p className="mt-2 text-sm text-ink-400">No services published yet — book and describe your needs.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {services.map((s) => (
                  <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="font-semibold text-ink-900">{s.name}</p>
                      <p className="mt-0.5 text-xs text-ink-500">{s.category.name}{s.durationMins ? ` · ~${s.durationMins} min` : ""}</p>
                    </div>
                    <p className="font-bold text-ink-900">
                      {s.priceType === "FIXED" && s.priceFixed ? `K${s.priceFixed.toLocaleString()}` : s.priceType === "FROM" && s.priceFrom ? `from K${s.priceFrom.toLocaleString()}` : "Quotation"}
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {reviews.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Customer reviews</h2>
              <div className="mt-3 space-y-3">
                {reviews.map((r) => (
                  <Card key={r.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <Stars rating={r.rating} />
                      <span className="text-xs text-ink-400">{new Date(r.createdAt).toLocaleDateString("en-GB", { timeZone: "Africa/Lusaka" })}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-ink-600">{r.body}</p>
                    <p className="mt-1 text-xs text-ink-400">- {r.author.name}{r.verifiedBooking ? " · verified booking" : ""}</p>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <Card className="p-5">
            <h2 className="font-semibold text-ink-900">Book this garage</h2>
            <BookingDialog
              providerKind="GARAGE"
              providerId={g.id}
              providerName={g.name}
              providerUserId={g.user.id}
              services={services.map((s) => ({ id: s.id, name: s.name, priceType: s.priceType, priceFixed: s.priceFixed, priceFrom: s.priceFrom }))}
              categories={serviceCategories}
            />
          </Card>
          {g.phone && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-ink-900">Contact</h2>
              <a href={`tel:${g.phone}`} className="btn-outline mt-2 w-full"><Phone size={15} /> {g.phone}</a>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
