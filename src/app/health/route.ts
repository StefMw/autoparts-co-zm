import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Lightweight liveness/readiness endpoint for uptime monitors,
// PM2 healthchecks and hosting-platform probes (imbra hosting).
// GET /health -> 200 { status: "ok" } when the app + DB respond,
// 503 { status: "degraded" } when the database is unreachable.
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      db: "up",
      latencyMs: Date.now() - started,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "degraded", db: "down", timestamp: new Date().toISOString() },
      { status: 503 },
    );
  }
}
