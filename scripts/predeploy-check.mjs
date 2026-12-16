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
// Ratings in production seeds must cite a public https source.
const splitVals = (v) => { const out = []; let cur = "", q = false;
  for (let i = 0; i < v.length; i++) { const ch = v[i];
    if (ch === "'") { if (q && v[i + 1] === "'") { cur += "''"; i++; continue; } q = !q; }
    if (ch === "," && !q) { out.push(cur.trim()); cur = ""; } else cur += ch; }
  out.push(cur.trim()); return out; };
for (const f of files) {
  for (const m of readFileSync(f, "utf8").matchAll(/INSERT INTO contractors\s*\(([^)]*)\)\s*VALUES\s*\((.*)\);/gi)) {
    const cols = m[1].split(",").map((c) => c.trim()), vals = splitVals(m[2]);
    const rating = Number(vals[cols.indexOf("rating")] ?? 0), src = vals[cols.indexOf("rating_source_url")] ?? "NULL";
    if (rating > 0 && !/^'https:\/\//.test(src)) { bad++; console.error(`FAIL ${f}: rating ${rating} without rating_source_url (${vals[cols.indexOf("id")]})`); }
  }
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const [k, v] of Object.entries(pkg.scripts)) if (/--remote/.test(v) && /contractors\.sql/.test(v)) { bad++; console.error(`FAIL script ${k} loads the dev seed remotely`); }

// Launch rating check: every real contractor is stored at zero with no source link.
const real = readFileSync("seed/contractors-johnston-real.sql", "utf8");
const realRows = [...real.matchAll(/INSERT INTO contractors\s*\(([^)]*)\)\s*VALUES\s*\((.*)\);/gi)];
let nonzero = 0;
for (const m of realRows) {
  const cols = m[1].split(",").map((c) => c.trim()), vals = splitVals(m[2]);
  const rating = Number(vals[cols.indexOf("rating")] ?? 0);
  const reviews = Number(vals[cols.indexOf("review_count")] ?? 0);
  const src = vals[cols.indexOf("rating_source_url")] ?? "NULL";
  if (rating !== 0 || reviews !== 0 || src !== "NULL") nonzero++;
}
if (!realRows.length) { bad++; console.error("FAIL launch rating check: real contractor seed is empty"); }
if (nonzero) { bad++; console.error(`FAIL launch rating check: ${nonzero} contractors are not zeroed`); }
if (bad) { console.error("Pre-deploy check failed."); process.exit(1); }
console.log(`Pre-deploy check passed (${files.length} files scanned).`);
console.log(`Launch rating check passed (${realRows.length} contractors, every rating 0, no source link).`);
