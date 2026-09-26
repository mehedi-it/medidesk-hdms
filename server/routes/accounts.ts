import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const accountsRoutes = new Hono<AppEnv>();

accountsRoutes.get('/summary', async (c) => {
  const db = c.get('db');
  const shiftIdParam = c.req.query('shift_id');

  const shift = shiftIdParam
    ? await db.prepare('SELECT s.*, u.full_name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id = ?').bind(Number(shiftIdParam)).first<Record<string, unknown>>()
    : await db.prepare("SELECT s.*, u.full_name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id ORDER BY s.id DESC LIMIT 1").first<Record<string, unknown>>();

  const shiftId = Number((shift as { id?: number } | null)?.id ?? 2);

  const [ledgerRes, categoryTotals, dueInvoices, shiftsList] = await Promise.all([
    db
      .prepare(
        `SELECT cl.*, u.full_name AS staff_name
         FROM cash_ledger cl
         LEFT JOIN users u ON u.id = cl.created_by
         WHERE cl.shift_id = ?
         ORDER BY cl.id DESC LIMIT 100`
      )
      .bind(shiftId)
      .all(),
    db
      .prepare(
        `SELECT direction, category, COALESCE(SUM(amount), 0) AS total
         FROM cash_ledger
         WHERE shift_id = ?
         GROUP BY direction, category`
      )
      .bind(shiftId)
      .all<{ direction: string; category: string; total: number }>(),
    db
      .prepare(
        `SELECT i.*, p.full_name AS patient_name, p.mobile_no
         FROM invoices i
         JOIN patients p ON p.patient_id = i.patient_id
         WHERE i.due_amount > 0
         ORDER BY i.id DESC LIMIT 30`
      )
      .all(),
    db
      .prepare('SELECT s.*, u.full_name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id ORDER BY s.id DESC LIMIT 10')
      .all(),
  ]);

  const sumBy = (dir: string, cat?: string) =>
    categoryTotals.results
      .filter((r) => r.direction === dir && (!cat || r.category === cat))
      .reduce((s, r) => s + r.total, 0);

  const openingCash = Number((shift as { opening_cash?: number } | null)?.opening_cash ?? 0);
  const totalCashIn = sumBy('Cash_In');
  const totalCashOut = sumBy('Cash_Out');
  const netHandover = openingCash + totalCashIn - totalCashOut;

  return c.json({
    shift,
    shifts: shiftsList.results,
    breakdown: {
      openingCash,
      newBills: sumBy('Cash_In', 'New_Bill'),
      dueCollections: sumBy('Cash_In', 'Due_Collection'),
      doctorFees: sumBy('Cash_In', 'Doctor_Chamber_Fee'),
      pharmacySales: sumBy('Cash_In', 'Pharmacy_POS'),
      doctorPayouts: sumBy('Cash_Out', 'Doctor_Payout'),
      pcCommissions: sumBy('Cash_Out', 'PC_Commission'),
      refunds: sumBy('Cash_Out', 'Refund'),
      pettyExpenses: sumBy('Cash_Out', 'Petty_Expense'),
      totalCashIn,
      totalCashOut,
      netHandover,
    },
    ledger: ledgerRes.results,
    dueInvoices: dueInvoices.results,
  });
});

accountsRoutes.post('/expense', async (c) => {
  const db = c.get('db');
  const body = await c.req.json<{
    shift_id?: number;
    amount: number;
    description: string;
    category?: 'Petty_Expense' | 'Refund';
    created_by?: number;
  }>();

  if (!body.amount || !body.description) {
    return c.json({ error: 'amount and description are required' }, 400);
  }

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  await db
    .prepare(
      `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
       VALUES (?, 'Cash_Out', ?, 'expense', ?, ?, 'Cash', ?, ?)`
    )
    .bind(
      shiftId,
      body.category || 'Petty_Expense',
      `EXP-${String(Date.now()).slice(-5)}`,
      Number(body.amount),
      body.description.trim(),
      body.created_by || 2
    )
    .run();

  return c.json({ ok: true }, 201);
});

accountsRoutes.post('/handover', async (c) => {
  const db = c.get('db');
  const body = await c.req.json<{
    shift_id: number;
    closing_cash: number;
    expected_cash: number;
    handover_notes?: string;
  }>();

  const variance = Number(body.closing_cash) - Number(body.expected_cash);
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

  await db
    .prepare(
      `UPDATE shifts
       SET closing_cash = ?, expected_cash = ?, variance_amount = ?, status = 'Handed_Over', ended_at = ?, handover_notes = ?
       WHERE id = ?`
    )
    .bind(body.closing_cash, body.expected_cash, variance, now, body.handover_notes || '', body.shift_id)
    .run();

  return c.json({ ok: true, variance });
});

