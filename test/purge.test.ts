import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { openMemoryDb } from "../src/db";
import { purgeExpired } from "../src/purge";
import type { Sql } from "../src/sql";

const H = 3600_000;
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

async function count(db: Sql, table: string) {
  const row = await db.prepare(`SELECT COUNT(*)::int AS n FROM ${table}`).first<{ n: number }>();
  return Number(row?.n ?? 0);
}

async function seed(db: Sql, id: string, created: Date) {
  await db.prepare(`INSERT INTO contractors (id, contact_name, business_name, email, phone, zip, service_radius_miles, rating, review_count, source, created_at)
    VALUES ('c1','A','B','c@example.com','555','27520',30,0,0,'seed','2026-01-01') ON CONFLICT (id) DO NOTHING`).run();
  await db.prepare(`INSERT INTO quote_requests (id, homeowner_name, email, phone, zip, category, description, status, verification_token_hash, photo_access_token, created_at, submitter_ip)
    VALUES (?, 'Pat', 'pat@x.com', '555', '27520', 'hvac', 'desc', 'notified', ?, 'tok', ?, '1.2.3.4')`).bind(id, "h" + id, created.toISOString()).run();
  for (const n of [1, 2, 3]) {
    await db.prepare(`INSERT INTO quote_photos (id, request_id, storage_key, content_type, byte_size, original_name, bytes)
      VALUES (?, ?, ?, 'image/png', 4, 'a.png', ?)`).bind(`${id}-${n}`, id, `requests/${id}/${n}`, png).run();
  }
  await db.prepare(`INSERT INTO quote_notifications (id, request_id, contractor_id, score, distance_miles, rating_component, volume_component, proximity_component, sent_at)
    VALUES (?, ?, 'c1', 1, 1, 1, 1, 1, ?)`).bind("n" + id, id, created.toISOString()).run();
  await db.prepare(`INSERT INTO email_outbox (id, to_address, reply_to, subject, html, text_body, kind, request_id, created_at)
    VALUES (?, 'c@example.com', null, 's', 'h', 't', 'contractor_lead', ?, ?)`).bind("e" + id, id, created.toISOString()).run();
}

const envFor = (db: Sql) => ({
  DB: db, ENVIRONMENT: "development", EMAIL_PROVIDER: "console", EMAIL_FROM: "x",
  PUBLIC_BASE_URL: "http://127.0.0.1:8787", TURNSTILE_SITE_KEY: "k", TURNSTILE_SECRET_KEY: "s",
  showOutbox: true, production: false,
});

describe("48h purge", () => {
  const now = new Date("2026-10-31T12:00:00Z");
  it("hard-deletes old requests, related rows and photo bytes; keeps new ones, contractors and stats", async () => {
    const db = await openMemoryDb();
    await seed(db, "old", new Date(now.getTime() - 49 * H));
    await seed(db, "new", new Date(now.getTime() - 47 * H));
    await db.prepare(`INSERT INTO rate_limit_buckets (bucket_key, window_start, count) VALUES ('quote:email:pat@x.com', ?, 1)`).bind(Math.floor((now.getTime() - 72 * H) / 1000)).run();
    const r = await purgeExpired({ DB: db }, now);
    expect(r).toMatchObject({ requests: 1, photos: 3, storageDeleted: 3, storageSkipped: false });
    const left = await db.prepare("SELECT id FROM quote_requests").all<{ id: string }>();
    expect(left.results).toEqual([{ id: "new" }]);
    expect(await count(db, "quote_photos")).toBe(3);
    expect(await count(db, "quote_notifications")).toBe(1);
    expect(await count(db, "email_outbox")).toBe(1);
    expect(await count(db, "rate_limit_buckets")).toBe(0);
    expect(await count(db, "contractors")).toBe(1);
    const keys = await db.prepare("SELECT storage_key FROM quote_photos").all<{ storage_key: string }>();
    expect(keys.results.every((k) => k.storage_key.startsWith("requests/new/"))).toBe(true);
    const stats = await db.prepare("SELECT day, category, count FROM request_stats").all();
    expect(stats.results).toEqual([{ day: "2026-10-29", category: "hvac", count: 1 }]);
    expect(await purgeExpired({ DB: db }, now)).toMatchObject({ requests: 0 });
  });
  it("photo link for a purged request shows 'Photos expired after 2 days'", async () => {
    const db = await openMemoryDb();
    const res = await worker.fetch(new Request("https://q/photos/gone/1?t=x"), envFor(db));
    expect(res.status).toBe(410);
    expect(await res.text()).toContain("Photos expired after 2 days");
  });
  it("scheduled handler runs the purge", async () => {
    const db = await openMemoryDb();
    await seed(db, "old", new Date(Date.now() - 49 * H));
    const waits: Promise<unknown>[] = [];
    await worker.scheduled!({}, envFor(db), { waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
    expect(await count(db, "quote_requests")).toBe(0);
    expect(await count(db, "quote_photos")).toBe(0);
  });
  it("admin page needs Grok Build sign-in", async () => {
    const db = await openMemoryDb();
    process.env.CURSOR_APP_ID = "app_test";
    try {
      const denied = await worker.fetch(new Request("https://q/admin"), envFor(db));
      expect(denied.status).toBe(401);
      expect(await denied.text()).toContain("Sign in required");
      const forged = await worker.fetch(new Request("https://q/admin", { headers: { "x-cursor-identity-v2": "not-a-token" } }), envFor(db));
      expect(forged.status).toBe(401);
    } finally {
      delete process.env.CURSOR_APP_ID;
    }
    const local = await worker.fetch(new Request("https://q/admin"), envFor(db));
    expect(local.status).toBe(200);
    expect(await local.text()).toContain("Signed in as Local owner");
  });
});
