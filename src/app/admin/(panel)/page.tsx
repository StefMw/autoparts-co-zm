import { prisma } from "@/lib/db";
import { Card, Stat, Badge, ButtonLink } from "@/components/ui";
import { formatKwacha } from "@/lib/money";
import {
  Users, Package, SearchCheck, CalendarDays, CreditCard, Megaphone, Coins, ShieldCheck,
  TrendingUp, AlertTriangle,
} from "lucide-react";

export const metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    users, buyers, sellers, mechanics, garages, yards, fleets,
    activeListings, pendingListings, expiredListings,
    openRequests, totalRequests, bookings, pendingBookings,
    paidSubs, expiringSubs,
    completedPayments, revenueAgg, monthRevenueAgg, failedPayments, awaitingPayments,
    campaigns, pendingCampaigns,
    openReports, pendingVerifications,
    mrrAgg,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "BUYER" } }),
    prisma.user.count({ where: { role: "SELLER" } }),
    prisma.user.count({ where: { role: "MECHANIC" } }),
    prisma.user.count({ where: { role: "GARAGE" } }),
    prisma.user.count({ where: { role: "BREAKING_YARD" } }),
    prisma.user.count({ where: { role: "FLEET" } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.product.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.product.count({ where: { status: "EXPIRED" } }),
    prisma.partsRequest.count({ where: { status: "OPEN" } }),
    prisma.partsRequest.count(),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: { in: ["PENDING", "QUOTED"] } } }),
    prisma.subscription.count({ where: { status: "ACTIVE", currentPeriodEnd: { gt: now } } }),
    prisma.subscription.count({ where: { status: "ACTIVE", currentPeriodEnd: { gt: now, lt: new Date(now.getTime() + 7 * 24 * 3600_000) } } }),
    prisma.payment.count({ where: { status: "COMPLETED" } }),
    prisma.payment.aggregate({ where: { status: "COMPLETED" }, _sum: { amount: true } }),
    prisma.payment.aggregate({ where: { status: "COMPLETED", createdAt: { gte: monthStart } }, _sum: { amount: true } }),
    prisma.payment.count({ where: { status: "FAILED" } }),
    prisma.payment.count({ where: { status: "AWAITING_VERIFICATION" } }),
    prisma.adCampaign.count(),
    prisma.adCampaign.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.businessVerification.count({ where: { status: "PENDING" } }),
    prisma.payment.aggregate({
      where: { status: "COMPLETED", purpose: "SUBSCRIPTION", createdAt: { gte: new Date(now.getTime() - 30 * 24 * 3600_000) } },
      _sum: { amount: true },
    }),
  ]);

  const revenueBySource = await prisma.payment.groupBy({
    by: ["purpose"],
    where: { status: "COMPLETED" },
    _sum: { amount: true },
    _count: { amount: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Platform overview</h1>
          <p className="text-sm text-ink-500">Live business metrics across every revenue stream.</p>
        </div>
        <div className="flex gap-2">
          {pendingPaymentsNeedingReview(awaitingPayments)}
          {pendingListings > 0 && <ButtonLink href="/admin/listings?status=PENDING_APPROVAL" size="sm" variant="outline">{pendingListings} listings pending</ButtonLink>}
        </div>
      </div>

      {/* Revenue */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total revenue" value={formatKwacha(revenueAgg._sum.amount || 0)} sub={`${completedPayments} completed payments`} icon={<CreditCard size={18} />} tone="green" />
        <Stat label="Revenue this month" value={formatKwacha(monthRevenueAgg._sum.amount || 0)} sub="since 1st of month" icon={<TrendingUp size={18} />} />
        <Stat label="Subscription MRR (30d)" value={formatKwacha(mrrAgg._sum.amount || 0)} sub={`${paidSubs} active subscriptions`} icon={<Coins size={18} />} tone="blue" />
        <Stat label="Payments awaiting verification" value={awaitingPayments} sub={`${failedPayments} failed`} icon={<AlertTriangle size={18} />} tone="amber" />
      </div>

      {/* Revenue by source */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Revenue by source</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {revenueBySource.map((r) => (
            <div key={r.purpose} className="flex items-center justify-between rounded-lg border border-ink-100 p-3 text-sm">
              <span className="font-medium capitalize text-ink-700">{r.purpose.replace(/_/g, " ").toLowerCase()}</span>
              <span className="text-right">
                <b>{formatKwacha(r._sum.amount || 0)}</b>
                <span className="ml-2 text-xs text-ink-400">{r._count.amount}×</span>
              </span>
            </div>
          ))}
          {revenueBySource.length === 0 && <p className="text-sm text-ink-400">No completed payments yet.</p>}
        </div>
      </Card>

      {/* Users */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-900">Users ({users.toLocaleString()} total)</h2>
          <ButtonLink href="/admin/users" size="sm" variant="outline">Manage users</ButtonLink>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            { label: "Buyers", n: buyers },
            { label: "Sellers", n: sellers },
            { label: "Yards", n: yards },
            { label: "Mechanics", n: mechanics },
            { label: "Garages", n: garages },
            { label: "Fleet", n: fleets },
          ].map((x) => (
            <div key={x.label} className="rounded-lg bg-ink-50 p-3 text-center">
              <p className="text-lg font-bold text-ink-900">{x.n}</p>
              <p className="text-xs text-ink-400">{x.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Marketplace activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-ink-900">Marketplace</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex justify-between"><span className="text-ink-500">Active listings</span><b>{activeListings}</b></li>
            <li className="flex justify-between"><span className="text-ink-500">Pending approval</span><b>{pendingListings}</b></li>
            <li className="flex justify-between"><span className="text-ink-500">Expired</span><b>{expiredListings}</b></li>
            <li className="flex justify-between"><span className="text-ink-500">Open parts requests</span><b>{openRequests} of {totalRequests}</b></li>
            <li className="flex justify-between"><span className="text-ink-500">Bookings</span><b>{bookings} ({pendingBookings} awaiting)</b></li>
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="text-base font-semibold text-ink-900">Needs attention</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-center justify-between"><span className="text-ink-500">Payments awaiting verification</span>{awaitingPayments > 0 ? <Badge tone="amber">{awaitingPayments}</Badge> : <Badge tone="green">0</Badge>}</li>
            <li className="flex items-center justify-between"><span className="text-ink-500">Verification applications</span>{pendingVerifications > 0 ? <Badge tone="amber">{pendingVerifications}</Badge> : <Badge tone="green">0</Badge>}</li>
            <li className="flex items-center justify-between"><span className="text-ink-500">Ad campaigns in review</span>{pendingCampaigns > 0 ? <Badge tone="amber">{pendingCampaigns}</Badge> : <Badge tone="green">0</Badge>}</li>
            <li className="flex items-center justify-between"><span className="text-ink-500">Open reports</span>{openReports > 0 ? <Badge tone="red">{openReports}</Badge> : <Badge tone="green">0</Badge>}</li>
            <li className="flex items-center justify-between"><span className="text-ink-500">Subscriptions expiring ≤7 days</span><b>{expiringSubs}</b></li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink href="/admin/payments" size="sm" variant="outline">Payments</ButtonLink>
            <ButtonLink href="/admin/verification" size="sm" variant="outline">Verification</ButtonLink>
            <ButtonLink href="/admin/ads" size="sm" variant="outline">Campaigns</ButtonLink>
            <ButtonLink href="/admin/reviews" size="sm" variant="outline">Reports</ButtonLink>
          </div>
        </Card>
      </div>
    </div>
  );
}

function pendingPaymentsNeedingReview(n: number) {
  if (n === 0) return null;
  return <ButtonLink href="/admin/payments?status=AWAITING_VERIFICATION" size="sm">{n} payments to verify</ButtonLink>;
}
