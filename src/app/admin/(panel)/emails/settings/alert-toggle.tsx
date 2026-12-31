"use client";

import { useTransition } from "react";
import { adminToggleAlertEventAction } from "../actions";

export function AlertToggle({ eventKey, enabled }: { eventKey: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-500">
      <input
        type="checkbox"
        checked={enabled}
        disabled={pending}
        className="h-4 w-4 accent-orange-600"
        onChange={(e) =>
          start(async () => {
            await adminToggleAlertEventAction(eventKey, e.currentTarget.checked);
          })
        }
      />
      {pending ? "..." : enabled ? "on" : "off"}
    </label>
  );
}
