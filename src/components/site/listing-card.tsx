import Link from "next/link";
import { formatKwacha } from "@/lib/money";
import { Badge, Stars, conditionLabel } from "@/components/ui";
import { MapPin, Package, Truck } from "lucide-react";
import { FavouriteButton } from "./favourite-button";
import type { Product } from "@prisma/client";

interface ListingCardProps {
  product: Product & {
    images: { url: string; alt?: string | null }[];
    seller?: { businessName: string; slug: string; isVerified: boolean; ratingAvg: number } | null;
    yard?: { name: string; slug: string; isVerified: boolean; ratingAvg: number } | null;
    category?: { name: string } | null;
    town?: { name: string } | null;
    make?: { name: string } | null;
    model?: { name: string } | null;
  };
  showFavourite?: boolean;
  isDemoUser?: boolean;
  favouriteIds?: string[];
}

export function ListingCard({ product, showFavourite = true, favouriteIds = [] }: ListingCardProps) {
  const image = product.images[0]?.url || "/placeholder-part.png";
  const isUrgent = product.urgentUntil && product.urgentUntil > new Date();
  const isFeatured = product.featuredUntil && product.featuredUntil > new Date();
  const sellerName = product.seller?.businessName || product.yard?.name || "Private seller";
  const verified = product.seller?.isVerified || product.yard?.isVerified;

  return (
    <div className="card-hover group relative flex flex-col overflow-hidden">
      <Link href={`/listing/${product.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-ink-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={product.images[0]?.alt || product.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
          {isUrgent && <Badge tone="red">URGENT</Badge>}
          {isFeatured && <Badge tone="dark">Featured</Badge>}
          {product.condition === "BRAND_NEW" && <Badge tone="green">New</Badge>}
        </div>
      </Link>
      {showFavourite && (
        <div className="absolute right-2 top-2">
          <FavouriteButton productId={product.id} initial={favouriteIds.includes(product.id)} compact />
        </div>
      )}
      <div className="flex flex-1 flex-col p-3.5">
        <Link href={`/listing/${product.slug}`} className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900 hover:text-brand-700">
          {product.title}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
          {product.town && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> {product.town.name}
            </span>
          )}
          <span>{conditionLabel(product.condition)}</span>
          {product.deliveryAvailable && (
            <span className="inline-flex items-center gap-1 text-green-700">
              <Truck size={12} /> Delivery
            </span>
          )}
        </div>
        <div className="mt-auto flex items-end justify-between pt-3">
          <div>
            <div className="text-lg font-bold text-ink-900">
              {formatKwacha(product.price)}
              {product.priceType === "OFFER" && <span className="ml-1 text-xs font-normal text-ink-500">or offer</span>}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="max-w-[120px] truncate text-xs text-ink-500">{sellerName}</span>
              {verified && (
                <svg width="12" height="12" viewBox="0 0 24 24" className="text-blue-600" fill="currentColor" aria-label="Verified seller">
                  <path d="M12 1l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V4h4l3-3z" />
                </svg>
              )}
              {(product.seller?.ratingAvg || product.yard?.ratingAvg) ? (
                <span className="text-xs text-amber-600">★ {(product.seller?.ratingAvg || product.yard?.ratingAvg)!.toFixed(1)}</span>
              ) : null}
            </div>
          </div>
        </div>
        {product.stockQty <= 2 && product.stockQty > 0 && (
          <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-amber-700">
            <Package size={12} /> Only {product.stockQty} left
          </p>
        )}
      </div>
    </div>
  );
}
