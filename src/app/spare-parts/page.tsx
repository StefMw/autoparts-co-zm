import type { Metadata } from "next";
import { searchProducts, logSearch } from "@/lib/search";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { SearchFilters, ActiveFilterChips, type FilterValues } from "@/components/site/search-filters";
import { SortSelect } from "@/components/site/sort-select";
import { FiltersSheet } from "@/components/site/filters-sheet";
import { ListingCard } from "@/components/site/listing-card";
import { AdSlot } from "@/components/site/ad-slot";
import { Pagination, EmptyState } from "@/components/ui";
import { SearchX } from "lucide-react";
import { SaveSearchButton } from "./save-search-button";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Spare Parts for Sale in Zambia - Genuine, Aftermarket & Used",
  description:
    "Search thousands of spare parts across Zambia: engine parts, brakes, suspension, electricals, tyres, batteries and more from verified shops and breaking yards.",
  alternates: { canonical: "/spare-parts" },
};

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SparePartsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const arr = (k: string): string[] | undefined => {
    const v = sp[k];
    if (!v) return undefined;
    return Array.isArray(v) ? v : [v];
  };
  const one = (k: string): string | undefined => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const values: FilterValues = {
    q: one("q"),
    category: one("category"),
    make: one("make"),
    year: one("year"),
    minPrice: one("minPrice"),
    maxPrice: one("maxPrice"),
    condition: arr("condition"),
    origin: arr("origin"),
    province: one("province"),
    town: one("town"),
    sellerKind: arr("sellerKind"),
    verified: one("verified"),
    delivery: one("delivery"),
    sort: one("sort"),
  };

  const result = await searchProducts({
    q: values.q,
    category: values.category,
    make: values.make,
    year: values.year ? Number(values.year) : undefined,
    minPrice: values.minPrice ? Number(values.minPrice) : undefined,
    maxPrice: values.maxPrice ? Number(values.maxPrice) : undefined,
    condition: values.condition,
    origin: values.origin,
    province: values.province,
    town: values.town,
    sellerKind: values.sellerKind,
    verified: values.verified === "1",
    delivery: values.delivery === "1",
    sort: (values.sort as never) || "newest",
    page: Number(one("page") || 1),
    perPage: 12,
  });

  const user = await getCurrentUser();
  const favIds = await favouriteProductIds(user?.id);
  await logSearch(values.q || "", result.total, user?.id);

  // Count active filters for the mobile "Filters" badge
  const activeFilterCount =
    (values.q ? 1 : 0) +
    (values.category ? 1 : 0) +
    (values.make ? 1 : 0) +
    (values.year ? 1 : 0) +
    (values.minPrice ? 1 : 0) +
    (values.maxPrice ? 1 : 0) +
    (values.condition?.length ? 1 : 0) +
    (values.origin?.length ? 1 : 0) +
    (values.province ? 1 : 0) +
    (values.town ? 1 : 0) +
    (values.sellerKind?.length ? 1 : 0) +
    (values.verified ? 1 : 0) +
    (values.delivery ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="text-xs text-ink-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:underline">Home</Link> <span>/</span> <span className="text-ink-800">Spare Parts</span>
      </nav>
      <div className="mt-3">
        <h1 className="text-2xl font-bold">
          {values.q ? `Results for "${values.q}"` : values.category ? `Spare parts: ${values.category.replaceAll("-", " ")}` : "All spare parts"}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {result.total.toLocaleString()} listing{result.total === 1 ? "" : "s"} found
          {values.province ? ` in ${values.province}` : " across Zambia"}
        </p>
      </div>

      {/* App-style toolbar: sort + filters (mobile/tablet). Desktop keeps the sidebar. */}
      <div className="mt-3 flex items-center gap-2 lg:hidden">
        <SortSelect values={values as Record<string, string | string[] | undefined>} />
        <FiltersSheet activeCount={activeFilterCount}>
          <SearchFilters values={values} />
        </FiltersSheet>
        {user && (
          <span className="ml-auto">
            <SaveSearchButton
              query={Object.fromEntries(
                Object.entries(values).filter(([, v]) => v && (!Array.isArray(v) || v.length > 0)).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v)])
              )}
            />
          </span>
        )}
      </div>

      {user && (
        <div className="mt-3 hidden lg:block">
          <SaveSearchButton
            query={Object.fromEntries(
              Object.entries(values).filter(([, v]) => v && (!Array.isArray(v) || v.length > 0)).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v)])
            )}
          />
        </div>
      )}

      <div className="mt-4"><ActiveFilterChips values={values} /></div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="hidden lg:sticky lg:top-36 lg:block lg:self-start">
          <SearchFilters values={values} />
        </div>
        <div>
          <AdSlot placement="SEARCH_RESULTS" className="mb-4" heightClass="h-[88px]" />
          {result.items.length === 0 ? (
            <EmptyState
              icon={<SearchX size={44} />}
              title="No parts matched your search"
              description="Try fewer filters, a different spelling, or submit a Request a Part and let suppliers come to you."
              action={
                <div className="flex gap-2">
                  <Link href="/spare-parts" className="btn-outline">Clear filters</Link>
                  <Link href="/request-a-part" className="btn-primary">Request this part</Link>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {result.items.map((p) => (
                <ListingCard key={p.id} product={p} favouriteIds={favIds} />
              ))}
            </div>
          )}
          <Pagination page={result.page} pages={result.pages} basePath="/spare-parts" query={values as Record<string, string | string[] | undefined>} />
        </div>
      </div>
    </div>
  );
}
