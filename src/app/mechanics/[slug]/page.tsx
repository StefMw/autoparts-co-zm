import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge, ButtonLink, Card, Stars, VerifiedBadge } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { jsonParse } from "@/lib/utils";
import { MapPin, Clock, Phone, Car, BadgeCheck, Award } from "lucide-react";
import { BookingDialog } from "@/components/site/booking-dialog";
import { LocalBusinessJsonLd } from "@/components/site/local-business-jsonld";

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const m = await prisma.mechanicProfile.findUnique({ where: { slug }, include: { town: true } });
  if (!m) return { title: "Mechanic not found" };
  return {
    title: `${m.displayName} - Mechanic in ${m.town?.name || "Zambia"}`,
    description: m.bio || `Book ${m.displayName}, ${m.mobileService ? "a mobile mechanic" : "a mechanic"} in ${m.town?.name}.`,
    alternates: { canonical: `/mechanics/${m.slug}` },
  };
}

export default async function MechanicPage({ params }: Props) {
  const { slug } = await params;
  const m = await prisma.mechanicProfile.findUnique({
    where: { slug },
    include: { town: { include: { district: { include: { province: true } } } }, user: { select: { id: true, name: true, avatarUrl: true } } },
  });
  if (!m) notFound();

  await prisma.mechanicProfile.update({ where: { id: m.id }, data: { views: { increment: 1 } } }).catch(() => {});

  const [services, availability, reviews, serviceCategories] = await Promise.all([
    prisma.service.findMany({ where: { mechanicId: m.id, active: true }, include: { category: true } }),
    prisma.mechanicAvailability.findMany({ where: { mechanicId: m.id, enabled: true }, orderBy: { weekday: "asc" } }),
    prisma.review.findMany({ where: { mechanicId: m.id, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 6, include: { author: { select: { name: true } } } }),
    prisma.serviceCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);

  const specialties = jsonParse<string[]>(m.specialties, []);
  const quals = jsonParse<string[]>(m.qualifications, []);
  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <LocalBusinessJsonLd
        type="AutoRepair"
        name={m.displayName}
        path={`/mechanics/${m.slug}`}
        description={m.bio}
        image="/og-cover.jpg"
        townName={m.town?.name}
        provinceName={m.town?.district?.province?.name}
        ratingAvg={m.ratingAvg}
        ratingCount={m.ratingCount}
      />
      <nav className="text-xs text-ink-500">
        <Link href="/">Home</Link> / <Link href="/mechanics" className="hover:underline">Find a Mechanic</Link> / <span className="text-ink-800">{m.displayName}</span>
      </nav>

      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <BusinessAvatar name={m.displayName} logoUrl={m.user?.avatarUrl} className="h-16 w-16 text-2xl rounded-2xl" />
                <div>
                  <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
                    {m.displayName}
                    {m.isVerified && <VerifiedBadge label="Verified" />}
                    {m.mobileService && <Badge tone="blue">Mobile mechanic</Badge>}
                  </h1>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                    <span className="inline-flex items-center gap-1"><MapPin size={14} /> {m.town?.name}{m.serviceRadiusKm && m.mobileService ? ` (+${m.serviceRadiusKm}km radius)` : ""}</span>
                    <span className="inline-flex items-center gap-1"><Award size={14} /> {m.yearsExperience} years experience</span>
                    {m.hourlyRate && <span>From K{m.hourlyRate}/hr</span>}
                  </p>
                  <div className="mt-2"><Stars rating={m.ratingAvg} count={m.ratingCount} size={16} /></div>
                </div>
              </div>
            </div>
            {m.bio && <p className="mt-4 text-sm leading-relaxed text-ink-600">{m.bio}</p>}
            {specialties.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {specialties.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}
              </div>
            )}
            {quals.length > 0 && (
              <div className="mt-4 rounded-lg bg-ink-50 p-3.5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Qualifications</h2>
                <ul className="mt-1.5 space-y-1 text-sm text-ink-600">
                  {quals.map((q) => <li key={q} className="flex items-center gap-1.5"><BadgeCheck size={13} className="text-green-600" /> {q}</li>)}
                </ul>
              </div>
            )}
          </Card>

          <section>
            <h2 className="text-lg font-bold">Services &amp; pricing</h2>
            {services.length === 0 ? (
              <p className="mt-2 text-sm text-ink-400">No services published yet — message to describe your problem and get a quote.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {services.map((s) => (
                  <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="font-semibold text-ink-900">{s.name}</p>
                      <p className="mt-0.5 text-xs text-ink-500">{s.category.name}
                        {s.locationType === "MOBILE" && " · Comes to you"}
                        {s.locationType === "BOTH" && " · Workshop or mobile"}
                        {s.durationMins ? ` · ~${s.durationMins} min` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-ink-900">
                        {s.priceType === "FIXED" && s.priceFixed ? `K${s.priceFixed.toLocaleString()}` : s.priceType === "FROM" && s.priceFrom ? `from K${s.priceFrom.toLocaleString()}` : "Quotation"}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold">Availability</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {availability.length === 0 ? (
                <p className="text-sm text-ink-400">No published availability - use the booking form to propose times.</p>
              ) : (
                availability.map((a) => (
                  <div key={a.id} className="rounded-lg border border-ink-100 bg-white p-3 text-center">
                    <p className="text-sm font-semibold text-ink-800">{dayNames[a.weekday]}</p>
                    <p className="text-xs text-ink-500">{String(Math.floor(a.startMins / 60)).padStart(2, "0")}:00 - {String(Math.floor(a.endMins / 60)).padStart(2, "0")}:00</p>
                  </div>
                ))
              )}
            </div>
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
            <h2 className="font-semibold text-ink-900">Book {m.displayName.split(" ")[0]}</h2>
            <p className="mt-1 text-xs text-ink-500">Describe your vehicle and the problem — you&apos;ll get a confirmation or quotation.</p>
            <BookingDialog
              providerKind="MECHANIC"
              providerId={m.id}
              providerName={m.displayName}
              providerUserId={m.user.id}
              services={services.map((s) => ({ id: s.id, name: s.name, priceType: s.priceType, priceFixed: s.priceFixed, priceFrom: s.priceFrom }))}
              categories={serviceCategories}
            />
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-900">How bookings work</h2>
            <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-500">
              <li>1. You submit a request with your vehicle details.</li>
              <li>2. The mechanic accepts, or sends a quotation first.</li>
              <li>3. You confirm; work happens at the agreed time.</li>
              <li>4. Confirm completion and leave a review.</li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
