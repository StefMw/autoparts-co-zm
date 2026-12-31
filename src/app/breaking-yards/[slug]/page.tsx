import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { ListingCard } from "@/components/site/listing-card";
import { LocalBusinessJsonLd } from "@/components/site/local-business-jsonld";
import { Badge, ButtonLink, Card, Stars, VerifiedBadge, EmptyState } from "@/components/ui";
import { timeAgo, jsonParse } from "@/lib/utils";
import { MapPin, Clock, Phone, Wrench, Car } from "lucide-react";

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const yard = await prisma.breakingYardProfile.findUnique({ where: { slug }, include: { town: true } });
  if (!yard) return { title: "Breaking yard not found" };
  return {
    title: `${yard.name} - Breaking Yard in ${yard.town?.name || "Zambia"}`,
    description: yard.description || `${yard.name} is a breaking yard in ${yard.town?.name} selling used parts from dismantled vehicles.`,
    alternates: { canonical: `/breaking-yards/${yard.slug}` },
  };
}

export default async function YardPage({ params }: Props) {
  const { slug } = await params;
  const yard = await prisma.breakingYardProfile.findUnique({
    where: { slug },
    include: {
      town: { include: { district: { include: { province: true } } } },
      user: { select: { id: true, name: true } },
    },
  });
  if (!yard) notFound();

  await prisma.breakingYardProfile.update({ where: { id: yard.id }, data: { views: { increment: 1 } } }).catch(() => {});

  const user = await getCurrentUser();
  const favIds = await favouriteProductIds(user?.id);

  const [products, donors, reviews] = await Promise.all([
    prisma.product.findMany({
      where: { yardId: yard.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" }, take: 12,
      include: { images: { take: 1 }, yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } }, town: { select: { name: true } } },
    }),
    prisma.donorVehicle.findMany({
      where: { yardId: yard.id, status: { not: "COMPLETED" } },
      orderBy: { createdAt: "desc" }, take: 12,
      include: { make: { select: { name: true } }, model: { select: { name: true } }, _count: { select: { parts: { where: { status: "AVAILABLE" } } } } },
    }),
    prisma.review.findMany({ where: { yardId: yard.id, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 5, include: { author: { select: { name: true } } } }),
  ]);

  const hours = jsonParse<Record<string, string>>(yard.openingHours, {});
  const donorImage: string | null = (() => {
    try {
      const arr = JSON.parse(donors[0]?.images || "[]");
      return typeof arr[0] === "string" ? arr[0] : null;
    } catch { return null; }
  })();
  const heroImage = donorImage || yard.coverUrl || yard.logoUrl;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <LocalBusinessJsonLd
        type="AutoPartsStore"
        name={yard.name}
        path={`/breaking-yards/${yard.slug}`}
        description={yard.description}
        image={yard.coverUrl || yard.logoUrl || "/og-cover.jpg"}
        telephone={yard.phone || yard.whatsapp}
        addressText={yard.addressText}
        townName={yard.town?.name}
        provinceName={yard.town?.district?.province?.name}
        ratingAvg={yard.ratingAvg}
        ratingCount={yard.ratingCount}
      />
      <nav className="text-xs text-ink-500">
        <Link href="/">Home</Link> / <Link href="/breaking-yards" className="hover:underline">Breaking Yards</Link> / <span className="text-ink-800">{yard.name}</span>
      </nav>

      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative h-44 bg-ink-800">
              {heroImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={heroImage} alt={yard.name} className="h-full w-full object-cover opacity-80" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-800 to-ink-950 text-3xl font-bold text-ink-400" aria-hidden>
                  {yard.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="flex items-center gap-2 text-2xl font-bold">
                    {yard.name} {yard.isVerified && <VerifiedBadge label="Verified yard" />}
                  </h1>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
                    <MapPin size={14} /> {yard.addressText} · {yard.town?.district?.province?.name}
                  </p>
                </div>
                <div className="text-right"><Stars rating={yard.ratingAvg} count={yard.ratingCount} size={16} /></div>
              </div>
              {yard.description && <p className="mt-3 text-sm leading-relaxed text-ink-600">{yard.description}</p>}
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
            <h2 className="text-lg font-bold">Donor vehicles being dismantled</h2>
            <p className="text-sm text-ink-500">Search parts by the vehicle they came from. Every available component is tracked.</p>
            {donors.length === 0 ? (
              <p className="mt-3 text-sm text-ink-400">No donor vehicles registered yet.</p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {donors.map((d) => (
                  <Link key={d.id} href={`/donor/${d.id}`} className="card-hover p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-900"><Car size={15} className="text-brand-600" /> {d.make.name} {d.model.name}</span>
                      <Badge tone={d.status === "PARTS_AVAILABLE" ? "green" : d.status === "DISMANTLING" ? "amber" : "gray"}>
                        {d.status === "PARTS_AVAILABLE" ? "Parts available" : d.status === "DISMANTLING" ? "Dismantling" : "In yard"}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-500">
                      {d.year || "—"} · {d.engineText || "—"} · {d.colour}
                    </p>
                    <p className="mt-1 text-xs text-ink-400">{d._count.parts} parts available{d.mileageKm ? ` · ${d.mileageKm.toLocaleString()} km` : ""}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold">Parts from this yard</h2>
            {products.length === 0 ? (
              <p className="mt-3 text-sm text-ink-400">No parts listed on the marketplace yet.</p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {products.map((p) => <ListingCard key={p.id} product={p} favouriteIds={favIds} />)}
              </div>
            )}
          </section>

          {reviews.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Reviews</h2>
              <div className="mt-3 space-y-3">
                {reviews.map((r) => (
                  <Card key={r.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <Stars rating={r.rating} />
                      <span className="text-xs text-ink-400">{timeAgo(r.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-ink-600">{r.body}</p>
                    <p className="mt-1 text-xs text-ink-400">- {r.author.name}</p>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <Card className="p-5">
            <h2 className="font-semibold text-ink-900">Contact this yard</h2>
            {yard.phone && (
              <a href={`tel:${yard.phone}`} className="btn-primary mt-3 flex w-full items-center justify-center gap-2">
                <Phone size={15} /> {yard.phone}
              </a>
            )}
            {yard.whatsapp && (
              <a
                href={`https://wa.me/${yard.whatsapp.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline mt-2 w-full"
              >
                WhatsApp
              </a>
            )}
            <ButtonLink href={`/request-a-part?yard=${yard.id}`} variant="ghost" className="mt-2 w-full">
              <Wrench size={15} /> Ask for a part not listed
            </ButtonLink>
            <p className="mt-3 text-xs text-ink-400">Mention the part and your vehicle details for a fast quotation.</p>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-900">Buying from breaking yards</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-500">
              <li>• Used parts are sold as inspected - test where possible.</li>
              <li>• Confirm the donor vehicle matches your model year.</li>
              <li>• Ask for exchange terms for major components.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
