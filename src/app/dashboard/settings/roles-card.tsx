"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { switchActiveRoleAction } from "@/app/actions/auth";
import { addUserRoleAction } from "@/app/actions/roles";
import { Button, Input } from "@/components/ui";

const ROLE_LABELS: Record<string, string> = {
  BUYER: "Buyer",
  SELLER: "Spare-parts seller",
  MECHANIC: "Mechanic",
  GARAGE: "Garage",
  BREAKING_YARD: "Breaking yard",
  FLEET: "Fleet company",
};

export function RolesCard({
  activeRole,
  heldRoles,
}: {
  activeRole: string;
  heldRoles: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-500">
        Run several automotive businesses from one account — switch your dashboard without signing up again.
      </p>
      <div className="flex flex-wrap gap-2">
        {heldRoles.map((r) => (
          <button
            key={r}
            type="button"
            disabled={pending || r === activeRole}
            onClick={() =>
              start(async () => {
                const res = await switchActiveRoleAction(r);
                if (res.ok) router.refresh();
                else setMsg(res.error || "Could not switch role");
              })
            }
            className={`chip ${r === activeRole ? "border-brand-500 bg-brand-50 text-brand-700" : "bg-white text-ink-600"}`}
            title={r === activeRole ? "Active role" : "Switch to this role"}
          >
            {ROLE_LABELS[r] || r}{r === activeRole ? " · active" : ""}
          </button>
        ))}
      </div>

      {!addOpen ? (
        <button type="button" className="text-xs text-brand-700 underline" onClick={() => setAddOpen(true)}>
          + Add another business role
        </button>
      ) : (
        <div className="rounded-lg border border-ink-200 bg-white p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-ink-500">
              Role
              <select className="input mt-1" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                <option value="">Select role…</option>
                {Object.keys(ROLE_LABELS)
                  .filter((r) => !heldRoles.includes(r) && r !== "ADMIN")
                  .map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
              </select>
            </label>
            <label className="text-xs text-ink-500">
              Business / profile name (required for business roles)
              <Input className="mt-1" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="e.g. Chanda Auto Parts" />
            </label>
          </div>
          {msg && <p className="mt-2 text-xs text-red-600">{msg}</p>}
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              disabled={pending || !newRole || (newRole !== "BUYER" && businessName.trim().length < 2)}
              onClick={() =>
                start(async () => {
                  const res = await addUserRoleAction(newRole, businessName.trim());
                  if (res.ok) {
                    setAddOpen(false);
                    setMsg(null);
                    router.refresh();
                  } else setMsg(res.error || "Could not add role");
                })
              }
            >
              Add role
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setAddOpen(false); setMsg(null); }}>Cancel</Button>
          </div>
        </div>
      )}
      {msg && !addOpen && <p className="text-xs text-red-600">{msg}</p>}
    </div>
  );
}
