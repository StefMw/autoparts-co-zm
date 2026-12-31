"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui";
import { adminResendEmailAction } from "../actions";

export function ResendButton({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const disabled = status === "SENT" || status === "SUPPRESSED";
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled || pending}
      onClick={() => start(async () => {
        await adminResendEmailAction(id);
      })}
    >
      {pending ? "..." : disabled ? "-" : "Resend"}
    </Button>
  );
}
