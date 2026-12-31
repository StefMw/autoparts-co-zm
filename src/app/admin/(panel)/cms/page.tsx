import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";
import { CmsEditor, ArticleEditor, SectionToggle } from "./cms-editor";

export const metadata = { title: "Admin - CMS" };

export default async function AdminCmsPage() {
  const [pages, articles, sections] = await Promise.all([
    prisma.cmsPage.findMany({ orderBy: { slug: "asc" } }),
    prisma.blogArticle.findMany({ orderBy: { id: "asc" } }),
    prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">CMS &amp; content</h1>
        <p className="text-sm text-ink-500">Legal pages, guides and homepage sections - all editable without deployments.</p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Homepage sections</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <SectionToggle key={s.id} section={{ id: s.id, title: s.title, enabled: s.enabled }} />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Legal & info pages</h2>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {pages.map((p) => (
            <CmsEditor key={p.id} page={{ id: p.id, slug: p.slug, title: p.title, body: p.body }} />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Guides / blog</h2>
        <div className="mt-3 space-y-3">
          <ArticleEditor />
          {articles.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 p-3">
              <div>
                <p className="text-sm font-semibold text-ink-900">{a.title}</p>
                <p className="text-xs text-ink-400">/blog/{a.slug} · {a.views} views</p>
              </div>
              <Badge tone={a.status === "PUBLISHED" ? "green" : "amber"}>{a.status.toLowerCase()}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
