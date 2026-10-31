// Retention: every homeowner request (contact info, ZIP, description, tokens,
// photos, match rows, email copies) is hard-deleted 48h after it was created.
export const RETENTION_HOURS = 48;
const BATCH = 200;

export interface PurgeEnv { DB: D1Database; PHOTOS?: R2Bucket }
export interface PurgeResult { requests: number; photos: number; r2Deleted: number; r2Skipped: boolean }

export async function purgeExpired(env: PurgeEnv, now = new Date()): Promise<PurgeResult> {
  const cutoff = new Date(now.getTime() - RETENTION_HOURS * 3600_000).toISOString();
  const res: PurgeResult = { requests: 0, photos: 0, r2Deleted: 0, r2Skipped: !env.PHOTOS };
  const { results: reqs } = await env.DB.prepare(
    "SELECT id, category, substr(created_at,1,10) AS day FROM quote_requests WHERE created_at < ? LIMIT ?",
  ).bind(cutoff, BATCH).all<{ id: string; category: string; day: string }>();
  if (reqs.length) {
    const ids = reqs.map((r) => r.id);
    const ph = `(${ids.map(() => "?").join(",")})`;
    const { results: photos } = await env.DB.prepare(`SELECT r2_key FROM quote_photos WHERE request_id IN ${ph}`).bind(...ids).all<{ r2_key: string }>();
    res.photos = photos.length;
    if (env.PHOTOS && photos.length) {
      await env.PHOTOS.delete(photos.map((p) => p.r2_key));
      res.r2Deleted = photos.length;
    }
    const counts = new Map<string, { day: string; category: string; n: number }>();
    for (const r of reqs) {
      const k = `${r.day}|${r.category}`;
      const c = counts.get(k) ?? { day: r.day, category: r.category, n: 0 };
      c.n++; counts.set(k, c);
    }
    await env.DB.batch([
      ...[...counts.values()].map((c) => env.DB.prepare(
        "INSERT INTO request_stats (day, category, count) VALUES (?, ?, ?) ON CONFLICT(day, category) DO UPDATE SET count = count + excluded.count",
      ).bind(c.day, c.category, c.n)),
      env.DB.prepare(`DELETE FROM quote_photos WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM quote_notifications WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM email_outbox WHERE request_id IN ${ph}`).bind(...ids),
      env.DB.prepare(`DELETE FROM quote_requests WHERE id IN ${ph}`).bind(...ids),
    ]);
    res.requests = ids.length;
  }
  // Outbox copies without a request id (e.g. contractor welcome) and stale rate-limit windows.
  await env.DB.batch([
    env.DB.prepare("DELETE FROM email_outbox WHERE created_at < ?").bind(cutoff),
    env.DB.prepare("DELETE FROM rate_limit_buckets WHERE window_start < ?").bind(Math.floor((now.getTime() - RETENTION_HOURS * 3600_000) / 1000)),
  ]);
  return res;
}
