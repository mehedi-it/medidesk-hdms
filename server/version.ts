import type { DbAdapter } from './db';

export async function getCatalogVersion(db: DbAdapter): Promise<string> {
  try {
    const row = await db
      .prepare("SELECT value FROM system_settings WHERE key = 'catalog_version' LIMIT 1")
      .first<{ value: string }>();
    return row?.value || String(Date.now());
  } catch {
    return String(Date.now());
  }
}

export async function bumpCatalogVersion(db: DbAdapter): Promise<string> {
  const nextVer = String(Date.now());
  try {
    await db
      .prepare(
        `INSERT INTO system_settings (key, value, updated_at)
         VALUES ('catalog_version', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind(nextVer)
      .run();
  } catch {
    // Graceful fallback if table is unavailable
  }
  return nextVer;
}

