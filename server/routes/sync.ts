import { Hono } from 'hono';
import type { AppEnv } from '../app';
import type { PreparedStatement } from '../db';

interface SyncMutation {
  id: string;
  table: string;
  op: 'upsert' | 'delete';
  recordId: string;
  payload: string;
  clientUpdatedAt: string;
}

export const syncRoutes = new Hono<AppEnv>();

syncRoutes.post('/', async (c) => {
  const db = c.get('db');
  const body = (await c.req.json().catch(() => ({}))) as { items?: SyncMutation[] };
  const items = Array.isArray(body.items) ? body.items : [];

  if (items.length === 0) {
    return c.json({ ok: true, processed: 0 });
  }

  const statements: PreparedStatement[] = [];

  for (const item of items) {
    let data: Record<string, unknown> = {};
    try {
      data = item.payload ? (JSON.parse(item.payload) as Record<string, unknown>) : {};
    } catch {
      continue;
    }

    if (item.table === 'patients') {
      if (item.op === 'delete') {
        statements.push(db.prepare('DELETE FROM patients WHERE patient_id = ?').bind(item.recordId));
      } else {
        statements.push(
          db
            .prepare(
              `INSERT INTO patients (patient_id, mobile_no, full_name, relation_tag, gender, dob, blood_group, address)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(patient_id) DO UPDATE SET
                 mobile_no = excluded.mobile_no,
                 full_name = excluded.full_name,
                 relation_tag = excluded.relation_tag,
                 gender = excluded.gender,
                 dob = excluded.dob,
                 blood_group = excluded.blood_group,
                 address = excluded.address`
            )
            .bind(
              String(data.patient_id ?? item.recordId),
              String(data.mobile_no ?? ''),
              String(data.full_name ?? ''),
              String(data.relation_tag ?? 'Self'),
              String(data.gender ?? 'Male'),
              String(data.dob ?? '1990-01-01'),
              data.blood_group ? String(data.blood_group) : null,
              data.address ? String(data.address) : null
            )
        );
      }
    } else if (item.table === 'system_settings') {
      statements.push(
        db
          .prepare(
            `INSERT INTO system_settings (key, value, updated_at)
             VALUES (?, ?, datetime('now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
          )
          .bind(String(data.key ?? item.recordId), String(data.value ?? ''))
      );
    }
  }

  if (statements.length > 0) {
    await db.batch(statements);
  }

  return c.json({ ok: true, processed: items.length, batchedStatements: statements.length });
});
