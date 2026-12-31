import { NextResponse } from "next/server";
import { suggest } from "@/lib/search";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// GET /api/search/suggest?q=<term>
// Autocomplete for the header search bar (products, categories, makes, towns).
// The SearchBar client component expects { items: [...] }.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rl = rateLimit(`suggest:${clientIp(req)}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const q = new URL(req.url).searchParams.get("q")?.slice(0, 80) || "";
  if (q.trim().length < 2) return NextResponse.json({ items: [] });

  try {
    const items = await suggest(q);
    return NextResponse.json(
      { items },
      { headers: { "Cache-Control": "private, max-age=15" } },
    );
  } catch {
    return NextResponse.json({ items: [] });
  }
}
