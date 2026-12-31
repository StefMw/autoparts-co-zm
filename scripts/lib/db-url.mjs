// Shared DATABASE_URL resolution for plain-node helper scripts.
// Plain node has no @next/env, and the Prisma CLIENT runtime does not
// resolve relative "file:" URLs the way the Prisma CLI does (relative
// to prisma/schema.prisma) — a relative .env value therefore fails with
// Prisma error 14 "Unable to open the database file". This mirrors the
// resolver in src/lib/db.ts: verify the file exists, probe path-tail
// candidates relative to the project root / prisma/, pass the winner
// explicitly via `datasourceUrl`.
import fs from "fs";
import path from "path";

export function loadDotEnv() {
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}

export function resolveSqliteUrl(raw) {
  if (!raw) return raw;
  const m = /^file:(?!\d|\/\/)([^?]+)/.exec(raw);
  if (!m) return raw;
  const query = raw.slice(m[0].length);
  const cwd = process.cwd();
  const target = path.isAbsolute(m[1]) ? m[1] : path.resolve(cwd, m[1]);
  if (fs.existsSync(target)) return "file:" + target + query;
  const segments = target.split(path.sep).filter(Boolean);
  for (let k = 1; k <= Math.min(4, segments.length); k++) {
    for (const base of [cwd, path.resolve(cwd, "prisma")]) {
      const c = path.resolve(base, segments.slice(-k).join(path.sep));
      if (fs.existsSync(c)) return "file:" + c + query;
    }
  }
  return raw;
}

/** PrismaClient options honouring DATABASE_URL (call loadDotEnv() first). */
export function prismaOptions() {
  return process.env.DATABASE_URL?.startsWith("file:")
    ? { datasourceUrl: resolveSqliteUrl(process.env.DATABASE_URL) }
    : {};
}
