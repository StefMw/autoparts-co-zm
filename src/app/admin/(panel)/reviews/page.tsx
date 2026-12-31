import { prisma } from "@/lib/db";
import { Card, Stars, Badge } from "@/components/ui";
import { AdminActionButtons } from "../admin-ui";

export const metadata = { title: "Admin - Reviews & reports" };

export default async function AdminReviewsPage() {
  const [reviews, reports] = await Promise.all([
    prisma.review.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { author: { select: { name: true } } } }),
    prisma.report.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 25 }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Reviews &amp; reports</h1>
        <p className="text-sm text-ink-500">Moderate fake reviews and handle user reports of scams, fraud and abuse.</p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Reports ({reports.filter((r) => r.status === "OPEN").length} open)</h2>
        <div className="mt-3 space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-lg border border-ink-100 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="gray">{r.targetType.toLowerCase()}</Badge>
                    <Badge tone={r.status === "OPEN" ? "amber" : "green"}>{r.status.toLowerCase()}</Badge>
                    <p className="text-sm font-medium text-ink-900">{r.reason.replace(/_/g, " ").toLowerCase()}</p>
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    Reported by user {r.reporterId ? r.reporterId.slice(0, 8) + "…" : "anonymous"} · {r.createdAt.toDateString()} · target {r.targetType}:{r.targetId.slice(0, 12)}…
                  </p>
                  {r.details && <p className="mt-1 text-sm text-ink-600">{r.details}</p>}
                  {r.resolutionNote && <p className="mt-1 text-xs text-green-700">Resolved: {r.resolutionNote}</p>}
                </div>
                {r.status === "OPEN" && (
                  <AdminActionButtons
                    actions={[
                      { label: "Resolve", kind: "report", args: [r.id, "RESOLVE", "Action taken by trust team"] },
                      { label: "Dismiss", kind: "report", args: [r.id, "DISMISS", "No violation found"], tone: "ghost" },
                    ]}
                  />
                )}
              </div>
            </div>
          ))}
          {reports.length === 0 && <p className="text-sm text-ink-400">No reports - the marketplace is quiet.</p>}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Latest reviews</h2>
        <div className="mt-3 space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-lg border border-ink-100 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Stars rating={r.rating} />
                    <Badge tone={r.status === "PUBLISHED" ? "green" : "gray"}>{r.status.toLowerCase()}</Badge>
                    {r.verifiedBooking && <Badge tone="blue">verified booking</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-ink-400">{r.author.name} · {r.createdAt.toDateString()} · {r.targetType.toLowerCase()}</p>
                  <p className="mt-1 text-sm text-ink-600">{r.body}</p>
                </div>
                <AdminActionButtons
                  actions={
                    r.status === "PUBLISHED"
                      ? [
                          { label: "Hide", kind: "review", args: [r.id, "HIDE"] },
                          { label: "Delete", kind: "review", args: [r.id, "DELETE"], tone: "danger", confirmText: "Delete this review?" },
                        ]
                      : [{ label: "Publish", kind: "review", args: [r.id, "PUBLISH"] }, { label: "Delete", kind: "review", args: [r.id, "DELETE"], tone: "danger" }]
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
