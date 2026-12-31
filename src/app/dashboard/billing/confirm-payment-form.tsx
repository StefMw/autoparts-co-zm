"use client";

import { useActionState } from "react";
import { confirmManualPaymentAction } from "@/app/actions/billing";
import { Button, Input, Field, Alert } from "@/components/ui";

export function ConfirmPaymentForm() {
  const [state, formAction, pending] = useActionState(confirmManualPaymentAction, null);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">Reference submitted. Our payments team verifies manually - the service activates automatically once confirmed.</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Your payment reference" required hint="e.g. AP-20260101-ABC123 from your dashboard">
          <Input name="paymentRef" placeholder="AP-…" required />
        </Field>
        <Field label="Provider transaction code" hint="The MoMo/bank transaction ID">
          <Input name="providerRef" placeholder="e.g. MP260123.1234.A12345" />
        </Field>
      </div>
      <Field label="Paid via">
        <select name="method" className="input" defaultValue="MTN_MOMO">
          <option value="MTN_MOMO">MTN Mobile Money</option>
          <option value="AIRTEL_MONEY">Airtel Money</option>
          <option value="ZAMTEL_KWACHA">Zamtel Kwacha</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
        </select>
      </Field>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Submitting…" : "Submit for verification"}
      </Button>
    </form>
  );
}
