"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteDonorVehicleAction, updateDonorVehicleAction } from "@/app/actions/catalog";
import { Button } from "@/components/ui";

export function DonorActions({ donorId }: { donorId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else alert(res.error);
    });
  }

  return (
    <div className="flex gap-1.5">
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => updateDonorVehicleAction(donorId, { status: "DISMANTLING" }))}>Dismantling</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => updateDonorVehicleAction(donorId, { status: "PARTS_AVAILABLE" }))}>Parts ready</Button>
      <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => { if (confirm("Remove this donor vehicle and its parts list?")) run(() => deleteDonorVehicleAction(donorId)); }}>Delete</Button>
    </div>
  );
}
