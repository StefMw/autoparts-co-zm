"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { setPrefs, getOrCreatePrefs } from "@/lib/email/prefs";

export async function saveEmailPrefsAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  const get = (k: string) => formData.get(k) === "on";
  await setPrefs(
    user.id,
    {
      marketing: get("marketing"),
      promotions: get("promotions"),
      productAlerts: get("productAlerts"),
      savedSearchAlerts: get("savedSearchAlerts"),
      businessUpdates: get("businessUpdates"),
      bookingReminders: get("bookingReminders"),
    },
    (await headers()).get("x-forwarded-for") || undefined
  );
  await getOrCreatePrefs(user.id);
  revalidatePath("/dashboard/settings");
  return { ok: true };
}
