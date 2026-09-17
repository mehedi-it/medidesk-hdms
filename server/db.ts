export interface PreparedStatement {
  bind(...params: unknown[]): PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number; last_row_id: number | bigint } }>;
}

export interface DbAdapter {
  prepare(sql: string): PreparedStatement;
  exec(sql: string): Promise<void>;
  batch(statements: PreparedStatement[]): Promise<unknown[]>;
}

/**
 * Wraps Node.js built-in `node:sqlite` DatabaseSync into a Cloudflare D1-compatible
 * async interface so the same Hono routes run in both local offline mode and D1.
 */
export async function createLocalSqliteAdapter(dbPath: string): Promise<DbAdapter> {
  const { DatabaseSync } = await import('node:sqlite');
  const fs = await import('node:fs');
  const path = await import('node:path');

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  const wrapStatement = (sql: string, bound: unknown[] = []): PreparedStatement => {
    const stmt = db.prepare(sql);
    return {
      bind(...params: unknown[]) {
        return wrapStatement(sql, params);
      },
      async all<T = Record<string, unknown>>() {
        const rows = stmt.all(...(bound as never[])) as T[];
        return { results: rows };
      },
      async first<T = Record<string, unknown>>() {
        const row = stmt.get(...(bound as never[])) as T | undefined;
        return row ?? null;
      },
      async run() {
        const info = stmt.run(...(bound as never[]));
        return {
          meta: {
            changes: Number(info.changes),
            last_row_id: info.lastInsertRowid,
          },
        };
      },
    };
  };

  return {
    prepare(sql: string) {
      return wrapStatement(sql);
    },
    async exec(sql: string) {
      db.exec(sql);
    },
    async batch(statements: PreparedStatement[]) {
      const results: unknown[] = [];
      db.exec('BEGIN TRANSACTION;');
      try {
        for (const stmt of statements) {
          results.push(await stmt.run());
        }
        db.exec('COMMIT;');
        return results;
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    },
  };
}
