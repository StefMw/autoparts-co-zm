import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { searchProducts } from "@/lib/search";
import { ListingCard } from "@/components/site/listing-card";
import { Pagination, EmptyState, ButtonLink } from "@/components/ui";
import { VehicleSearchForm } from "@/components/site/vehicle-search";

// Vehicle-make landing page. Requests like /spare-parts/toyota are rewritten
// by middleware to /spare-parts/vm?make=toyota (see src/middleware.ts), so the
// URL the user sees and search engines index stays /spare-parts/<make>.
export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ make?: string; page?: string; model?: string }>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { make } = await searchParams;
  if (!make) return { title: "Make not found" };
  const m = await prisma.vehicleMake.findUnique({ where: { slug: make } });
  if (!m) return { title: "Make not found" };
  return {
    title: `${m.name} spare parts in Zambia`,
    description: `Buy ${m.name} spare parts from verified shops and breaking yards across Zambia - engine parts, body panels, electrics, tyres and more, with vehicle fitment filtering.`,
    alternates: { canonical: `/spare-parts/${m.slug}` },
  };
}

export default async function MakePage({ searchParams }: Props) {
  const { make, page: pageRaw, model } = await searchParams;
  if (!make) notFound();
  const m = await prisma.vehicleMake.findUnique({ where: { slug: make } });
  if (!m) notFound();

  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const result = await searchProducts({
    make: m.slug,
    model,
    page,
    perPage: 24,
    sort: "newest",
  });
  const user = await getCurrentUser();
  const favIds = await favouriteProductIds(user?.id);

  const models = await prisma.vehicleModel.findMany({
    where: { makeId: m.id, active: true, popular: true },
    orderBy: { name: "asc" },
    take: 18,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Spare parts", item: "/spare-parts" },
              { "@type": "ListItem", position: 2, name: m.name },
            ],
          }),
        }}
      />
      <nav className="text-sm text-ink-400" aria-label="Breadcrumb">
        <Link href="/spare-parts" className="hover:text-ink-600">Spare parts</Link> <span>/</span>{" "}
        <span className="font-medium text-ink-700">{m.name}</span>
      </nav>
      <h1 className="mt-2 text-2xl font-bold text-ink-900 sm:text-3xl">
        {m.name} spare parts in Zambia
      </h1>
      <p className="mt-2 text-ink-500">
        {result.total.toLocaleString()} listings from verified shops and breaking yards. Filter by your exact model and
        year to see parts that fit.
      </p>

      <div className="card mt-5 p-4">
        <VehicleSearchForm compact />
      </div>

      {models.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-medium text-ink-600">Popular {m.name} models:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {models.map((md) => (
              <Link key={md.id} href={`/spare-parts/${m.slug}?model=${md.slug}`} className={`chip ${model === md.slug ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
                {md.name}
              </Link>
            ))}
            <Link href={`/spare-parts/${m.slug}`} className={`chip ${!model ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700"}`}>All models</Link>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {result.items.map((p) => (
          <ListingCard key={p.id} product={p} favouriteIds={favIds} />
        ))}
      </div>

      {result.items.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title={`No ${m.name} parts listed yet`}
            description="Suppliers add stock every week - submit a Request a Part and let suppliers come to you, or check back soon."
            action={<ButtonLink href="/request-a-part">Request this part</ButtonLink>}
          />
        </div>
      )}

      <Pagination page={result.page} pages={result.pages} basePath={`/spare-parts/${m.slug}`} query={{ model }} />
    </div>
  );
}
