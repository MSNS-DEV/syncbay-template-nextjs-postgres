import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** Liveness + readiness: one `SELECT 1` against PostgreSQL. */
export async function GET() {
  await connection(); // always dynamic, never cached
  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", checks: { db: "ok" } }, { headers: NO_STORE });
  } catch (error) {
    logger.error("health check failed", { err: error });
    return Response.json({ status: "error", checks: { db: "error" } }, { status: 503, headers: NO_STORE });
  }
}
