import { prisma } from "@/lib/db";
import { Card, StatusBadge } from "@/components/ui";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Admin - Bookings" };

export default async function AdminBookingsPage() {
  const [bookings, commissions] = await Promise.all([
    prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        customer: { select: { name: true } },
        category: { select: { name: true } },
        mechanic: { select: { displayName: true } },
        garage: { select: { name: true } },
      },
    }),
    prisma.commission.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Bookings</h1>
        <p className="text-sm text-ink-500">Service bookings across the platform. Commissions are recorded on completion and collected via Payments.</p>
      </div>

      <div className="space-y-3">
        {bookings.map((b) => (
          <Card key={b.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink-900">{b.category.name}</p>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-1 text-xs text-ink-400">
                  {b.ref} · customer {b.customer.name} · provider {b.mechanic?.displayName || b.garage?.name} · created {b.createdAt.toDateString()}
                </p>
              </div>
              <div className="text-right text-sm">
                {b.quotedAmount && <p className="font-semibold">Quote {formatKwacha(b.quotedAmount)}</p>}
                {b.finalAmount && <p className="text-ink-500">Final {formatKwacha(b.finalAmount)}</p>}
                {b.commissionAmount && <p className="text-xs text-amber-700">Commission {formatKwacha(b.commissionAmount)} ({b.commissionPct}%)</p>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div>
        <h2 className="text-lg font-semibold text-ink-900">Commission ledger</h2>
        <div className="mt-3 overflow-x-auto card p-0">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
                <th className="p-3 font-medium">Booking</th>
                <th className="p-3 font-medium">Amount</th>
                <th className="p-3 font-medium">Rate</th>
                <th className="p-3 font-medium">Status</th>
                <th className="p-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {commissions.map((c) => (
                <tr key={c.id} className="border-b border-ink-100 last:border-0">
                  <td className="p-3 font-mono text-xs">{c.bookingId.slice(0, 10)}…</td>
                  <td className="p-3 font-semibold">{formatKwacha(c.amount)}</td>
                  <td className="p-3">{c.pct}%</td>
                  <td className="p-3"><StatusBadge status={c.status} /></td>
                  <td className="p-3 text-ink-400">{c.createdAt.toDateString()}</td>
                </tr>
              ))}
              {commissions.length === 0 && <tr><td colSpan={5} className="p-3 text-ink-400">No commissions recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
