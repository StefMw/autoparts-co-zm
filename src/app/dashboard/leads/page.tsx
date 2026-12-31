import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { leadBalance } from "@/lib/fulfil";
import { Card, Stat, EmptyState, Badge } from "@/components/ui";
import { BuyButton } from "../billing/buy-button";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Lead credits" };

export default async function LeadsPage() {
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Business account required" />;
  }
  const [balance, packages, transactions, plan] = await Promise.all([
    leadBalance(user.id),
    prisma.leadPackage.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.leadTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.subscription.findFirst({
      where: { userId: user.id, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } },
      include: { plan: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Lead credits</h1>
        <p className="text-sm text-ink-500">Lead credits let you respond to parts requests beyond your plan&apos;s free monthly quota - premium access to the parts-finder network.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Current balance" value={balance} icon={<Badge tone="brand">credits</Badge>} />
        <Stat label="Free quota / month" value={plan ? `${plan.plan.leadCreditsPerMonth}` : "0"} sub={plan?.plan.name} tone="blue" />
        <Stat label="Plan" value={plan?.plan.name || "Free"} tone="dark" />
      </div>

      <section>
        <h2 className="text-lg font-semibold text-ink-900">Buy credit packs</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {packages.map((p) => (
            <Card key={p.id} className="p-4">
              <p className="text-xl font-bold text-ink-900">{p.credits} credits</p>
              <p className="text-sm text-ink-500">{formatKwacha(p.price)} · {formatKwacha(p.price / p.credits)}/credit</p>
              <div className="mt-3"><BuyButton kind="LEAD_CREDITS" id={p.id} label={`Buy ${p.credits}`} /></div>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-ink-900">Transaction history</h2>
        <div className="mt-3 overflow-x-auto card p-0">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Reason</th>
                <th className="p-3 font-medium">Change</th>
                <th className="p-3 font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id} className="border-b border-ink-100 last:border-0">
                  <td className="p-3 text-ink-500">{t.createdAt.toLocaleDateString("en-ZM")}</td>
                  <td className="p-3 text-ink-700">{t.reason.replace("_", " ").toLowerCase()}{t.note ? ` - ${t.note}` : ""}</td>
                  <td className={`p-3 font-semibold ${t.delta > 0 ? "text-green-700" : "text-red-600"}`}>{t.delta > 0 ? `+${t.delta}` : t.delta}</td>
                  <td className="p-3 text-ink-600">{t.balanceAfter}</td>
                </tr>
              ))}
              {transactions.length === 0 && <tr><td colSpan={4} className="p-3 text-ink-400">No transactions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
