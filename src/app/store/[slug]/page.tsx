import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { ListingCard } from "@/components/site/listing-card";
import { Badge, Card, Stars, VerifiedBadge } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { jsonParse } from "@/lib/utils";
import { MapPin, Clock, Phone } from "lucide-react";

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await prisma.sellerProfile.findUnique({ where: { slug }, include: { town: true } });
  if (!s) return { title: "Store not found" };
  return {
    title: `${s.businessName} - Spare Parts Shop in ${s.town?.name || "Zambia"}`,
    description: s.description || `${s.businessName}, ${s.town?.name}. View their catalogue on Autoparts.co.zm.`,
    alternates: { canonical: `/store/${s.slug}` },
  };
}

export default async function StorePage({ params }: Props) {
  const { slug } = await params;
  const seller = await prisma.sellerProfile.findUnique({
    where: { slug },
    include: { town: { include: { district: { include: { province: true } } } } },
  });
  if (!seller) notFound();

  await prisma.sellerProfile.update({ where: { id: seller.id }, data: { views: { increment: 1 } } }).catch(() => {});
  const user = await getCurrentUser();
  const favIds = await favouriteProductIds(user?.id);

  const products = await prisma.product.findMany({
    where: { sellerId: seller.id, status: "ACTIVE" },
    orderBy: { createdAt: "desc" }, take: 24,
    include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true, logoUrl: true } }, town: { select: { name: true } } },
  });
  const hours = jsonParse<Record<string, string>>(seller.openingHours, {});
  const socials = jsonParse<Record<string, string>>(seller.socials, {});

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="text-xs text-ink-500">
        <Link href="/">Home</Link> / <Link href="/directory" className="hover:underline">Directory</Link> / <span className="text-ink-800">{seller.businessName}</span>
      </nav>

      {/* store cover */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-ink-200">
        <div className="relative h-40 bg-ink-900 sm:h-52">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={seller.coverUrl || seller.logoUrl || "/og-cover.jpg"} alt="" className="h-full w-full object-cover opacity-40" />
          <div className="absolute bottom-4 left-5 flex items-end gap-4">
            <BusinessAvatar name={seller.businessName} logoUrl={seller.logoUrl} className="h-16 w-16 text-2xl rounded-2xl ring-4 ring-white bg-ink-900 text-brand-400" />
            <div className="pb-1">
              <h1 className="flex items-center gap-2 text-xl font-bold text-white sm:text-2xl">
                {seller.businessName}
                {seller.isVerified && <VerifiedBadge />}
              </h1>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-300">
                <MapPin size={13} /> {seller.town?.name}, {seller.town?.district?.province?.name}
                <span className="ml-1 rounded bg-white/15 px-1.5 text-xs">{seller.kind === "DEALER" ? "Premium dealer" : seller.kind === "INDIVIDUAL" ? "Individual seller" : "Spares shop"}</span>
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3">
          <Stars rating={seller.ratingAvg} count={seller.ratingCount} size={16} />
          <div className="flex gap-2">
            {seller.phone && <a href={`tel:${seller.phone}`} className="btn-outline btn-sm"><Phone size={13} /> Call</a>}
            {seller.whatsapp && (
              <a href={`https://wa.me/${seller.whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">WhatsApp</a>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink-900">About</h2>
            {seller.description && <p className="mt-2 text-sm leading-relaxed text-ink-600">{seller.description}</p>}
            {Object.keys(hours).length > 0 && (
              <div className="mt-3 space-y-0.5 text-xs text-ink-500">
                {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => (
                  <p key={d} className="flex justify-between"><span>{d.toUpperCase()}</span><span><Clock size={10} className="mr-1 inline" />{hours[d] || "Closed"}</span></p>
                ))}
              </div>
            )}
            {seller.website && (
              <a href={seller.website} target="_blank" rel="noopener noreferrer" className="mt-3 block truncate text-xs font-medium text-brand-700 hover:underline">{seller.website}</a>
            )}
            {Object.entries(socials).map(([k, v]) => (
              <a key={k} href={v} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs capitalize text-brand-700 hover:underline">{k}</a>
            ))}
          </Card>
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink-900">Address</h2>
            <p className="mt-1.5 text-sm text-ink-600">{seller.addressText || seller.town?.name}</p>
            <p className="text-xs text-ink-400">{seller.town?.district?.name} · {seller.town?.district?.province?.name}</p>
          </Card>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Product catalogue <span className="text-sm font-normal text-ink-400">({products.length})</span></h2>
            {seller.isVerified && <Badge tone="brand">Verified business</Badge>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {products.map((p) => <ListingCard key={p.id} product={p} favouriteIds={favIds} />)}
          </div>
          {products.length === 0 && <p className="mt-6 text-sm text-ink-400">No active listings right now.</p>}
        </div>
      </div>
    </div>
  );
}
