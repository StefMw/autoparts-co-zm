import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionPayload } from "@/lib/auth";
import { VerifyForm } from "./verify-form";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Verify your account", robots: { index: false } };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ dev_code?: string }> }) {
  const { dev_code } = await searchParams;
  const session = await getSessionPayload();
  if (!session) redirect("/login?next=/verify");

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink-900">Verify your email</h1>
        <p className="mb-6 mt-1 text-sm text-ink-500">
          Enter the 6-digit code we sent you to activate your account.
        </p>
        <VerifyForm devCode={dev_code} />
      </Card>
    </div>
  );
}
