import { Hono } from 'hono';
import type { AppEnv } from '../app';
import { getCatalogVersion } from '../version';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/login', async (c) => {
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = c.get('db');
  const body = await c.req.json<{
    username?: string;
    role?: string;
    shiftName?: 'Morning' | 'Evening';
    openingCash?: number;
  }>();

  const role = body.role || 'Reception';
  const shiftName = body.shiftName || 'Morning';
  const openingCash = Number(body.openingCash ?? 5000);

  let user = await db
    .prepare('SELECT id, username, full_name, role FROM users WHERE username = ? AND is_active = 1 LIMIT 1')
    .bind(body.username || '')
    .first<{ id: number; username: string; full_name: string; role: string }>();

  if (!user && role) {
    user = await db
      .prepare('SELECT id, username, full_name, role FROM users WHERE role = ? AND is_active = 1 LIMIT 1')
      .bind(role)
      .first<{ id: number; username: string; full_name: string; role: string }>();
  }

  if (!user) {
    return c.json({ error: 'No active user found' }, 404);
  }

  const today = new Date().toISOString().slice(0, 10);
  let shift = await db
    .prepare("SELECT * FROM shifts WHERE status = 'Open' AND user_id = ? ORDER BY id DESC LIMIT 1")
    .bind(user.id)
    .first<Record<string, unknown>>();

  if (!shift || shift.shift_name !== shiftName) {
    const res = await db
      .prepare(
        "INSERT INTO shifts (user_id, shift_name, shift_date, opening_cash, status) VALUES (?, ?, ?, ?, 'Open')"
      )
      .bind(user.id, shiftName, today, openingCash)
      .run();
    shift = await db
      .prepare('SELECT * FROM shifts WHERE id = ?')
      .bind(Number(res.meta.last_row_id))
      .first<Record<string, unknown>>();
  }

  return c.json({ user, shift });
});

/**
 * Lightweight catalog version check endpoint (15s edge cache)
 */
authRoutes.get('/version', async (c) => {
  const db = c.get('db');
  const version = await getCatalogVersion(db);
  c.header('Cache-Control', 'public, max-age=15, s-maxage=15, must-revalidate');
  c.header('ETag', `"${version}"`);
  return c.json({ version });
});

/**
 * Zero-Read Client Caching Bootstrap Endpoint:
 * Strict 1-minute TTL edge cache (s-maxage=60) with versioning so financial
 * data and pricing stay synchronized across reception and pharmacy POS counters.
 */
authRoutes.get('/bootstrap', async (c) => {
  const db = c.get('db');

  const [version, testsRes, doctorsRes, referrersRes, medsRes, batchesRes, shiftRow] =
    await Promise.all([
      getCatalogVersion(db),
      db.prepare('SELECT * FROM tests_catalog WHERE is_active = 1 ORDER BY short_code ASC').all(),
      db.prepare('SELECT * FROM doctors WHERE is_active = 1 ORDER BY full_name ASC').all(),
      db.prepare('SELECT * FROM referrers_pc WHERE is_active = 1 ORDER BY name ASC').all(),
      db.prepare('SELECT * FROM pharmacy_medicines WHERE is_active = 1 ORDER BY brand_name ASC').all(),
      db
        .prepare(
          'SELECT * FROM pharmacy_batches WHERE qty_available > 0 ORDER BY expiry_date ASC, id ASC'
        )
        .all(),
      db.prepare("SELECT * FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first(),
    ]);

  c.header('Cache-Control', 'public, max-age=60, s-maxage=60, must-revalidate');
  c.header('ETag', `"${version}"`);

  return c.json({
    catalog_version: version,
    syncedAt: new Date().toISOString(),
    tests_catalog: testsRes.results,
    doctors: doctorsRes.results,
    referrers_pc: referrersRes.results,
    pharmacy_medicines: medsRes.results,
    pharmacy_batches: batchesRes.results,
    activeShift: shiftRow,
  });
});
