// Search query building for products (SQLite-friendly).
// Architecture note: the interface is designed so this module can later
// delegate to Meilisearch/Typesense without changing call sites.
import "server-only";
import { prisma } from "./db";
import type { Prisma } from "@prisma/client";
import { jsonParse } from "./utils";

export interface ProductSearchParams {
  q?: string;
  category?: string; // category slug or id
  make?: string;
  model?: string;
  year?: number;
  minPrice?: number;
  maxPrice?: number;
  condition?: string[];
  origin?: string[]; // GENUINE_OEM / AFTERMARKET
  province?: string;
  district?: string;
  town?: string;
  sellerKind?: string[];
  verified?: boolean;
  delivery?: boolean;
  sort?: "relevance" | "newest" | "price_asc" | "price_desc" | "popular";
  page?: number;
  perPage?: number;
  featuredFirst?: boolean;
}

export type SearchProduct = Prisma.ProductGetPayload<{
  include: {
    images: true;
    seller: { select: { businessName: true; slug: true; isVerified: true; kind: true; ratingAvg: true } };
    yard: { select: { name: true; slug: true; isVerified: true; ratingAvg: true } };
    category: { select: { name: true; slug: true } };
    town: { select: { name: true } };
    make: { select: { name: true } };
    model: { select: { name: true } };
  };
}>;

export interface ProductSearchResult {
  items: SearchProduct[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}

async function resolveCategory(slugOrId: string): Promise<{ id: string; childIds: string[] } | null> {
  const cat = await prisma.category.findFirst({
    where: { OR: [{ slug: slugOrId }, { id: slugOrId }], active: true },
    include: { children: true },
  });
  if (!cat) return null;
  return { id: cat.id, childIds: cat.children.map((c) => c.id) };
}

export async function searchProducts(params: ProductSearchParams) {
  const page = Math.max(1, params.page || 1);
  const perPage = Math.min(48, params.perPage || 12);

  const and: Prisma.ProductWhereInput[] = [];
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    AND: and,
  };

  if (params.q) {
    const q = params.q.trim();
    // Admin-managed synonyms expand the free-text query (e.g. "bonnet" ->
    // "hood") so shoppers find parts regardless of terminology.
    let terms: string[] = [q];
    try {
      const syn = await prisma.searchSynonym.findUnique({ where: { term: q.toLowerCase() } });
      if (syn?.mapsTo) terms = terms.concat(syn.mapsTo.split(",").map((t) => t.trim()).filter(Boolean));
    } catch {
      /* synonym lookup is best-effort */
    }
    and.push({
      OR: terms.flatMap((term) => [
        { title: { contains: term } },
        { description: { contains: term } },
        { partNumber: { contains: q } },
        { oemNumber: { contains: q } },
        { altPartNumbers: { contains: q } },
        { brand: { contains: q } },
        { make: { name: { contains: q } } },
        { model: { name: { contains: q } } },
        { category: { name: { contains: q } } },
        { seller: { businessName: { contains: q } } },
        { yard: { name: { contains: term } } },
        { town: { name: { contains: term } } },
      ]),
    });
  }

  if (params.category) {
    const cat = await resolveCategory(params.category);
    if (cat) {
      where.categoryId = { in: [cat.id, ...cat.childIds] };
    }
  }
  if (params.make) {
    where.make = { OR: [{ slug: params.make }, { id: params.make }] };
  }
  if (params.model) {
    where.model = { OR: [{ slug: params.model }, { id: params.model }] };
  }
  if (params.year) {
    // compatibility: listing year window covers the requested year
    where.OR = [
      { AND: [{ yearFrom: { lte: params.year } }, { yearTo: { gte: params.year } }] },
      { AND: [{ yearFrom: null }, { yearTo: null }] },
    ];
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.price = {};
    if (params.minPrice !== undefined) where.price.gte = params.minPrice;
    if (params.maxPrice !== undefined) where.price.lte = params.maxPrice;
  }
  if (params.condition?.length) {
    where.condition = { in: params.condition as never[] };
  }
  if (params.origin?.length) {
    where.partOrigin = { in: params.origin as never[] };
  }
  if (params.province) where.province = { name: { contains: params.province } };
  if (params.district) where.district = { name: { contains: params.district } };
  if (params.town) where.town = { OR: [{ name: { contains: params.town } }, { aliases: { contains: params.town } }] };
  if (params.sellerKind?.length) where.sellerKind = { in: params.sellerKind as never[] };
  if (params.verified) {
    and.push({
      OR: [{ seller: { isVerified: true } }, { yard: { isVerified: true } }],
    });
  }
  if (params.delivery) where.deliveryAvailable = true;

  const orderBy: Prisma.ProductOrderByWithRelationInput[] = [];
  if (params.featuredFirst !== false) {
    orderBy.push({ featuredUntil: "desc" });
  }
  switch (params.sort) {
    case "newest": orderBy.push({ createdAt: "desc" }); break;
    case "price_asc": orderBy.push({ price: "asc" }); break;
    case "price_desc": orderBy.push({ price: "desc" }); break;
    case "popular": orderBy.push({ views: "desc" }); break;
    default: orderBy.push({ createdAt: "desc" });
  }
  orderBy.push({ id: "asc" }); // stable pagination

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        seller: { select: { businessName: true, slug: true, isVerified: true, kind: true, ratingAvg: true } },
        yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } },
        category: { select: { name: true, slug: true } },
        town: { select: { name: true } },
        make: { select: { name: true } },
        model: { select: { name: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function logSearch(q: string, results: number, userId?: string): Promise<void> {
  if (!q.trim()) return;
  await prisma.searchLog.create({ data: { q: q.trim().slice(0, 120), results, userId } });
}

export async function popularSearches(limit = 8): Promise<string[]> {
  const rows = await prisma.searchLog.groupBy({
    by: ["q"],
    _count: { q: true },
    orderBy: { _count: { q: "desc" } },
    take: limit,
  });
  return rows.map((r) => r.q);
}

/** Simple autocomplete across products, categories, makes and towns. */
export async function suggest(q: string): Promise<{ type: string; label: string; href: string }[]> {
  const term = q.trim();
  if (!term) return [];
  const [products, cats, makes, towns] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE", title: { contains: term } },
      take: 5,
      select: { slug: true, title: true },
    }),
    prisma.category.findMany({
      where: { active: true, name: { contains: term } },
      take: 3,
      select: { slug: true, name: true, parent: { select: { slug: true } } },
    }),
    prisma.vehicleMake.findMany({
      where: { active: true, OR: [{ name: { contains: term } }, { aliases: { contains: term } }] },
      take: 3,
      select: { slug: true, name: true },
    }),
    prisma.town.findMany({
      where: { OR: [{ name: { contains: term } }, { aliases: { contains: term } }] },
      take: 3,
      select: { name: true },
    }),
  ]);
  const out: { type: string; label: string; href: string }[] = [];
  for (const p of products) out.push({ type: "Part", label: p.title, href: `/listing/${p.slug}` });
  for (const c of cats) out.push({ type: "Category", label: c.name, href: `/spare-parts?category=${c.slug}` });
  for (const m of makes) out.push({ type: "Make", label: `${m.name} parts`, href: `/spare-parts/${m.slug}` });
  for (const t of towns) out.push({ type: "Location", label: `Parts in ${t.name}`, href: `/spare-parts?town=${encodeURIComponent(t.name)}` });
  return out;
}
