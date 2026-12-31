import { notFound } from "next/navigation";
import { userByUnsubscribeToken, setPrefs } from "@/lib/email/prefs";
import { Card } from "@/components/ui";
import { UnsubscribeClient } from "./unsubscribe-client";

export const metadata = { title: "Unsubscribe" };

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await userByUnsubscribeToken(token);
  if (!user) notFound();

  // One-click unsubscribe (RFC 8058 style POST also lands here): turn off
  // every marketing channel immediately; transactional emails remain.
  await setPrefs(user.id, {
    marketing: false,
    promotions: false,
    productAlerts: false,
    savedSearchAlerts: false,
  });

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card className="p-8 text-center">
        <h1 className="text-xl font-bold text-ink-900">You are unsubscribed</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">
          <strong>{user.email}</strong> has been removed from marketing and promotional emails. This choice is recorded for
          consent compliance.
        </p>
        <p className="mt-3 text-sm text-ink-500">
          Essential account emails - password resets, payment receipts and security alerts - are still delivered because they
          protect your account.
        </p>
        <UnsubscribeClient email={user.email} />
      </Card>
    </div>
  );
}
