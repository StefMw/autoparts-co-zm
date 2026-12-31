import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await prisma.cmsPage.findUnique({ where: { slug } });
  if (!page) return { title: "Page not found" };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDesc || undefined,
    alternates: { canonical: `/p/${page.slug}` },
  };
}

export default async function CmsPagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await prisma.cmsPage.findUnique({ where: { slug } });
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">{page.title}</h1>
      <Card className="mt-6 p-6 sm:p-8">
        <div className="space-y-4 text-[15px] leading-relaxed text-ink-700">
          {page.body.split("\n\n").map((para, i) => (
            <p key={i} className="whitespace-pre-line">{para}</p>
          ))}
        </div>
        <p className="mt-8 border-t border-ink-100 pt-4 text-xs text-ink-400">Last updated {page.updatedAt.toDateString()}</p>
      </Card>
    </div>
  );
}
