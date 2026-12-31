"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { submitReportAction } from "@/app/actions/reports";
import { Alert } from "@/components/ui";

const REASONS = [
  "Fake seller / scam",
  "Counterfeit or misrepresented part",
  "Stolen photos",
  "Item already sold",
  "Wrong price / misleading offer",
  "Harassment or offensive content",
  "Other (explain below)",
];

export function ReportButton({ targetType, targetId }: { targetType: string; targetId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [result, setResult] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await submitReportAction(targetType, targetId, reason, details.trim() || undefined);
      setResult(res);
      if (res.ok) {
        setTimeout(() => setOpen(false), 1200);
      }
    });
  }

  return (
    <>
      <button className="btn-outline w-full" onClick={() => setOpen(true)}>
        <Flag size={15} /> Report
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-lift">
            <h2 className="text-lg font-semibold">Report this listing</h2>
            {result?.ok ? (
              <p className="mt-3 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-800">
                Thank you. Our trust team will review this within one business day.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {result?.error && <Alert tone="error">{result.error}</Alert>}
                <div>
                  <label className="label">Reason</label>
                  <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
                    {REASONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Details (optional)</label>
                  <textarea className="input min-h-20" value={details} onChange={(e) => setDetails(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
                  <button className="btn-danger" onClick={submit} disabled={pending}>{pending ? "Sending…" : "Submit report"}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
