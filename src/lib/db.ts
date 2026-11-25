import { PrismaClient } from "@prisma/client";

/** Pool size per instance; overridable with `connection_limit` in DATABASE_URL. */
const DEFAULT_POOL_SIZE = 5;

/** Adds `connection_limit=5` to a Postgres URL unless it already sets one. */
export function withPoolLimit(url: string, limit = DEFAULT_POOL_SIZE): string {
  const parsed = new URL(url);
  if (!parsed.searchParams.has("connection_limit")) {
    parsed.searchParams.set("connection_limit", String(limit));
  }
  return parsed.toString();
}

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Point it at a PostgreSQL 16 database.");
  }
  return new PrismaClient({ datasourceUrl: withPoolLimit(url), log: ["warn", "error"] });
}

// One client per process. `server.mjs` reads `globalThis.__prisma` to
// disconnect it on shutdown, and dev hot reloads reuse it.
const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient };

export function getDb(): PrismaClient {
  globalForPrisma.__prisma ??= createClient();
  return globalForPrisma.__prisma;
}
