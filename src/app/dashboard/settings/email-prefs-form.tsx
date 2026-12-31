"use client";

import { useActionState } from "react";
import { saveEmailPrefsAction } from "./email-prefs-action";
import { Button, Alert } from "@/components/ui";

const OPTIONS: { key: string; label: string; hint: string }[] = [
  { key: "marketing", label: "Marketing emails", hint: "Newsletters and platform news. You can also unsubscribe from any marketing email." },
  { key: "promotions", label: "Promotional offers", hint: "Discounts, boosts deals and seasonal campaigns." },
  { key: "productAlerts", label: "New product alerts", hint: "New arrivals matching your favourite brands and categories." },
  { key: "savedSearchAlerts", label: "Saved search alerts", hint: "Alerts when new listings match your saved searches." },
  { key: "businessUpdates", label: "Business updates", hint: "Listing approvals, enquiries, quotations and verification updates." },
  { key: "bookingReminders", label: "Booking reminders", hint: "Reminders ahead of your scheduled services." },
];

export function EmailPrefsForm({ prefs }: { prefs: Record<string, boolean> }) {
  const [state, formAction, pending] = useActionState(saveEmailPrefsAction, null);
  return (
    <form action={formAction} className="space-y-3">
      {state?.ok && <Alert tone="success">Email preferences saved. Consent is recorded for compliance.</Alert>}
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {OPTIONS.map((o) => (
        <label key={o.key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink-100 px-4 py-3 hover:bg-ink-50">
          <input type="checkbox" name={o.key} defaultChecked={prefs[o.key] !== false} className="mt-1 h-4 w-4 accent-orange-600" />
          <span>
            <span className="block text-sm font-semibold text-ink-900">{o.label}</span>
            <span className="block text-xs text-ink-500">{o.hint}</span>
          </span>
        </label>
      ))}
      <p className="text-xs text-ink-400">
        Password resets, payment receipts and account security notifications are essential and are always sent, regardless of these preferences.
      </p>
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save preferences"}</Button>
    </form>
  );
}
