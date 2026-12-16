// Retention: every homeowner request (contact info, ZIP, description, tokens,
// photos, match rows, email copies) is hard-deleted 48h after it was created.
// Photo bytes live in quote_photos and are deleted with those rows.
import type { Sql } from "./sql";

export const RETENTION_HOURS = 48;
const BATCH = 200;

export interface PurgeEnv { DB: Sql }
export interface PurgeResult { requests: number; photos: number; storageDeleted: number; storageSkipped: boolean }

export async function purgeExpired(env: PurgeEnv, now = new Date()): Promise<PurgeResult> {
  const cutoff = new Date(now.getTime() - RETENTION_HOURS * 3600_000).toISOString();
  const res: PurgeResult = { requests: 0, photos: 0, storageDeleted: 0, storageSkipped: false };
  const { results: reqs } = await env.DB.prepare(
    "SELECT id, category, substr(created_at,1,10) AS day FROM quote_requests WHERE created_at < ? LIMIT ?",
  ).bind(cutoff, BATCH).all<{ id: string; category: string; day: string }>();
  if (reqs.length) {
    const ids = reqs.map((r) => r.id);
    const ph = `(${ids.map(() => "?").join(",")})`;
    const { results: photos } = await env.DB.prepare(`SELECT id FROM quote_photos WHERE request_id IN ${ph}`).bind(...ids).all<{ id: string }>();
    res.photos = photos.length;
    res.storageDeleted = photos.length;
    const counts = new Map<string, { day: string; category: string; n: number }>();
    for (const r of reqs) {
      const k = `${r.day}|${r.category}`;
      const c = counts.get(k) ?? { day: r.day, category: r.category, n: 0 };
      c.n++;
      counts.set(k, c);
    }
    await env.DB.batch([
      ...[...counts.values()].map((c) => env.DB.prepare(
        "INSERT INTO request_stats (day, category, count) VALUES (?, ?, ?) ON CONFLICT(day, category) DO UPDATE SET count = request_stats.count + excluded.count",
      ).bind(c.day, c.category, c.n)),
      env.DB.prepare(`DELETE FROM quote_photos WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM quote_notifications WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM email_outbox WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM quote_requests WHERE id IN ${ph}`).bind(...ids),
    ]);
    res.requests = ids.length;
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM email_outbox WHERE created_at < ?").bind(cutoff),
    env.DB.prepare("DELETE FROM rate_limit_buckets WHERE window_start < ?").bind(Math.floor((now.getTime() - RETENTION_HOURS * 3600_000) / 1000)),
  ]);
  return res;
}

/** Run the purge at most once an hour, so expiry still happens if the cron runner is quiet. */
export async function purgeIfDue(env: PurgeEnv, now = new Date()): Promise<PurgeResult | null> {
  const cutoff = new Date(now.getTime() - 3600_000).toISOString();
  const claim = await env.DB.prepare(
    "UPDATE maintenance SET last_purge_at = ? WHERE id = 'purge' AND last_purge_at < ?",
  ).bind(now.toISOString(), cutoff).run();
  if (!claim.meta.changes) return null;
  return purgeExpired(env, now);
}
