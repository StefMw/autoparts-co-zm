"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Alert } from "@/components/ui";
import {
  adminUpdateUserStatusAction, adminResetUserPasswordAction, adminGrantLeadCreditsAction,
  adminModerateListingAction, adminModerateRequestAction, adminVerificationDecisionAction,
  adminPaymentDecisionAction, adminRefundPaymentAction, adminCampaignDecisionAction,
  adminReviewDecisionAction, adminReportDecisionAction,
} from "./actions";

type Args = (string | number | null)[];

/** Serializable action descriptor - server components name the action + args. */
export interface AdminAction {
  label: string;
  kind:
    | "userStatus" | "resetPassword" | "grantCredits" | "moderateListing"
    | "moderateRequest" | "verification" | "payment" | "refund" | "campaign"
    | "review" | "report";
  args: Args;
  tone?: "primary" | "outline" | "ghost" | "danger";
  confirmText?: string;
}

async function call(kind: AdminAction["kind"], args: Args): Promise<{ ok: boolean; error?: string }> {
  switch (kind) {
    case "userStatus":
      return adminUpdateUserStatusAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    case "resetPassword":
      return adminResetUserPasswordAction(String(args[0]), String(args[1]));
    case "grantCredits":
      return adminGrantLeadCreditsAction(String(args[0]), Number(args[1]), args[2] === null ? undefined : String(args[2]));
    case "moderateListing":
      return adminModerateListingAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    case "moderateRequest":
      return adminModerateRequestAction(String(args[0]), args[1] as never);
    case "verification":
      return adminVerificationDecisionAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    case "payment":
      return adminPaymentDecisionAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    case "refund":
      return adminRefundPaymentAction(String(args[0]), Number(args[1]), args[2] === null ? undefined : String(args[2]));
    case "campaign":
      return adminCampaignDecisionAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    case "review":
      return adminReviewDecisionAction(String(args[0]), args[1] as never);
    case "report":
      return adminReportDecisionAction(String(args[0]), args[1] as never, args[2] === null ? undefined : String(args[2]));
    default:
      return { ok: false, error: "Unknown action" };
  }
}

export function AdminActionButtons({ actions }: { actions: AdminAction[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {error && <div className="w-full"><Alert tone="error">{error}</Alert></div>}
      {actions.map((a) => (
        <Button
          key={a.label}
          size="sm"
          variant={a.tone || "outline"}
          disabled={pending}
          onClick={() => {
            if (a.confirmText && !confirm(a.confirmText)) return;
            setError(null);
            start(async () => {
              const res = await call(a.kind, a.args);
              if (res.ok) router.refresh();
              else setError(res.error || "Action failed");
            });
          }}
        >
          {a.label}
        </Button>
      ))}
    </div>
  );
}

export function AdminInputAction({
  placeholder, buttonLabel, kind, args,
}: {
  placeholder: string;
  buttonLabel: string;
  kind: AdminAction["kind"];
  args: Args; // args[0] is the entity id; the typed value is appended as last arg
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      {error && <div className="w-full"><Alert tone="error">{error}</Alert></div>}
      <div className="flex items-center gap-1.5">
        <input
          className="input h-8 w-36 text-xs"
          placeholder={placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !value}
          onClick={() => {
            setError(null);
            start(async () => {
              const res = await call(kind, [...args, value]);
              if (res.ok) { setValue(""); router.refresh(); }
              else setError(res.error || "Failed");
            });
          }}
        >
          {buttonLabel}
        </Button>
      </div>
    </div>
  );
}
