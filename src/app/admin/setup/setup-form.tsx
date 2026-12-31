"use client";

import { useActionState } from "react";
import { setupSuperAdminAction } from "../(panel)/actions";
import { Button, Input, Field, Alert } from "@/components/ui";

export function SetupForm() {
  const [state, formAction, pending] = useActionState(setupSuperAdminAction, null);
  if (state?.ok) {
    return <Alert tone="success">Super-administrator created. <a href="/login" className="font-medium underline">Sign in now</a> - then remove SETUP_TOKEN from your environment.</Alert>;
  }
  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Field label="Setup token" required hint="From your .env (SETUP_TOKEN)">
        <Input name="token" required placeholder="setup-local-autoparts-…" />
      </Field>
      <Field label="Your name" required><Input name="name" required /></Field>
      <Field label="Email" required><Input name="email" type="email" required /></Field>
      <Field label="Password" required hint="At least 10 characters - make it strong">
        <Input name="password" type="password" required minLength={10} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating…" : "Create super-administrator"}
      </Button>
    </form>
  );
}
