"use client";

import { useActionState } from "react";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/actions/auth";
import { Button, Input, Field, Alert } from "@/components/ui";

export function ForgotForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, null);
  if (state?.sent) {
    return (
      <Alert tone="success">
        If an account exists for that email, a password reset link has been sent. Check your inbox (valid for 1 hour).
        <div className="mt-3"><Link href="/login" className="underline font-medium">Back to sign in</Link></div>
      </Alert>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email" required>
        <Input name="email" type="email" placeholder="you@example.com" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
