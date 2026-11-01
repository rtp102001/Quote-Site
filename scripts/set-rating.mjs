// Prints SQL to record a contractor's public rating with its source. Usage:
//   node scripts/set-rating.mjs <contractor_id> <rating 0-5> <review_count> <https source URL> [--apply-local]
// --apply-local runs it against the LOCAL D1 only. Never use --remote without Ryan's approval.
import { execFileSync } from "node:child_process";
const [id, r, n, url, flag] = process.argv.slice(2);
const rating = Number(r), count = Number(n);
if (!id || !(rating >= 0 && rating <= 5) || !Number.isInteger(count) || count < 0 || !/^https:\/\/\S+$/.test(url ?? "")) {
  console.error("Usage: <id> <rating 0-5> <review_count> <https source URL> [--apply-local]"); process.exit(1);
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sql = `UPDATE contractors SET rating = ${rating}, review_count = ${count}, rating_source_url = ${q(url)}, rating_checked_at = ${q(new Date().toISOString())} WHERE id = ${q(id)};`;
console.log(sql);
if (flag === "--apply-local") execFileSync("npx", ["wrangler", "d1", "execute", "quotelocal", "--local", `--command=${sql}`], { stdio: "inherit" });
