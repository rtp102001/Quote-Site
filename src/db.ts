import { readdir, readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { wrap, type Driver, type Sql } from "./sql";

let appDb: Promise<Sql> | undefined;

/** Database for the running app. Hosted Postgres when DATABASE_URL is set, otherwise a local PGlite. */
export function getDb(): Promise<Sql> {
  appDb ??= openAppDb().catch((error: unknown) => {
    appDb = undefined;
    throw error;
  });
  return appDb;
}

async function openAppDb(): Promise<Sql> {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (url !== "") {
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    return wrap(pgDriver(pool));
  }
  const db = await openMemoryDb();
  await seedIfEmpty(db);
  return db;
}

export async function openMemoryDb(): Promise<Sql> {
  const pglite = new PGlite();
  const driver = pgliteDriver(pglite);
  const files = (await readdir("migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) await pglite.exec(await readFile(`migrations/${file}`, "utf8"));
  return wrap(driver);
}

export async function seedIfEmpty(db: Sql): Promise<number> {
  const row = await db.prepare("SELECT COUNT(*)::int AS n FROM contractors").first<{ n: number }>();
  if (Number(row?.n ?? 0) > 0) return 0;
  await db.exec(readFileSync("seed/contractors-johnston-real.sql", "utf8"));
  const after = await db.prepare("SELECT COUNT(*)::int AS n FROM contractors").first<{ n: number }>();
  return Number(after?.n ?? 0);
}

function pgliteDriver(db: PGlite): Driver {
  return {
    async query(sql, params) {
      const res = await db.query<Record<string, unknown>>(sql, params as never[]);
      const rowCount = typeof res.affectedRows === "number" ? res.affectedRows : res.rows.length;
      return { rows: res.rows, rowCount };
    },
    exec: (sql) => db.exec(sql).then(() => undefined),
    async transaction(fn) {
      await db.exec("BEGIN");
      try {
        const out = await fn();
        await db.exec("COMMIT");
        return out;
      } catch (error) {
        await db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

function pgDriver(pool: pg.Pool): Driver {
  let client: pg.PoolClient | null = null;
  const driver: Driver = {
    async query(sql, params) {
      const res = await (client ?? pool).query(sql, params as never[]);
      return { rows: res.rows as Record<string, unknown>[], rowCount: res.rowCount ?? 0 };
    },
    async exec(sql) {
      await (client ?? pool).query(sql);
    },
    async transaction(fn) {
      const held = await pool.connect();
      client = held;
      try {
        await held.query("BEGIN");
        const out = await fn();
        await held.query("COMMIT");
        return out;
      } catch (error) {
        await held.query("ROLLBACK");
        throw error;
      } finally {
        client = null;
        held.release();
      }
    },
  };
  return driver;
}
