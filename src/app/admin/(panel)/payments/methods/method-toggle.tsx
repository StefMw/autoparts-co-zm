"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui";
import { adminSetMethodEnabledAction } from "../actions";

export function MethodToggle({ method, enabled }: { method: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant={enabled ? "danger" : "primary"} disabled={pending}
      onClick={() => start(async () => { await adminSetMethodEnabledAction(method, !enabled); })}>
      {pending ? "..." : enabled ? "Disable" : "Enable"}
    </Button>
  );
}
