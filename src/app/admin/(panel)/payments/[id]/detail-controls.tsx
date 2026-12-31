"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui";
import { adminVerifyPaymentAction, adminManualVerifyPaymentAction } from "../actions";

/**
 * Admin verification controls on the payment detail page.
 *  - MANUAL payments (bank / mobile money transfer): "Confirm payment
 *    received" records the administrator's verification and runs the same
 *    verified-successful funnel as a gateway webhook (receipt + activation).
 *  - Online payments left uncertain (PENDING / PROCESSING /
 *    RECONCILIATION_REQUIRED): re-verify against the live provider API.
 * There are no simulation controls anywhere in the platform.
 */
export function VerifyButton({ id, provider, status }: { id: string; provider: string; status: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const isManual = provider === "MANUAL";
  const uncertain = ["PENDING", "PROCESSING", "RECONCILIATION_REQUIRED", "AWAITING_CUSTOMER_ACTION", "AWAITING_VERIFICATION"].includes(status);
  const terminal = ["SUCCESSFUL", "COMPLETED", "FAILED", "CANCELLED", "EXPIRED", "REFUNDED"].includes(status);
  if (!isManual && !uncertain) return null;

  const run = () =>
    start(async () => {
      const res = isManual
        ? await adminManualVerifyPaymentAction(id)
        : await adminVerifyPaymentAction(id);
      setMsg(res.ok ? (isManual ? "Payment confirmed - receipt issued, service activated" : `Verified: ${res.status}`) : res.error || "Verification failed");
    });

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" variant={isManual ? "primary" : "outline"} disabled={pending || (!isManual && terminal)} onClick={run}>
        {pending ? "Verifying..." : isManual ? "Confirm payment received" : "Verify with provider"}
      </Button>
      {msg && <span className="text-xs text-ink-500">{msg}</span>}
      <span className="hidden text-xs text-ink-300 sm:inline">{status}</span>
    </span>
  );
}
