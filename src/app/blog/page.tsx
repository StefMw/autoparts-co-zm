import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";

export const metadata: Metadata = {
  title: "Guides & advice - spare parts, maintenance and buying tips",
  description: "Practical automotive guides for Zambian drivers: genuine vs aftermarket parts, buying used engines, fleet maintenance costs and more.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage() {
  const articles = await prisma.blogArticle.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">Guides &amp; advice</h1>
      <p className="mt-2 text-ink-500">Practical automotive knowledge for Zambian drivers and businesses.</p>

      <div className="mt-8 space-y-4">
        {articles.map((a) => (
          <Link key={a.id} href={`/blog/${a.slug}`} className="card-hover block p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
              {a.publishedAt && <span>{a.publishedAt.toDateString()}</span>}
              {a.excerpt && <Badge tone="brand">Guide</Badge>}
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-ink-900">{a.title}</h2>
            {a.excerpt && <p className="mt-1 text-sm leading-relaxed text-ink-500">{a.excerpt}</p>}
            <span className="mt-3 inline-block text-sm font-medium text-brand-700">Read the guide →</span>
          </Link>
        ))}
      </div>

      {articles.length === 0 && <Card className="p-8 text-center text-sm text-ink-500">No guides published yet. Check back soon.</Card>}
    </div>
  );
}
