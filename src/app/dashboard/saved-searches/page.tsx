import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge } from "@/components/ui";
import { deleteSavedSearchAction } from "@/app/actions/billing";

export const metadata = { title: "Saved searches" };

export default async function SavedSearchesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const searches = await prisma.savedSearch.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  async function remove(fd: FormData) {
    "use server";
    await deleteSavedSearchAction(String(fd.get("searchId")));
  }

  function describe(json: string): string {
    try {
      const q = JSON.parse(json) as Record<string, string>;
      const parts: string[] = [];
      if (q.q) parts.push(`"${q.q}"`);
      if (q.category) parts.push(`category: ${q.category}`);
      if (q.make) parts.push(`make: ${q.make}`);
      if (q.model) parts.push(`model: ${q.model}`);
      if (q.town) parts.push(`town: ${q.town}`);
      if (q.minPrice) parts.push(`min K${q.minPrice}`);
      if (q.maxPrice) parts.push(`max K${q.maxPrice}`);
      return parts.join(" · ") || "all listings";
    } catch {
      return "custom search";
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Saved searches</h1>
        <p className="text-sm text-ink-500">
          Run a search with filters on any results page and press &quot;Save this search&quot; - we alert you when matching parts are posted.
        </p>
      </div>

      {searches.length === 0 && (
        <EmptyState title="No saved searches" description="Save the searches you run often - e.g. Hilux 2016 brake pads in Lusaka." />
      )}

      <div className="space-y-2">
        {searches.map((s) => (
          <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-semibold text-ink-900">{s.name}</p>
              <p className="text-xs text-ink-400">{describe(s.queryJson)}</p>
            </div>
            <div className="flex items-center gap-2">
              {s.alerts && <Badge tone="brand">Alerts on</Badge>}
              <a href={`/spare-parts?${queryToSearchString(s.queryJson)}`} className="btn-outline btn-sm">Run search</a>
              <form action={remove}>
                <input type="hidden" name="searchId" value={s.id} />
                <button className="btn-ghost btn-sm text-red-600">Delete</button>
              </form>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function queryToSearchString(json: string): string {
  try {
    const q = JSON.parse(json) as Record<string, string>;
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) if (v) params.set(k, String(v));
    return params.toString();
  } catch {
    return "";
  }
}
