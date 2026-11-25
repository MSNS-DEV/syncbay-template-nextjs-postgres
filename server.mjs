// Production entry: runs the Next.js request handler on a plain node:http
// server so we own request logging and graceful shutdown.
// Works from the repo root (after `next build`) and from the standalone output.
import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "node:util";

const dir = path.dirname(fileURLToPath(import.meta.url));
process.chdir(dir);
process.env.NODE_ENV = "production";

// ---- JSON logging -----------------------------------------------------------
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = LEVELS[(process.env.LOG_LEVEL ?? "info").toLowerCase()] ?? LEVELS.info;

function log(level, msg, fields = {}) {
  if (LEVELS[level] < minLevel) return;
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields }) + "\n";
  (level === "error" || level === "warn" ? process.stderr : process.stdout).write(line);
}

// Route framework output (console.*) through the JSON logger too.
for (const [method, level] of [
  ["log", "info"],
  ["info", "info"],
  ["warn", "warn"],
  ["error", "error"],
  ["debug", "debug"],
]) {
  console[method] = (...args) => {
    const err = args.find((a) => a instanceof Error);
    log(
      level,
      format(...args.filter((a) => a !== err)) || err?.message || "",
      err ? { err: { name: err.name, message: err.message, stack: err.stack } } : {},
    );
  };
}

// ---- Config (fail fast) -----------------------------------------------------
const missing = ["DATABASE_URL", "AUTH_SECRET"].filter((key) => !process.env[key]);
if (missing.length) {
  log("error", `Missing required environment variable(s): ${missing.join(", ")}. See .env.example.`);
  process.exit(1);
}
const port = Number.parseInt(process.env.PORT ?? "", 10) || 3000;
const hostname = process.env.HOSTNAME || "0.0.0.0";

// ---- Next.js ----------------------------------------------------------------
const { config } = JSON.parse(readFileSync(path.join(dir, ".next", "required-server-files.json"), "utf8"));
process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(config);
process.env.NEXT_MANUAL_SIG_HANDLE = "true"; // we handle SIGTERM/SIGINT below

const { default: next } = await import("next");
const app = next({ dev: false, dir, hostname, port, conf: config });
await app.prepare();
const handle = app.getRequestHandler();

const server = http.createServer((req, res) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const pathOnly = (req.url ?? "/").split("?")[0];
    log("info", "request", {
      method: req.method,
      path: pathOnly,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
    });
  });
  handle(req, res).catch((err) => {
    log("error", "unhandled request error", { err: { message: err?.message, stack: err?.stack } });
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});
server.keepAliveTimeout = 65_000;

server.listen(port, hostname, () => log("info", "server listening", { port, hostname }));

// ---- Graceful shutdown -------------------------------------------------------
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log("info", "shutting down", { signal });
  const force = setTimeout(() => {
    log("warn", "in-flight requests did not finish within 10 s; closing connections");
    server.closeAllConnections();
  }, 10_000);
  force.unref();
  server.closeIdleConnections();
  await new Promise((resolve) => server.close(() => resolve()));
  clearTimeout(force);
  try {
    await app.close?.();
  } catch (err) {
    log("warn", "next close failed", { err: { message: err?.message } });
  }
  try {
    await globalThis.__prisma?.$disconnect();
  } catch (err) {
    log("warn", "prisma disconnect failed", { err: { message: err?.message } });
  }
  log("info", "shutdown complete");
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
