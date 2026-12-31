"use server";

import { toggleFavourite as dbToggle } from "@/lib/favourites";
import { emitNewFavourite } from "@/lib/email/events";

export async function toggleFavouriteAction(productId: string): Promise<{ ok: boolean; fav?: boolean; error?: string }> {
  try {
    const result = await dbToggle(productId);
    if (result.fav) await emitNewFavourite(productId).catch(() => {});
    return result;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "ERROR";
    if (msg === "UNAUTHENTICATED") return { ok: false, error: "Please log in to save favourites" };
    return { ok: false, error: "Could not save" };
  }
}
