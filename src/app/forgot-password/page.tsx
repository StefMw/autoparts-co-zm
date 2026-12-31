import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink-900">Forgot password</h1>
        <p className="mb-6 mt-1 text-sm text-ink-500">Enter your account email and we&apos;ll send you a reset link.</p>
        <ForgotForm />
      </Card>
    </div>
  );
}
