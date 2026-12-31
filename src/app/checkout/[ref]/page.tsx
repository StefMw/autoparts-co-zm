import { redirect, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOfferableMethods, methodLabel, methodDescription } from "@/lib/payments";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { Card, StatusBadge } from "@/components/ui";
import { CheckoutClient } from "./checkout-client";
import { ShieldCheck, Lock } from "lucide-react";

export const metadata = { title: "Checkout" };

const METHOD_ICONS: Record<string, string> = {
  AIRTEL_MONEY: "red",
  MTN_MOMO: "yellow",
  ZAMTEL_KWACHA: "green",
  CARD: "card",
};

export default async function CheckoutPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/checkout/${ref}`);

  const payment = await prisma.payment.findUnique({ where: { ref } });
  if (!payment) notFound();
  if (payment.userId !== user.id && user.role !== "ADMIN") notFound();

  if (payment.status === "SUCCESSFUL" || payment.status === "COMPLETED") {
    redirect(payment.receiptNumber ? `/receipt/${payment.receiptNumber}` : "/dashboard/billing");
  }
  // Manual (offline) payments that already await verification live on the
  // billing page. A brand-new payment (provider MANUAL + CREATED) still
  // needs its payment method chosen here.
  if (payment.status === "AWAITING_VERIFICATION") {
    redirect("/dashboard/billing");
  }
  // FAILED / CANCELLED / EXPIRED payments stay on the method chooser so the
  // customer can retry with another method (routeAndCharge allows re-initiation).

  const methods = await getOfferableMethods();
  const description = PURPOSE_LABELS[payment.purpose] || payment.purpose;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Checkout</h1>
          <p className="text-sm text-ink-500">Payment reference <span className="font-mono font-semibold text-ink-800">{payment.ref}</span></p>
        </div>
        <StatusBadge status={payment.status} />
      </div>

      {/* Order summary */}
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-400">{description}</p>
            <p className="mt-1 text-2xl font-bold text-ink-900">{formatKwacha(payment.amount)} <span className="text-sm font-medium text-ink-400">{payment.currency}</span></p>
          </div>
          <div className="rounded-xl bg-brand-50 px-4 py-2.5 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Amount due</p>
            <p className="text-lg font-bold text-brand-800">{formatKwacha(payment.amount)}</p>
          </div>
        </div>
        {payment.expiresAt && (
          <p className="mt-3 text-xs text-ink-400">Complete this payment before {payment.expiresAt.toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" })}.</p>
        )}
      </Card>

      <CheckoutClient
        ref_={payment.ref}
        amountLabel={formatKwacha(payment.amount)}
        methods={methods}
        labels={Object.fromEntries(methods.map((m) => [m, methodLabel(m)]))}
        descriptions={Object.fromEntries(methods.map((m) => [m, methodDescription(m)]))}
        icons={Object.fromEntries(methods.map((m) => [m, METHOD_ICONS[m] || "card"]))}
        defaultPhone={user.phone || ""}
      />

      <div className="mt-6 flex items-center justify-center gap-2 text-xs text-ink-400">
        <ShieldCheck size={14} className="text-green-600" />
        Payments are verified server-side before any service is activated. We never store your card details.
      </div>
    </div>
  );
}
