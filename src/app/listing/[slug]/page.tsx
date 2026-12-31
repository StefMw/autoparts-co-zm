import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { AdSlot } from "@/components/site/ad-slot";
import { ListingCard } from "@/components/site/listing-card";
import { Badge, ButtonLink, Card, VerifiedBadge, Stars, conditionLabel, originLabel } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { formatKwacha, priceLabel } from "@/lib/money";
import { timeAgo, formatDate } from "@/lib/utils";
import { FavouriteButton } from "@/components/site/favourite-button";
import { ShareButton, WhatsAppButton } from "@/components/site/share-actions";
import { ContactSeller } from "@/components/site/contact-seller";
import { OfferForm } from "@/components/site/offer-form";
import { MobileListingBar } from "@/components/site/mobile-listing-bar";
import { ReportButton } from "@/components/site/report-button";
import { Gallery } from "@/components/site/gallery";
import {
  Box, Car, MapPin, PackageCheck, ShieldCheck, Truck, Eye, CheckCircle2,
} from "lucide-react";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({ where: { slug, status: { in: ["ACTIVE", "PAUSED", "SOLD"] } }, include: { town: true, images: { take: 1, orderBy: { sortOrder: "asc" } } } });
  if (!product) return { title: "Listing not found" };
  return {
    title: product.title,
    description: `${product.title} - ${conditionLabel(product.condition)} ${originLabel(product.partOrigin).toLowerCase()} part in ${product.town?.name || "Zambia"}. ${formatKwacha(product.price)}.`,
    alternates: { canonical: `/listing/${product.slug}` },
    // Paused listings remain reachable but must not compete in search results.
    ...(product.status === "PAUSED" ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title: product.title, images: (product.images || []).slice(0, 1).map((i: { url: string }) => i.url) },
  };
}

export default async function ListingPage({ params }: Props) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: { in: ["ACTIVE", "PAUSED", "SOLD"] } },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      seller: { include: { town: { select: { name: true } }, user: { select: { id: true, name: true } } } },
      yard: { include: { town: { select: { name: true } }, user: { select: { id: true, name: true } } } },
      category: { include: { parent: true } },
      town: { include: { district: { include: { province: true } } } },
      make: true,
      model: true,
      compatibilities: { include: { make: true, model: true } },
    },
  });
  if (!product) notFound();

  await prisma.product.update({ where: { id: product.id }, data: { views: { increment: 1 } } }).catch(() => {});

  const user = await getCurrentUser();
  const favIds = await favouriteProductIds(user?.id);

  const similarWhere = { status: "ACTIVE" as const, categoryId: product.categoryId, id: { not: product.id } };
  const [similar, fromSeller, reviews] = await Promise.all([
    prisma.product.findMany({
      where: similarWhere,
      orderBy: { createdAt: "desc" }, take: 4,
      include: { images: { take: 1 }, seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true } }, yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } }, town: { select: { name: true } } },
    }),
    product.sellerId
      ? prisma.product.findMany({
          where: { status: "ACTIVE", sellerId: product.sellerId, id: { not: product.id } },
          orderBy: { createdAt: "desc" }, take: 4,
          include: { images: { take: 1 }, seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true } }, town: { select: { name: true } } },
        })
      : prisma.product.findMany({
          where: { status: "ACTIVE", yardId: product.yardId, id: { not: product.id } },
          orderBy: { createdAt: "desc" }, take: 4,
          include: { images: { take: 1 }, yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } }, town: { select: { name: true } } },
        }),
    product.sellerId
      ? prisma.review.findMany({ where: { sellerId: product.sellerId, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 3, include: { author: { select: { name: true } } } })
      : product.yardId
        ? prisma.review.findMany({ where: { yardId: product.yardId, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 3, include: { author: { select: { name: true } } } })
        : Promise.resolve([] as never[]),
  ]);

  const sellerUser = product.seller?.user || product.yard?.user;
  const isOwner = user?.id === sellerUser?.id;
  const price = priceLabel(product.price, product.priceType);
  const urgent = product.urgentUntil && product.urgentUntil > new Date();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description.slice(0, 300),
    image: product.images.map((i) => i.url),
    sku: product.partNumber || product.oemNumber || product.id,
    brand: { "@type": "Brand", name: product.brand || product.make?.name || "Generic" },
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "ZMW",
      availability: product.status === "ACTIVE" && product.stockQty > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-xs text-ink-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:underline">Home</Link> / <Link href="/spare-parts" className="hover:underline">Spare Parts</Link>
        {product.category.parent && <> / <Link href={`/spare-parts?category=${product.category.parent.slug}`} className="hover:underline">{product.category.parent.name}</Link></>}
        <> / <Link href={`/spare-parts?category=${product.category.slug}`} className="hover:underline">{product.category.name}</Link></>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <Gallery images={product.images.map((i) => ({ url: i.url, alt: i.alt || product.title }))} title={product.title} />
            <div className="border-t border-ink-100 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-ink-900 sm:text-2xl">{product.title}</h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1"><Eye size={13} /> {product.views} views</span>
                    <span>· Posted {timeAgo(product.createdAt)}</span>
                    {urgent && <Badge tone="red">URGENT SALE</Badge>}
                    {product.status === "SOLD" && <Badge tone="dark">SOLD</Badge>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold text-ink-900">{price}</div>
                  {product.priceType === "NEGOTIABLE" && <p className="text-xs text-ink-500">Negotiable</p>}
                  {product.expiresAt && <p className="text-xs text-ink-400">Expires {formatDate(product.expiresAt)}</p>}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <Spec icon={Box} label="Condition" value={conditionLabel(product.condition)} />
                <Spec icon={ShieldCheck} label="Type" value={originLabel(product.partOrigin)} />
                <Spec icon={PackageCheck} label="Stock" value={product.stockQty > 0 ? `${product.stockQty} available` : "Out of stock"} />
                <Spec icon={MapPin} label="Location" value={product.town?.name || "Zambia"} />
              </div>

              {(product.brand || product.partNumber || product.oemNumber || product.altPartNumbers) && (
                <div className="mt-4 rounded-lg border border-ink-100 bg-ink-50 p-3.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Part identification</h2>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    {product.brand && <div><span className="text-ink-500">Brand: </span><span className="font-medium">{product.brand}</span></div>}
                    {product.partNumber && <div><span className="text-ink-500">Part No: </span><span className="font-medium">{product.partNumber}</span></div>}
                    {product.oemNumber && <div><span className="text-ink-500">OEM No: </span><span className="font-medium">{product.oemNumber}</span></div>}
                    {product.altPartNumbers && <div className="col-span-2"><span className="text-ink-500">Alt numbers: </span><span className="font-medium">{product.altPartNumbers}</span></div>}
                  </div>
                </div>
              )}

              {(product.make || product.model || product.yearFrom) && (
                <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/60 p-3.5">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blue-700"><Car size={13} /> Vehicle compatibility</h2>
                  <p className="mt-2 text-sm text-ink-700">
                    {product.make?.name} {product.model?.name}
                    {product.yearFrom ? ` · ${product.yearFrom}${product.yearTo && product.yearTo !== product.yearFrom ? `-${product.yearTo}` : "+"}` : ""}
                  </p>
                  {product.compatibilities.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm text-ink-600">
                      {product.compatibilities.slice(0, 6).map((c) => (
                        <li key={c.id} className="flex items-center gap-1.5">
                          <CheckCircle2 size={13} className="text-green-600" />
                          {c.make?.name} {c.model?.name} {c.yearFrom ? `(${c.yearFrom}-${c.yearTo || "present"})` : ""} {c.note || ""}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-xs text-ink-400">
                    Always confirm with the part or OEM number above — make/model alone does not guarantee fitment.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <h2 className="text-sm font-semibold text-ink-900">Description</h2>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-600">{product.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-600">
                <span className="inline-flex items-center gap-1.5"><Truck size={15} className="text-ink-400" /> Delivery: {product.deliveryAvailable ? `Available${product.deliveryNote ? ` - ${product.deliveryNote}` : ""}` : "Not offered"}</span>
                <span className="inline-flex items-center gap-1.5"><MapPin size={15} className="text-ink-400" /> Collection: {product.collectionAvailable ? "Available" : "Not offered"}</span>
              </div>
            </div>
          </Card>

          {similar.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Similar parts</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {similar.map((p) => <ListingCard key={p.id} product={p} favouriteIds={favIds} />)}
              </div>
            </section>
          )}

          {fromSeller.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">More from {product.seller?.businessName || product.yard?.name}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {fromSeller.map((p) => <ListingCard key={p.id} product={p} favouriteIds={favIds} />)}
              </div>
            </section>
          )}

          {reviews.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Seller reviews</h2>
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
            <div className="flex items-center gap-3">
              <BusinessAvatar
                name={product.seller?.businessName || product.yard?.name || "S"}
                logoUrl={product.seller?.logoUrl || product.yard?.logoUrl}
                className="h-12 w-12 text-lg rounded-xl bg-ink-900 text-brand-400"
              />
              <div>
                <Link href={product.seller ? `/store/${product.seller.slug}` : `/breaking-yards/${product.yard?.slug}`} className="font-semibold text-ink-900 hover:text-brand-700">
                  {product.seller?.businessName || product.yard?.name || "Private seller"}
                </Link>
                <p className="text-xs text-ink-500">
                  {product.seller?.town?.name || product.yard?.town?.name}
                  {product.seller ? ` · ${product.seller.kind === "INDIVIDUAL" ? "Individual seller" : product.seller.kind === "DEALER" ? "Premium dealer" : "Spare parts shop"}` : " · Breaking yard"}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Stars rating={product.seller?.ratingAvg || product.yard?.ratingAvg || 0} count={product.seller?.ratingCount ?? product.yard?.ratingCount ?? 0} />
              {(product.seller?.isVerified || product.yard?.isVerified) && <VerifiedBadge />}
            </div>

            {!isOwner && product.status === "ACTIVE" && sellerUser && (
              <div className="mt-4 space-y-2">
                <ContactSeller productId={product.id} sellerUserId={sellerUser.id} title={product.title} />
                <div className="grid grid-cols-2 gap-2">
                  <OfferForm productId={product.id} price={product.price} />
                  <ButtonLink href={`/request-a-part?part=${encodeURIComponent(product.title)}`} variant="outline">Request a quote</ButtonLink>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <FavouriteButton productId={product.id} initial={favIds.includes(product.id)} />
                  <ReportButton targetType="LISTING" targetId={product.id} />
                </div>
                {product.seller?.phone && (
                  <WhatsAppButton phone={product.seller.phone} message={`Hello, I am interested in "${product.title}" listed on Autoparts.co.zm`} />
                )}
              </div>
            )}
            {isOwner && (
              <ButtonLink href="/dashboard/listings" variant="outline" className="mt-4 w-full">Manage this listing</ButtonLink>
            )}
            <div className="mt-2">
              <ShareButton title={product.title} url={`/listing/${product.slug}`} />
            </div>
            {product.status !== "ACTIVE" && (
              <p className="mt-4 rounded-lg bg-ink-100 px-3 py-2 text-center text-sm text-ink-600">
                This listing is {product.status === "SOLD" ? "sold" : "no longer active"}.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-900">Safety tips</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-500">
              <li>• Verify the part number matches your vehicle.</li>
              <li>• Meet at the seller&apos;s premises where possible.</li>
              <li>• Inspect before you pay; get a receipt.</li>
              <li>• Keep payments and messages on-platform where possible.</li>
            </ul>
          </Card>

          <AdSlot placement="PRODUCT_PAGE" heightClass="h-[92px]" />
        </div>
      </div>

      {/* Native-app sticky action bar (mobile only) */}
      {!isOwner && product.status === "ACTIVE" && sellerUser && (
        <MobileListingBar
          productId={product.id}
          sellerUserId={sellerUser.id}
          title={product.title}
          price={product.price}
        />
      )}
    </div>
  );
}

function Spec({ icon: Icon, label, value }: { icon: typeof Box; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-ink-100 p-3">
      <div className="flex items-center gap-1.5 text-xs text-ink-400"><Icon size={13} /> {label}</div>
      <p className="mt-1 font-medium text-ink-800">{value}</p>
    </div>
  );
}
