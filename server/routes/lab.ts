import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const labRoutes = new Hono<AppEnv>();

labRoutes.get('/samples', async (c) => {
  const db = c.get('db');
  const status = c.req.query('status');
  const q = (c.req.query('q') || '').trim();

  let sql = `
    SELECT lsr.*,
           p.full_name AS patient_name, p.mobile_no, p.gender, p.dob,
           tc.short_code, tc.test_name, tc.category, tc.department, tc.sample_type,
           i.invoice_no, i.due_amount, i.net_payable, i.paid_amount
    FROM lab_samples_reports lsr
    JOIN patients p ON p.patient_id = lsr.patient_id
    JOIN tests_catalog tc ON tc.id = lsr.test_id
    JOIN invoices i ON i.id = lsr.invoice_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (status && status !== 'All') {
    sql += ' AND lsr.status = ?';
    params.push(status);
  }
  if (q) {
    sql += ' AND (lsr.sample_barcode LIKE ? OR i.invoice_no LIKE ? OR p.full_name LIKE ? OR p.mobile_no LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY lsr.id DESC LIMIT 100';

  const res = await db.prepare(sql).bind(...params).all();
  return c.json({ samples: res.results });
});

labRoutes.patch('/samples/:id/status', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  const db = c.get('db');
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ status: string; user_id?: number }>();

  if (body.status === 'Verified' && callerRole !== 'Lab' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Lab technologists or Admin can verify results' }, 403);
  }

  const row = await db
    .prepare(
      `SELECT lsr.id, lsr.status, i.due_amount
       FROM lab_samples_reports lsr
       JOIN invoices i ON i.id = lsr.invoice_id
       WHERE lsr.id = ?`
    )
    .bind(id)
    .first<{ id: number; status: string; due_amount: number }>();

  if (!row) {
    return c.json({ error: 'Sample not found' }, 404);
  }

  if (body.status === 'Delivered' && row.due_amount > 0) {
    return c.json(
      { error: `Hard Lock: Cannot deliver or print report while invoice has due balance of ৳${row.due_amount}` },
      403
    );
  }

  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (body.status === 'Sample_Collected') {
    await db
      .prepare('UPDATE lab_samples_reports SET status = ?, collected_at = ? WHERE id = ?')
      .bind(body.status, now, id)
      .run();
  } else if (body.status === 'Verified') {
    await db
      .prepare('UPDATE lab_samples_reports SET status = ?, verified_by = ?, verified_at = ? WHERE id = ?')
      .bind(body.status, body.user_id || 3, now, id)
      .run();
  } else if (body.status === 'Delivered') {
    await db
      .prepare('UPDATE lab_samples_reports SET status = ?, delivered_at = ? WHERE id = ?')
      .bind(body.status, now, id)
      .run();
  } else {
    await db.prepare('UPDATE lab_samples_reports SET status = ? WHERE id = ?').bind(body.status, id).run();
  }

  return c.json({ ok: true });
});

labRoutes.put('/samples/:id/result', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Lab' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Lab technologists or Admin can enter or edit lab results' }, 403);
  }

  const db = c.get('db');
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{
    result_json?: string | null;
    narrative_html?: string | null;
    preprinted_pad_mode?: boolean;
    pad_top_margin_mm?: number;
    status?: 'Result_Entered' | 'Verified';
    user_id?: number;
  }>();

  const nextStatus = body.status || 'Result_Entered';
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

  await db
    .prepare(
      `UPDATE lab_samples_reports
       SET result_json = ?,
           narrative_html = ?,
           preprinted_pad_mode = ?,
           pad_top_margin_mm = ?,
           status = ?,
           entered_by = COALESCE(entered_by, ?),
           verified_by = CASE WHEN ? = 'Verified' THEN ? ELSE verified_by END,
           verified_at = CASE WHEN ? = 'Verified' THEN ? ELSE verified_at END
       WHERE id = ?`
    )
    .bind(
      body.result_json ?? null,
      body.narrative_html ?? null,
      body.preprinted_pad_mode ? 1 : 0,
      Number(body.pad_top_margin_mm ?? 35),
      nextStatus,
      body.user_id || 3,
      nextStatus,
      body.user_id || 3,
      nextStatus,
      now,
      id
    )
    .run();

  return c.json({ ok: true });
});

