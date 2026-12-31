"use server";

import { parseIntent, resolveIntent, aiEnabled } from "@/lib/ai-search";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";

/** Natural-language part finder (spec Part 17.1): parses the description and
 * redirects to the marketplace search with structured filters applied. */
export async function aiFindPartsAction(q: string): Promise<{ ok: boolean; url?: string; note?: string; error?: string }> {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limiter = rateLimit(`aifind:${ip}`, 20, 60_000);
  if (!limiter.ok) return { ok: false, error: "Too many searches — try again in a minute." };
  if (!(await aiEnabled())) {
    return { ok: true, url: `/spare-parts?q=${encodeURIComponent(q)}`, note: "Smart parsing is currently disabled — showing plain text search results." };
  }
  const intent = await parseIntent(q);
  const resolved = await resolveIntent(intent);

  const params = new URLSearchParams();
  if (resolved.categorySlug) params.set("category", resolved.categorySlug);
  if (resolved.makeSlug) params.set("make", resolved.makeSlug);
  if (resolved.modelSlug) params.set("model", resolved.modelSlug);
  if (resolved.year) params.set("year", String(resolved.year));
  if (!resolved.categorySlug) params.set("q", resolved.fallbackQuery || q);
  if (intent.position) params.set("q", `${intent.position} ${resolved.fallbackQuery || q}`.trim());

  return { ok: true, url: `/spare-parts?${params.toString()}`, note: intent.confidenceNote };
}
