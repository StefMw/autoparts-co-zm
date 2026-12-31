"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, Alert } from "@/components/ui";

interface Props {
  ref_: string;
  amount: string;
  methodLabel: string;
  initialStatus: string;
  initialFailure: string;
  receiptNumber: string;
}

const DONE = new Set(["SUCCESSFUL", "COMPLETED", "FAILED", "CANCELLED", "EXPIRED"]);

export function ProcessingClient({ ref_, amount, methodLabel, initialStatus, initialFailure, receiptNumber }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [failure, setFailure] = useState(initialFailure);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poll = useCallback(async () => {
    const res = await fetch(`/api/payments/${ref_}/status`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { status: string; receiptNumber?: string; failureReason?: string };
    setStatus(data.status);
    if (data.failureReason) setFailure(data.failureReason);
    if (data.status === "SUCCESSFUL" || data.status === "COMPLETED") {
      router.push(data.receiptNumber ? `/receipt/${data.receiptNumber}` : "/dashboard/billing");
      return;
    }
    if (!DONE.has(data.status)) {
      timer.current = setTimeout(poll, 3000);
    }
  }, [ref_, router]);

  useEffect(() => {
    if (DONE.has(status)) return;
    timer.current = setTimeout(poll, 1500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poll, status]);

  return (
    <div className="space-y-5">
      <Card className="p-6 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-50">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" aria-hidden />
        </div>
        <h1 className="text-lg font-bold text-ink-900">
          {status === "PROCESSING" ? "Confirming your payment..." : "Waiting for your approval"}
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          {status === "PROCESSING"
            ? "We are verifying the payment with the payment provider. This page updates automatically."
            : `Approve the ${amount} ${methodLabel} prompt on your phone. This screen confirms automatically once the payment is verified - do not close it.`}
        </p>
        <div className="mt-4 rounded-lg bg-ink-50 px-4 py-3 text-sm text-ink-600">
          <p><span className="text-ink-400">Reference:</span> <span className="font-mono font-semibold text-ink-900">{ref_}</span></p>
          <p><span className="text-ink-400">Amount:</span> <strong>{amount}</strong></p>
          <p><span className="text-ink-400">Method:</span> <strong>{methodLabel}</strong></p>
        </div>
      </Card>

      {DONE.has(status) && status !== "SUCCESSFUL" && status !== "COMPLETED" && (
        <Card className="p-5">
          <Alert tone={status === "FAILED" ? "error" : "warning"}>
            {status === "FAILED"
              ? failure || "The payment was not completed. No money has left your account."
              : status === "CANCELLED"
                ? "The payment was cancelled."
                : status === "EXPIRED"
                  ? "The payment window expired before completion."
                  : `Payment status: ${status.replaceAll("_", " ").toLowerCase()}.`}
          </Alert>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary flex-1" onClick={() => router.push(`/checkout/${ref_}`)} disabled={busy}>
              Try another method
            </button>
            <button className="btn-outline" onClick={() => router.push("/dashboard/billing")} disabled={busy}>
              Go to billing
            </button>
          </div>
        </Card>
      )}

      {receiptNumber && DONE.has(status) && (status === "SUCCESSFUL" || status === "COMPLETED") && (
        // redirect handles this; fallback link
        <p className="text-center text-sm text-brand-700">Receipt {receiptNumber} ready.</p>
      )}
    </div>
  );
}
