import type { Metadata } from "next";
import { Card, Alert } from "@/components/ui";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink-900">Set a new password</h1>
        <p className="mb-6 mt-1 text-sm text-ink-500">Choose a strong password for your account.</p>
        {token ? <ResetForm token={token} /> : <Alert tone="error">Missing reset token. Request a new link from the <a href="/forgot-password" className="underline">forgot password</a> page.</Alert>}
      </Card>
    </div>
  );
}
