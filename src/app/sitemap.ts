import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://autoparts.co.zm";

  const [products, categories, makes, cms, articles, provinces, yards, mechanics, garages, stores] = await Promise.all([
    prisma.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, updatedAt: true } }),
    prisma.category.findMany({ where: { active: true }, select: { slug: true } }),
    prisma.vehicleMake.findMany({ where: { active: true }, select: { slug: true } }),
    prisma.cmsPage.findMany({ select: { slug: true, updatedAt: true } }),
    prisma.blogArticle.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, publishedAt: true } }),
    prisma.province.findMany({ select: { name: true } }),
    prisma.breakingYardProfile.findMany({ select: { slug: true, updatedAt: true } }),
    prisma.mechanicProfile.findMany({ select: { slug: true, updatedAt: true } }),
    prisma.garageProfile.findMany({ select: { slug: true, updatedAt: true } }),
    prisma.sellerProfile.findMany({ where: { storeEnabled: true }, select: { slug: true, updatedAt: true } }),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/spare-parts`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/request-a-part`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/breaking-yards`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/mechanics`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/garages`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/fleet`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/directory`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/pricing`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.6 },
    ...provinces.map((p) => ({ url: `${base}/spare-parts?province=${encodeURIComponent(p.name)}`, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];

  return [
    ...staticPages,
    ...products.map((p) => ({ url: `${base}/listing/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ...categories.map((c) => ({ url: `${base}/spare-parts?category=${c.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...makes.map((m) => ({ url: `${base}/spare-parts/${m.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...stores.map((s) => ({ url: `${base}/store/${s.slug}`, lastModified: s.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...yards.map((y) => ({ url: `${base}/breaking-yards/${y.slug}`, lastModified: y.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...mechanics.map((m) => ({ url: `${base}/mechanics/${m.slug}`, lastModified: m.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...garages.map((g) => ({ url: `${base}/garages/${g.slug}`, lastModified: g.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...cms.map((p) => ({ url: `${base}/p/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.4 })),
    ...articles.map((a) => ({ url: `${base}/blog/${a.slug}`, lastModified: a.publishedAt || undefined, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
