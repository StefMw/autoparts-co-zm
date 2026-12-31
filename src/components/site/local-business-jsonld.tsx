import { siteUrl } from "@/lib/site";

/**
 * LocalBusiness JSON-LD for business profile pages (yards, mechanics,
 * garages). Boosts local SEO - Google rich results for "breaking yard
 * Lusaka" style searches.
 */
export function LocalBusinessJsonLd({
  type,
  name,
  path,
  description,
  image,
  telephone,
  addressText,
  townName,
  provinceName,
  ratingAvg,
  ratingCount,
}: {
  type: "AutoPartsStore" | "AutoRepair";
  name: string;
  path: string;
  description?: string | null;
  image?: string | null;
  telephone?: string | null;
  addressText?: string | null;
  townName?: string | null;
  provinceName?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number | null;
}) {
  const base = siteUrl();
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": type,
    name,
    url: `${base}${path}`,
    ...(description ? { description } : {}),
    ...(image ? { image: image.startsWith("http") ? image : `${base}${image}` } : {}),
    ...(telephone ? { telephone } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: addressText || undefined,
      addressLocality: townName || "Zambia",
      addressCountry: "ZM",
      addressRegion: provinceName || undefined,
    },
    areaServed: "ZM",
  };
  if (ratingAvg != null && ratingCount != null && ratingCount > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: ratingAvg.toFixed(1),
      reviewCount: ratingCount,
    };
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
