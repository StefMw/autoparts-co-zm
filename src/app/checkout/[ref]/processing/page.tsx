import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { methodLabel } from "@/lib/payments";
import { formatKwacha } from "@/lib/money";
import { ProcessingClient } from "./processing-client";

export const metadata = { title: "Processing payment" };

export default async function ProcessingPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/checkout/${ref}/processing`);

  const payment = await prisma.payment.findUnique({ where: { ref } });
  if (!payment) redirect("/dashboard/billing");
  if (payment.userId !== user.id && user.role !== "ADMIN") redirect("/dashboard/billing");

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <ProcessingClient
        ref_={ref}
        amount={formatKwacha(payment.amount)}
        methodLabel={methodLabel(payment.method)}
        initialStatus={payment.status}
        initialFailure={payment.failureReason || ""}
        receiptNumber={payment.receiptNumber || ""}
      />
    </div>
  );
}
