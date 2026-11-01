// Pre-deploy guard: fails if SAMPLE/fake contractors could reach production.
// Scans migrations/ and every seed/*.sql except the dev-only seed (seed/contractors.sql).
import { readdirSync, readFileSync } from "node:fs";
const files = [
  ...readdirSync("migrations").filter((f) => f.endsWith(".sql")).map((f) => `migrations/${f}`),
  ...readdirSync("seed").filter((f) => f.endsWith(".sql") && f !== "contractors.sql").map((f) => `seed/${f}`),
];
let bad = 0;
for (const f of files) {
  const t = readFileSync(f, "utf8");
  const hits = [...t.matchAll(/'SAMPLE[^']*'|'[^']*@example\.com'/g)].map((m) => m[0]);
  if (hits.length) { bad += hits.length; console.error(`FAIL ${f}: ${hits.length} sample/fake rows, e.g. ${hits.slice(0, 3).join(", ")}`); }
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const [k, v] of Object.entries(pkg.scripts)) if (/--remote/.test(v) && /contractors\.sql/.test(v)) { bad++; console.error(`FAIL script ${k} loads the dev seed remotely`); }
if (bad) { console.error("Pre-deploy check failed."); process.exit(1); }
console.log(`Pre-deploy check passed (${files.length} files scanned).`);
