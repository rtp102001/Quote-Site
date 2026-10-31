// @ts-ignore node builtins (no @types/node in this Workers project)
import { readFileSync } from "node:fs";
// @ts-ignore
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { purgeExpired } from "../src/purge";

/** Real SQLite behind a minimal D1-shaped adapter, with both migrations applied. */
function d1() {
  const raw = new DatabaseSync(":memory:");
  for (const f of ["0001_init.sql", "0002_retention.sql"]) raw.exec(readFileSync(`migrations/${f}`, "utf8"));
  const prep = (sql: string) => {
    const st: any = { a: [] as unknown[], bind(...a: unknown[]) { st.a = a; return st; },
      async all() { return { results: raw.prepare(sql).all(...(st.a as any[])) }; },
      async first() { return raw.prepare(sql).get(...(st.a as any[])) ?? null; },
      async run() { raw.prepare(sql).run(...(st.a as any[])); return { meta: {} }; } };
    return st;
  };
  return { raw, db: { prepare: prep, async batch(s: any[]) { for (const x of s) await x.run(); } } as any };
}
function r2() {
  const objs = new Map<string, string>();
  return { objs, bucket: { async delete(k: string | string[]) { for (const x of [k].flat()) objs.delete(x); },
    async get(k: string) { return objs.has(k) ? { body: objs.get(k), httpMetadata: { contentType: "image/png" } } : null; } } as any };
}
const H = 3600_000;
function seed(raw: DatabaseSync, id: string, created: Date, bucket?: Map<string, string>) {
  raw.prepare(`INSERT OR IGNORE INTO contractors VALUES ('c1','A','B','c@example.com','555','27520',30,4.5,10,'seed','2026-01-01')`).run();
  raw.prepare(`INSERT INTO quote_requests VALUES (?, 'Pat', 'pat@x.com', '555', '27520', 'hvac', 'desc', 'notified', ?, 'tok', ?, null, '1.2.3.4')`).run(id, "h" + id, created.toISOString());
  for (const n of [1, 2, 3]) {
    raw.prepare(`INSERT INTO quote_photos VALUES (?, ?, ?, 'image/png', 1, 'a.png')`).run(`${id}-${n}`, id, `requests/${id}/${n}`);
    bucket?.set(`requests/${id}/${n}`, "img");
  }
  raw.prepare(`INSERT INTO quote_notifications VALUES (?, ?, 'c1', 1, 1, 1, 1, 1, ?)`).run("n" + id, id, created.toISOString());
  raw.prepare(`INSERT INTO email_outbox VALUES (?, 'c@example.com', null, 's', 'h', 't', 'contractor_lead', ?, ?)`).run("e" + id, id, created.toISOString());
}
const count = (raw: DatabaseSync, t: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as any).n;

describe("48h purge", () => {
  const now = new Date("2026-10-31T12:00:00Z");
  it("hard-deletes old requests, related rows and R2 photos; keeps new ones, contractors and stats", async () => {
    const { raw, db } = d1(); const { objs, bucket } = r2();
    seed(raw, "old", new Date(now.getTime() - 49 * H), objs);
    seed(raw, "new", new Date(now.getTime() - 47 * H), objs);
    raw.prepare(`INSERT INTO rate_limit_buckets VALUES ('quote:email:pat@x.com', ?, 1)`).run(Math.floor((now.getTime() - 72 * H) / 1000));
    const r = await purgeExpired({ DB: db, PHOTOS: bucket }, now);
    expect(r).toMatchObject({ requests: 1, photos: 3, r2Deleted: 3, r2Skipped: false });
    expect(raw.prepare("SELECT id FROM quote_requests").all()).toEqual([{ id: "new" }]);
    expect(count(raw, "quote_photos")).toBe(3);
    expect(count(raw, "quote_notifications")).toBe(1);
    expect(count(raw, "email_outbox")).toBe(1);
    expect(count(raw, "rate_limit_buckets")).toBe(0);
    expect(count(raw, "contractors")).toBe(1);
    expect([...objs.keys()].every((k) => k.startsWith("requests/new/"))).toBe(true);
    expect(raw.prepare("SELECT day, category, count FROM request_stats").all()).toEqual([{ day: "2026-10-29", category: "hvac", count: 1 }]);
    expect(await purgeExpired({ DB: db, PHOTOS: bucket }, now)).toMatchObject({ requests: 0 }); // idempotent
  });
  it("still purges D1 when the R2 binding is missing", async () => {
    const { raw, db } = d1();
    seed(raw, "old", new Date(now.getTime() - 50 * H));
    const r = await purgeExpired({ DB: db }, now);
    expect(r).toMatchObject({ requests: 1, r2Skipped: true, r2Deleted: 0 });
    expect(count(raw, "quote_requests")).toBe(0);
  });
  it("photo link for a purged request shows 'Photos expired after 2 days'", async () => {
    const { db } = d1();
    const res = await worker.fetch(new Request("https://q/photos/gone/1?t=x"), { DB: db } as any);
    expect(res.status).toBe(410);
    expect(await res.text()).toContain("Photos expired after 2 days");
  });
  it("scheduled handler runs the purge", async () => {
    const { raw, db } = d1();
    seed(raw, "old", new Date(Date.now() - 49 * H));
    const waits: Promise<unknown>[] = [];
    await worker.scheduled!({} as any, { DB: db } as any, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as any);
    await Promise.all(waits);
    expect(count(raw, "quote_requests")).toBe(0);
  });
});
