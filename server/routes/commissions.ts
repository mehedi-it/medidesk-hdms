import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const commissionsRoutes = new Hono<AppEnv>();

commissionsRoutes.get('/summary', async (c) => {
  const db = c.get('db');

  const res = await db
    .prepare(
      `SELECT r.id, r.name, r.type, r.mobile_no, r.organization,
              r.pathology_commission_pct, r.imaging_commission_pct,
              COUNT(DISTINCT cl.invoice_id) AS total_bills,
              COALESCE(SUM(cl.gross_amount), 0) AS total_gross,
              COALESCE(SUM(cl.commission_amount), 0) AS total_commission_earned,
              COALESCE(SUM(cl.discount_deduction), 0) AS total_discount_deducted,
              COALESCE(SUM(CASE WHEN cl.payout_status = 'Paid' THEN cl.net_commission ELSE 0 END), 0) AS paid_amount,
              COALESCE(SUM(CASE WHEN cl.payout_status = 'Pending' AND i.due_amount = 0 THEN cl.net_commission ELSE 0 END), 0) AS unlocked_pending,
              COALESCE(SUM(CASE WHEN cl.payout_status = 'Pending' AND i.due_amount > 0 THEN cl.net_commission ELSE 0 END), 0) AS locked_pending
       FROM referrers_pc r
       LEFT JOIN commission_ledger cl ON cl.referrer_id = r.id
       LEFT JOIN invoices i ON i.id = cl.invoice_id
       WHERE r.is_active = 1
       GROUP BY r.id
       ORDER BY unlocked_pending DESC, r.name ASC`
    )
    .all();

  return c.json({ referrers: res.results });
});

commissionsRoutes.get('/ledger', async (c) => {
  const db = c.get('db');
  const referrerId = c.req.query('referrer_id');

  let sql = `
    SELECT cl.*, r.name AS referrer_name, r.type AS referrer_type,
           i.invoice_no, i.due_amount, i.net_payable, i.discount_bearer,
           p.full_name AS patient_name
    FROM commission_ledger cl
    JOIN referrers_pc r ON r.id = cl.referrer_id
    JOIN invoices i ON i.id = cl.invoice_id
    JOIN patients p ON p.patient_id = i.patient_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (referrerId) {
    sql += ' AND cl.referrer_id = ?';
    params.push(Number(referrerId));
  }
  sql += ' ORDER BY cl.id DESC LIMIT 100';

  const res = await db.prepare(sql).bind(...params).all();
  return c.json({ ledger: res.results });
});

commissionsRoutes.post('/payout', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Admin can approve and disburse commission payouts' }, 403);
  }

  const db = c.get('db');
  const body = await c.req.json<{ referrer_id: number; shift_id?: number; paid_by?: number }>();

  if (!body.referrer_id) {
    return c.json({ error: 'referrer_id is required' }, 400);
  }

  const referrer = await db
    .prepare('SELECT * FROM referrers_pc WHERE id = ?')
    .bind(body.referrer_id)
    .first<{ id: number; name: string; type: string }>();

  if (!referrer) {
    return c.json({ error: 'Referrer not found' }, 404);
  }

  const payableRows = await db
    .prepare(
      `SELECT cl.id, cl.net_commission
       FROM commission_ledger cl
       JOIN invoices i ON i.id = cl.invoice_id
       WHERE cl.referrer_id = ? AND cl.payout_status = 'Pending' AND i.due_amount = 0`
    )
    .bind(body.referrer_id)
    .all<{ id: number; net_commission: number }>();

  if (payableRows.results.length === 0) {
    return c.json({ error: 'No unlocked pending commissions (ensure patient invoice dues are cleared)' }, 400);
  }

  const totalPayout = payableRows.results.reduce((s, r) => s + r.net_commission, 0);
  const voucherNo = `VCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(Date.now()).slice(-4)}`;
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const stmts = payableRows.results.map((r) =>
    db
      .prepare("UPDATE commission_ledger SET payout_status = 'Paid', voucher_no = ?, paid_at = ? WHERE id = ?")
      .bind(voucherNo, now, r.id)
  );

  stmts.push(
    db
      .prepare(
        `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
         VALUES (?, 'Cash_Out', 'PC_Commission', 'commission_voucher', ?, ?, 'Cash', ?, ?)`
      )
      .bind(shiftId, voucherNo, totalPayout, `Commission Payout - ${referrer.name}`, body.paid_by || 2)
  );

  await db.batch(stmts);

  return c.json({
    voucher: {
      voucher_no: voucherNo,
      referrer_name: referrer.name,
      referrer_type: referrer.type,
      entries_count: payableRows.results.length,
      total_payout: totalPayout,
      paid_at: now,
    },
  });
});

