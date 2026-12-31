import { prisma } from "@/lib/db";
import { Card, Badge, StatusBadge, EmptyState } from "@/components/ui";
import { AdminActionButtons } from "../admin-ui";

export const metadata = { title: "Admin - Verification" };

export default async function AdminVerificationPage() {
  const applications = await prisma.businessVerification.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { user: { select: { name: true, email: true, phone: true, role: true } } },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Business verification</h1>
      <p className="text-sm text-ink-500">
        Review submitted documents against the business profile. Verification is a human decision - payment of the fee
        never guarantees approval. Record a note for every decision (kept in the audit trail).
      </p>

      {applications.length === 0 && <EmptyState title="No applications" description="Verification applications appear here as businesses submit them." />}

      <div className="space-y-3">
        {applications.map((v) => {
          const docs: string[] = safeArr(v.documents);
          return (
            <Card key={v.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink-900">{v.businessName}</p>
                    <Badge tone="gray">{v.badgeType.replace("_", " ")}</Badge>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    {v.user.name} · {v.user.email}{v.user.phone ? ` · ${v.user.phone}` : ""} · account role {v.user.role.replace("_", " ")} · applied {v.createdAt.toDateString()}
                  </p>
                  <p className="mt-1 text-xs text-ink-500">
                    {v.regNumber ? `Reg: ${v.regNumber} · ` : ""}{v.tpin ? `TPIN: ${v.tpin} · ` : ""}{v.nrcNumber ? `NRC: ${v.nrcNumber} · ` : ""}{v.addressText || "no address"}
                  </p>
                  {v.adminNote && <p className="mt-1 text-xs text-amber-700">Previous note: {v.adminNote}</p>}
                </div>
                {v.status !== "VERIFIED" && (
                  <AdminActionButtons
                    actions={[
                      { label: "Approve", kind: "verification", args: [v.id, "APPROVE", "Documents verified"] },
                      { label: "More info", kind: "verification", args: [v.id, "MORE_INFO", "Please submit clearer documents"], tone: "outline" },
                      { label: "Reject", kind: "verification", args: [v.id, "REJECT", "Documents could not be verified"], tone: "danger" },
                    ]}
                  />
                )}
              </div>
              {docs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {docs.map((d) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={d} href={d} target="_blank" rel="noreferrer" className="block">
                      <img src={d} alt="document" className="h-20 w-20 rounded-lg border border-ink-200 object-cover hover:ring-2 hover:ring-brand-500" />
                    </a>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function safeArr(json: string | null): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
