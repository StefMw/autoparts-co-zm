// Simple in-memory rate limiter (per-IP) for public API endpoints.
// Production deployments would back this with Redis; the interface is
// identical so the call sites do not change.
import "server-only";

const buckets = new Map<string, { tokens: number; last: number }>();
let lastSweep = 0;

/** Periodically evict stale buckets so the map cannot grow without bound. */
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  // Two full windows without activity is safe to drop.
  const stale = 2 * 3_600_000;
  for (const [k, b] of buckets) {
    if (now - b.last > stale) buckets.delete(k);
  }
}

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || now - b.last > windowMs) {
    buckets.set(key, { tokens: limit - 1, last: now });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (b.tokens <= 0) {
    return { ok: false, remaining: 0, retryAfterSec: Math.ceil((windowMs - (now - b.last)) / 1000) };
  }
  b.tokens -= 1;
  b.last = now;
  return { ok: true, remaining: b.tokens, retryAfterSec: 0 };
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
