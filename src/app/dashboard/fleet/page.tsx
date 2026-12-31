import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, StatusBadge, Stars, Badge } from "@/components/ui";
import { FleetRequestForm } from "./fleet-request-form";
import { fleetRequestAction } from "@/app/actions/business";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Fleet requests" };

export default async function FleetDashboardPage() {
  const user = await getCurrentUser();
  if (!user || !["FLEET"].includes(user.role)) {
    return <EmptyState title="Fleet account required" description="Register a fleet/company account to post bulk parts and maintenance requests." />;
  }

  const [towns, requests] = await Promise.all([
    prisma.town.findMany({ where: { isMajor: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.partsRequest.findMany({
      where: { buyerId: user.id, type: "FLEET" },
      orderBy: { createdAt: "desc" },
      include: {
        town: { select: { name: true } },
        quotations: {
          orderBy: { price: "asc" },
          include: {
            seller: { select: { businessName: true, ratingAvg: true, ratingCount: true, isVerified: true, town: { select: { name: true } } } },
            yard: { select: { name: true, ratingAvg: true, ratingCount: true, isVerified: true, town: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  async function close(fd: FormData) {
    "use server";
    await fleetRequestAction(String(fd.get("requestId")), "CLOSE");
  }
  async function fulfil(fd: FormData) {
    "use server";
    await fleetRequestAction(String(fd.get("requestId")), "FULFIL");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Fleet requests</h1>
        <p className="text-sm text-ink-500">Post bulk parts, servicing and repair requests. Competing suppliers quote - you compare and award.</p>
      </div>

      <Card className="p-5"><FleetRequestForm towns={towns} /></Card>

      {requests.length === 0 && (
        <EmptyState title="No fleet requests yet" description="Post your first bulk request above - standing supply arrangements welcome." />
      )}

      {requests.map((r) => (
        <Card key={r.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-ink-900">{r.title}</h2>
              <p className="text-xs text-ink-400">{r.ref} · {r.town?.name || "Zambia"} · {r.createdAt.toDateString()}{r.budgetMax ? ` · budget ${formatKwacha(r.budgetMax)}` : ""}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={r.status} />
              {r.status === "OPEN" && (
                <>
                  <form action={fulfil}><input type="hidden" name="requestId" value={r.id} /><button className="btn-outline btn-sm">Awarded</button></form>
                  <form action={close}><input type="hidden" name="requestId" value={r.id} /><button className="btn-ghost btn-sm">Close</button></form>
                </>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-ink-600">{r.description}</p>

          {r.quotations.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
                    <th className="py-2 pr-3 font-medium">Supplier</th>
                    <th className="py-2 pr-3 font-medium">Price</th>
                    <th className="py-2 pr-3 font-medium">Lead time</th>
                    <th className="py-2 pr-3 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {r.quotations.map((q) => {
                    const sname = q.seller?.businessName ?? q.yard?.name ?? "supplier";
                    return (
                      <tr key={q.id} className="border-b border-ink-100 last:border-0">
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-ink-800">{sname}</p>
                          <p className="text-xs text-ink-400">{q.seller?.town?.name || q.yard?.town?.name}</p>
                          {q.seller && <Stars rating={q.seller.ratingAvg} count={q.seller.ratingCount} size={11} />}
                          {(q.seller?.isVerified || q.yard?.isVerified) && <Badge tone="blue" className="mt-1">Verified</Badge>}
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{formatKwacha(q.price)}</td>
                        <td className="py-2.5 pr-3">{q.leadTimeDays ? `${q.leadTimeDays}d` : "-"}</td>
                        <td className="py-2.5 pr-3 text-ink-500">{q.note || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
