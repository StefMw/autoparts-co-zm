"use client";

import { useActionState, useEffect, useState } from "react";
import { verifyOtpAction, resendOtpAction } from "@/app/actions/auth";
import { Button, Input, Field, Alert } from "@/components/ui";

/** 60-second cooldown before another code can be requested. */
const RESEND_COOLDOWN = 60;

export function VerifyForm({ devCode }: { devCode?: string }) {
  const [state, formAction, pending] = useActionState(verifyOtpAction, null);
  const [resendState, resendAction, resending] = useActionState(resendOtpAction, null);
  const [cooldown, setCooldown] = useState(0);

  // Start the cooldown after a successful resend (or on mount right after
  // a resend happened in a previous render pass of the same session).
  useEffect(() => {
    if (resendState?.sent) setCooldown(RESEND_COOLDOWN);
  }, [resendState]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  return (
    <>
      <form action={formAction} className="space-y-4">
        {state?.error && <Alert tone="error">{state.error}</Alert>}
        {devCode && <Alert tone="info">Development mode: your verification code is <b>{devCode}</b> (shown because DEV_SHOW_OTP is enabled).</Alert>}
        <Field label="6-digit verification code" required hint="Sent to your email address.">
          <Input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="123456" className="text-center text-2xl tracking-[0.4em]" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Verifying…" : "Verify my account"}
        </Button>
      </form>

      <form action={resendAction} className="mt-3 space-y-2">
        {resendState?.sent && (
          <Alert tone="success">
            A fresh verification code has been sent to your email address. If it does not arrive within a few minutes, check your spam folder or try again.
          </Alert>
        )}
        {resendState?.error && <Alert tone="error">{resendState.error}</Alert>}
        <button
          type="submit"
          disabled={resending || cooldown > 0}
          className="w-full text-center text-sm text-ink-500 hover:text-ink-800 underline disabled:no-underline disabled:cursor-not-allowed disabled:text-ink-300"
        >
          {resending
            ? "Sending a new code…"
            : cooldown > 0
              ? `Resend code available in ${cooldown}s`
              : "Resend code"}
        </button>
      </form>
    </>
  );
}
