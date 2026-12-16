/** Small query surface shared by the app, the purge job, and tests. Placeholders are `?`. */
export interface Statement {
  bind(...args: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface Sql {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<void>;
  exec(sql: string): Promise<void>;
}

export interface QueryResult {
  rows: Record<string, unknown>[];
  rowCount: number;
}

export interface Driver {
  query(sql: string, params: unknown[]): Promise<QueryResult>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
}

export function toPg(sql: string): string {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

export function wrap(driver: Driver): Sql {
  const prepare = (sql: string): Statement => {
    const text = toPg(sql);
    const st: Statement = {
      bind(...args: unknown[]) {
        return {
          bind: st.bind,
          all: () => queryAll(text, args),
          first: () => queryFirst(text, args),
          run: () => queryRun(text, args),
        };
      },
      all: () => queryAll(text, []),
      first: () => queryFirst(text, []),
      run: () => queryRun(text, []),
    };
    return st;
  };
  async function queryAll<T>(text: string, args: unknown[]): Promise<{ results: T[] }> {
    const res = await driver.query(text, args);
    return { results: res.rows as T[] };
  }
  async function queryFirst<T>(text: string, args: unknown[]): Promise<T | null> {
    const res = await driver.query(text, args);
    return (res.rows[0] as T | undefined) ?? null;
  }
  async function queryRun(text: string, args: unknown[]): Promise<{ meta: { changes: number } }> {
    const res = await driver.query(text, args);
    return { meta: { changes: res.rowCount } };
  }
  return {
    prepare,
    async batch(statements: Statement[]) {
      await driver.transaction(async () => {
        for (const statement of statements) await statement.run();
      });
    },
    exec: (sql) => driver.exec(sql),
  };
}
