"use client";

import { ButtonLink } from "@/components/ui";

export function UnsubscribeClient({ email }: { email: string }) {
  return (
    <div className="mt-6">
      <p className="text-xs text-ink-400">Changed your mind? Sign in to re-enable the topics you want:</p>
      <ButtonLink href="/dashboard/settings" className="mt-2">Manage email preferences</ButtonLink>
      <p className="mt-4 text-[11px] text-ink-400">Sent on behalf of Autoparts.co.zm - {email}</p>
    </div>
  );
}
