import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { methodLabel } from "@/lib/payments";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { ButtonLink } from "@/components/ui";
import { Download } from "lucide-react";

export const metadata = { title: "Payment receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/receipt/${number}`);

  const payment = await prisma.payment.findFirst({
    where: { OR: [{ receiptNumber: number }, { ref: number }] },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!payment) notFound();
  if (payment.userId !== user.id && user.role !== "ADMIN") notFound();

  const meta = (() => {
    try { return JSON.parse(payment.meta || "{}") as Record<string, unknown>; } catch { return {}; }
  })();
  const method = methodLabel(payment.method);
  const cardInfo = meta.card_last4 ? `${meta.card_brand || "Card"} ending ${meta.card_last4}` : null;

  const fields: [string, string][] = [
    ["Receipt number", payment.receiptNumber || "-"],
    ["Payment reference", payment.ref],
    ["Transaction date", (payment.verifiedAt || payment.updatedAt || payment.createdAt).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" })],
    ["Description", PURPOSE_LABELS[payment.purpose] || payment.purpose],
    ["Customer", payment.customerName || payment.user.name],
    ["Amount paid", `${formatKwacha(payment.amount)} ${payment.currency}`],
    ["Payment method", cardInfo ? `${method} (${cardInfo})` : method],
    ["Payment status", payment.status === "COMPLETED" ? "Successful" : payment.status.replaceAll("_", " ").toLowerCase()],
    ["Order / subscription reference", (meta.planId as string) || (meta.bookingId as string) || (meta.productId as string) || (meta.campaignId as string) || payment.purposeRef || "-"],
  ];

  const success = payment.status === "SUCCESSFUL" || payment.status === "COMPLETED";

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="card overflow-hidden">
        {/* branded header */}
        <div className="border-b border-ink-100 px-6 py-5">
          <div className="flex items-center justify-between">
            <Image src="/logo-ink.png?v=5" alt="Autoparts.co.zm" width={944} height={168} className="h-9 w-auto" priority />
            <span className="text-xs font-semibold uppercase tracking-widest text-ink-400">Payment receipt</span>
          </div>
        </div>

        <div className="px-6 py-6">
          <div className="mb-5 flex items-center justify-between">
            <h1 className="text-xl font-bold text-ink-900">Receipt {payment.receiptNumber}</h1>
            <span className={`chip ${success ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{success ? "Paid" : "Processing"}</span>
          </div>
          <dl className="divide-y divide-ink-100 rounded-xl border border-ink-100">
            {fields.map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[40%_1fr] sm:gap-4">
                <dt className="text-xs text-ink-400 sm:pt-0.5">{k}</dt>
                <dd className="text-sm font-semibold break-words text-ink-900">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs text-ink-400">
            Thank you for your payment. This receipt confirms funds verified by our payment system on the date above.
            Questions? Contact <a className="text-brand-700" href="mailto:billing@autoparts.co.zm">billing@autoparts.co.zm</a>.
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-2 print:hidden">
        <ButtonLink href={`/api/receipts/${payment.receiptNumber}/pdf`} variant="primary">
          <Download size={15} /> Download PDF
        </ButtonLink>
        <ButtonLink href="/dashboard/billing" variant="outline">Billing dashboard</ButtonLink>
      </div>
    </div>
  );
}
