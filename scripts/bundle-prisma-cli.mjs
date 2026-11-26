// Copies the Prisma CLI and its dependency closure (as pinned in
// package-lock.json) into <out>/node_modules, minus what `prisma migrate
// deploy` never loads: TypeScript sources and typings, source maps, the
// client generator templates and query-engine binaries. Used by the Dockerfile
// so the runtime image can run migrations without the full dev dependencies.
//
// Usage: node scripts/bundle-prisma-cli.mjs <out-dir>
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const out = process.argv[2];
if (!out) {
  console.error("usage: bundle-prisma-cli.mjs <out-dir>");
  process.exit(1);
}

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const seen = new Set();
const queue = ["node_modules/prisma"];
while (queue.length) {
  const key = queue.shift();
  if (seen.has(key) || !lock[key]) continue;
  seen.add(key);
  const deps = { ...lock[key].dependencies, ...lock[key].optionalDependencies };
  for (const name of Object.keys(deps)) queue.push(`node_modules/${name}`);
}

for (const key of seen) {
  if (existsSync(key)) cpSync(key, path.join(out, key), { recursive: true, dereference: true });
}

const nm = path.join(out, "node_modules");
const drop = [
  "prisma/prisma-client", // client generator runtime, only for `prisma generate`
  "effect/src",
  "effect/dist/esm", // @prisma/config requires the CommonJS build
  "effect/dist/dts",
  "prisma/build/schema_engine_bg.wasm", // driver-adapter build; migrations use the native schema engine
];
for (const rel of drop) rmSync(path.join(nm, rel), { recursive: true, force: true });

// Query engines / compilers are for Prisma Client, not for migrations.
for (const dir of ["prisma", "prisma/build", "@prisma/engines"]) {
  for (const file of readdirSync(path.join(nm, dir))) {
    if (/^(query_engine|query_compiler|libquery_engine)/.test(file)) rmSync(path.join(nm, dir, file));
  }
}

// Typings, maps and docs everywhere.
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(d\.ts|d\.mts|d\.cts|map|md|markdown)$/i.test(entry) && !/^license/i.test(entry)) rmSync(full);
  }
}
walk(nm);
console.log(`bundled ${seen.size} packages into ${nm}`);
