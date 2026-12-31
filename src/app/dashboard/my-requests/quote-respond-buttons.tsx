"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { respondToQuotationAction } from "@/app/actions/requests";

export function QuoteRespondButtons({ quotationId }: { quotationId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex gap-1.5">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pending}
        onClick={() => {
          if (!confirm("Accept this quotation? Other quotations on this request will be declined.")) return;
          start(async () => {
            await respondToQuotationAction(quotationId, "ACCEPT");
            router.refresh();
          });
        }}
      >
        Accept
      </button>
      <button
        type="button"
        className="btn-ghost btn-sm"
        disabled={pending}
        onClick={() => {
          start(async () => {
            await respondToQuotationAction(quotationId, "REJECT");
            router.refresh();
          });
        }}
      >
        Decline
      </button>
    </div>
  );
}
