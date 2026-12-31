import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

// ---------------------------------------------------------------
// SQLite path resolution.
// The bundled .env uses "file:../db/custom.db" (relative to prisma/,
// the Prisma CLI convention). But the value that reaches this module
// is unreliable across environments:
//   - the Prisma CLI resolves it relative to prisma/schema.prisma;
//   - the Next.js env loader (@next/env) expands it against the
//     process working directory BEFORE the app ever runs, which can
//     point at a non-existent location (e.g. the PARENT of the app
//     folder on hosting panels), producing Prisma error 14
//     "Unable to open the database file" during build or runtime.
// We therefore verify the file actually exists and, when it does not,
// probe sensible candidates relative to the project root (path-tail
// variants, incl. the prisma/ convention) and pass the winner
// EXPLICITLY to the client constructor via `datasourceUrl`, which
// always wins over any inlined env value. PostgreSQL URLs pass
// through untouched. Enable AP_DEBUG_DB=1 to log the resolution.
// ---------------------------------------------------------------
function resolveSqliteUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  const m = /^file:(?!\d|\/\/)([^?]+)/.exec(raw);
  if (!m) return raw; // not a sqlite file URL (e.g. postgresql://...)
  const query = raw.slice(m[0].length); // e.g. "?connection_limit=10"
  const given = m[1];

  const cwd = process.cwd();
  // Absolutize the given path against cwd (no-op for absolute paths).
  const target = path.isAbsolute(given) ? given : path.resolve(cwd, given);
  try {
    if (fs.existsSync(target)) return "file:" + target + query;
  } catch {
    /* fall through to candidates */
  }

  // Probe path tails of the (possibly wrong) absolute target relative
  // to the project root: "custom.db", "db/custom.db", ... up to 4
  // segments, directly and under prisma/ (CLI convention).
  const segments = target.split(path.sep).filter(Boolean);
  const tails: string[] = [];
  for (let k = 1; k <= Math.min(4, segments.length); k++) {
    tails.push(segments.slice(-k).join(path.sep));
  }
  const candidates: string[] = [];
  for (const t of tails) {
    candidates.push(path.resolve(cwd, t));
    candidates.push(path.resolve(cwd, "prisma", t));
  }
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return "file:" + c + query;
    } catch {
      /* try next candidate */
    }
  }

  // Nothing exists yet (fresh install): default to the Prisma CLI
  // convention so a later `prisma db push` and the app agree on the
  // location instead of creating a stray database elsewhere.
  const fallback = path.resolve(cwd, "prisma", tails[0] ?? "dev.db");
  return "file:" + fallback + query;
}

const resolvedDatabaseUrl = resolveSqliteUrl(process.env.DATABASE_URL);
if (process.env.AP_DEBUG_DB === "1") {
  console.log("[db-debug] raw:", process.env.DATABASE_URL, "resolved:", resolvedDatabaseUrl, "cwd:", process.cwd());
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedDatabaseUrl ? { datasourceUrl: resolvedDatabaseUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// ---------------- Background worker bootstrap ----------------
// Starts the email queue worker + platform cron scheduler exactly once
// per server process. db.ts is imported by every nodejs-runtime route /
// server action (and never by middleware or any edge bundle), so this is
// the reliable boot hook without an edge-compiled instrumentation file
// (instrumentation bundles are compiled for the edge runtime too, which
// cannot resolve node builtins pulled in by the payments/email graph).
// Jobs are all idempotent; the interval is the heartbeat, `after()` kicks
// make delivery near-instant after each request.
if (process.env.NEXT_RUNTIME === "nodejs") {
  const g = globalThis as unknown as { __apWorkerStarted?: boolean };
  if (!g.__apWorkerStarted) {
    g.__apWorkerStarted = true;

    setTimeout(() => {
      // Deferred dynamic import breaks the db <-> worker module cycle.
      import("./email/worker")
        .then((m) => m.bootstrap())
        .then(() => console.log("[autoparts] email/payment systems bootstrapped"))
        .catch((e) => console.error("[autoparts] bootstrap failed:", e?.message || e));
      setInterval(() => {
        import("./email/worker")
          .then((m) => m.tick())
          .catch(() => {});
      }, 10_000);
    }, 2_500);
  }
}
