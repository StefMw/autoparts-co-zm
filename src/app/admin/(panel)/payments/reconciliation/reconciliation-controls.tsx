"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui";
import { adminRunReconciliationAction, adminResolveReconciliationAction } from "../actions";

export function RunReconciliationButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" disabled={pending} onClick={() => start(async () => {
        const res = await adminRunReconciliationAction();
        setMsg(res.ok ? `Run complete: ${res.issues} new issue(s)` : res.error || "Run failed");
        if (res.ok) window.location.reload();
      })}>
        {pending ? "Running..." : "Run reconciliation now"}
      </Button>
      {msg && <span className="text-xs text-ink-500">{msg}</span>}
    </span>
  );
}

export function ResolveButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <span className="flex gap-1">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => {
        await adminResolveReconciliationAction(id, "RESOLVED", "Confirmed against provider records");
      })}>Resolve</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => {
        await adminResolveReconciliationAction(id, "IGNORED", "Reviewed - no action required");
      })}>Ignore</Button>
    </span>
  );
}
