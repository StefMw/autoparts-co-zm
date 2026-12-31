import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await prisma.blogArticle.findUnique({ where: { slug } });
  if (!article || article.status !== "PUBLISHED") return { title: "Guide not found" };
  return {
    title: article.seoTitle || article.title,
    description: article.seoDesc || article.excerpt || undefined,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: { title: article.title, description: article.excerpt || undefined, type: "article" },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await prisma.blogArticle.findUnique({ where: { slug } });
  if (!article || article.status !== "PUBLISHED") notFound();

  const related = await prisma.blogArticle.findMany({
    where: { status: "PUBLISHED", slug: { not: slug } },
    orderBy: { publishedAt: "desc" },
    take: 3,
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.excerpt || undefined,
            datePublished: article.publishedAt?.toISOString(),
            author: { "@type": "Organization", name: "Autoparts.co.zm" },
            publisher: { "@type": "Organization", name: "Autoparts.co.zm" },
          }),
        }}
      />
      <Link href="/blog" className="text-sm text-brand-700 hover:underline">← All guides</Link>
      <h1 className="mt-3 text-2xl font-bold text-ink-900 sm:text-3xl">{article.title}</h1>
      {article.publishedAt && <p className="mt-2 text-sm text-ink-400">Published {article.publishedAt.toDateString()}</p>}
      <Card className="mt-6 p-6 sm:p-8">
        <div className="space-y-4 text-[15px] leading-relaxed text-ink-700">
          {article.body.split("\n\n").map((para, i) => (
            <p key={i} className="whitespace-pre-line">{para}</p>
          ))}
        </div>
      </Card>

      {related.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-bold text-ink-900">More guides</h2>
          <ul className="mt-3 space-y-2">
            {related.map((r) => (
              <li key={r.id}>
                <Link href={`/blog/${r.slug}`} className="text-sm font-medium text-brand-700 hover:underline">{r.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
