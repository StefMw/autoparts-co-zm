import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { leadBalance } from "@/lib/fulfil";
import { activePlan } from "@/lib/subscriptions";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { storefrontPrice } from "@/lib/settings";
import { siteHost } from "@/lib/site";
import { Card, Stat, StatusBadge, Badge, ButtonLink, Alert } from "@/components/ui";
import { BuyButton } from "./buy-button";
import { ConfirmPaymentForm } from "./confirm-payment-form";
import { Coins } from "lucide-react";

export const metadata = { title: "Billing & plans" };

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [plans, subs, payments, invoices, credits, promos, storefrontEnabled, sfPrice] = await Promise.all([
    prisma.subscriptionPlan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.subscription.findMany({
      where: { userId: user.id },
      orderBy: { currentPeriodEnd: "desc" },
      include: { plan: true },
    }),
    prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 15 }),
    prisma.invoice.findMany({ where: { userId: user.id }, orderBy: { issuedAt: "desc" }, take: 10 }),
    leadBalance(user.id),
    prisma.promotionProduct.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    user.sellerProfile?.storeEnabled ?? false,
    storefrontPrice(),
  ]);

  const current = subs.find((s) => s.status === "ACTIVE" && s.currentPeriodEnd > new Date());

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink-900">Billing &amp; plans</h1>

      {current && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-ink-500">Current plan</p>
              <p className="text-lg font-bold text-ink-900">{current.plan.name} <span className="text-sm font-normal text-ink-400">- {formatKwacha(current.isYearly ? current.plan.priceYearly ?? current.plan.priceMonthly * 12 : current.plan.priceMonthly)}/{current.isYearly ? "year" : "month"}</span></p>
              <p className="text-xs text-ink-400">Renews {current.currentPeriodEnd.toDateString()} · includes {current.plan.leadCreditsPerMonth} lead credits/month</p>
            </div>
            <Badge tone="green">Active</Badge>
          </div>
        </Card>
      )}

      <section>
        <h2 className="text-lg font-semibold text-ink-900">Available plans</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p) => {
            const isCurrent = current?.planId === p.id;
            return (
              <Card key={p.id} className={`p-4 ${isCurrent ? "ring-2 ring-brand-600" : ""}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-ink-900">{p.name}</h3>
                  {isCurrent && <Badge tone="green">Current</Badge>}
                </div>
                <p className="mt-1 text-2xl font-bold text-ink-900">{p.priceMonthly === 0 ? "Free" : `K${p.priceMonthly}`}<span className="text-xs font-normal text-ink-400">/mo</span></p>
                {p.priceYearly && <p className="text-xs text-ink-400">or K{p.priceYearly}/year</p>}
                <ul className="mt-2 space-y-1 text-xs text-ink-600">
                  <li>{p.activeListingLimit} active listings</li>
                  {p.leadCreditsPerMonth > 0 && <li>{p.leadCreditsPerMonth} lead credits/month</li>}
                  {p.analytics && <li>Advanced analytics</li>}
                  {p.bulkUpload && <li>Bulk upload</li>}
                  {p.storefrontIncluded && <li>Premium storefront included</li>}
                  {p.prioritySupport && <li>Priority support</li>}
                </ul>
                {!isCurrent && p.priceMonthly > 0 && (
                  <div className="mt-3">
                    <BuyButton kind="SUBSCRIPTION" id={p.id} label={`Subscribe monthly`} />
                    {p.priceYearly && (
                      <div className="mt-1.5"><BuyButton kind="SUBSCRIPTION" id={p.id} yearly label={`Subscribe yearly (K${p.priceYearly})`} /></div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-ink-900">Boost a listing</h2>
        <p className="mt-1 text-sm text-ink-500">Promotions are purchased per listing from <Link href="/dashboard/listings" className="text-brand-700 underline">My listings</Link> (Boost button): {promos.map((p) => `${p.name} K${p.price}/${p.durationDays}d`).join(" · ")}</p>
      </section>

      {user.role === "SELLER" && !storefrontEnabled && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-ink-900">Premium storefront</h2>
              <p className="text-sm text-ink-500">Your branded mini-website at {siteHost()}/store/your-name - {formatKwacha(sfPrice)}/month.</p>
            </div>
            <BuyButton kind="STOREFRONT" label="Enable storefront" />
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold text-ink-900">Payments</h2>
          <div className="mt-3"><ConfirmPaymentForm /></div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
                  <th className="py-2 pr-2 font-medium">Ref</th>
                  <th className="py-2 pr-2 font-medium">Purpose</th>
                  <th className="py-2 pr-2 font-medium">Amount</th>
                  <th className="py-2 pr-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-ink-100 last:border-0">
                    <td className="py-2 pr-2 font-mono text-xs">{p.ref}</td>
                    <td className="py-2 pr-2 text-ink-600">{PURPOSE_LABELS[p.purpose] || p.purpose}</td>
                    <td className="py-2 pr-2 font-semibold">{formatKwacha(p.amount)}</td>
                    <td className="py-2 pr-2"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
                {payments.length === 0 && <tr><td colSpan={4} className="py-3 text-sm text-ink-400">No payments yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-400">
            Paid services activate only after verification by our payments team or the payment provider - never instantly from a browser message. MTN/Airtel Money and bank transfers are verified manually (usually within 2 hours during business time); card payments verify automatically via Flutterwave when configured.
          </p>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-ink-900">Invoices</h2>
            </div>
            <div className="mt-3 space-y-2">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-lg border border-ink-100 p-2.5 text-sm">
                  <div>
                    <p className="font-mono text-xs text-ink-500">{inv.ref}</p>
                    <p className="text-xs text-ink-400">{inv.issuedAt.toDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatKwacha(inv.amount)}</p>
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
              ))}
              {invoices.length === 0 && <p className="text-sm text-ink-400">No invoices yet.</p>}
            </div>
          </Card>

          {["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"].includes(user.role) && (
            <Stat label="Lead credit balance" value={credits} sub="1 credit = 1 quotation beyond your free quota" icon={<Coins size={18} />} tone="amber" />
          )}
        </div>
      </div>
    </div>
  );
}
