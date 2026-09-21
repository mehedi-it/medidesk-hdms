import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const billingRoutes = new Hono<AppEnv>();

billingRoutes.get('/', async (c) => {
  const db = c.get('db');
  const q = (c.req.query('q') || '').trim();

  if (q) {
    const res = await db
      .prepare(
        `SELECT i.*, p.full_name AS patient_name, p.mobile_no, p.gender, p.dob, r.name AS referrer_name
         FROM invoices i
         JOIN patients p ON p.patient_id = i.patient_id
         LEFT JOIN referrers_pc r ON r.id = i.referrer_id
         WHERE i.invoice_no LIKE ? OR i.barcode LIKE ? OR p.mobile_no LIKE ? OR p.full_name LIKE ?
         ORDER BY i.id DESC LIMIT 50`
      )
      .bind(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`)
      .all();
    return c.json({ invoices: res.results });
  }

  const res = await db
    .prepare(
      `SELECT i.*, p.full_name AS patient_name, p.mobile_no, p.gender, p.dob, r.name AS referrer_name
       FROM invoices i
       JOIN patients p ON p.patient_id = i.patient_id
       LEFT JOIN referrers_pc r ON r.id = i.referrer_id
       ORDER BY i.id DESC LIMIT 50`
    )
    .all();

  return c.json({ invoices: res.results });
});

billingRoutes.get('/by-barcode/:barcode', async (c) => {
  const db = c.get('db');
  const barcode = c.req.param('barcode').trim();

  const invoice = await db
    .prepare(
      `SELECT i.*, p.full_name AS patient_name, p.mobile_no, p.gender, p.dob, r.name AS referrer_name
       FROM invoices i
       JOIN patients p ON p.patient_id = i.patient_id
       LEFT JOIN referrers_pc r ON r.id = i.referrer_id
       WHERE i.barcode = ? OR i.invoice_no = ?`
    )
    .bind(barcode, barcode)
    .first();

  if (!invoice) {
    return c.json({ error: 'Invoice not found' }, 404);
  }

  const items = await db
    .prepare('SELECT * FROM invoice_items WHERE invoice_id = ?')
    .bind((invoice as { id: number }).id)
    .all();

  return c.json({ invoice, items: items.results });
});

billingRoutes.post('/', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Reception' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Reception staff or Admin can create diagnostic bills' }, 403);
  }

  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = c.get('db');
  const body = await c.req.json<{
    patient_id: string;
    referrer_id?: number | null;
    pc_id?: number | null;
    discount_amount?: number;
    discount_bearer?: 'Center' | 'Referrer' | 'Split';
    paid_amount?: number;
    payment_method?: 'Cash' | 'bKash' | 'Nagad' | 'Card';
    shift_id?: number;
    created_by?: number;
    items: Array<{ test_id: number; quantity?: number }>;
  }>();

  if (!body.patient_id || !body.items || body.items.length === 0) {
    return c.json({ error: 'patient_id and at least one test item are required' }, 400);
  }

  // Load test prices from catalog
  const testIds = body.items.map((i) => i.test_id);
  const placeholders = testIds.map(() => '?').join(',');
  const testsRes = await db
    .prepare(`SELECT * FROM tests_catalog WHERE id IN (${placeholders})`)
    .bind(...testIds)
    .all<{
      id: number;
      short_code: string;
      test_name: string;
      category: 'Pathology' | 'Imaging';
      price: number;
    }>();

  const testMap = new Map(testsRes.results.map((t) => [t.id, t]));
  const resolvedItems = body.items
    .map((item) => {
      const t = testMap.get(item.test_id);
      if (!t) return null;
      const qty = Math.max(1, Number(item.quantity ?? 1));
      return {
        test_id: t.id,
        test_code: t.short_code,
        test_name: t.test_name,
        category: t.category,
        unit_price: t.price,
        quantity: qty,
        line_total: t.price * qty,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (resolvedItems.length === 0) {
    return c.json({ error: 'No valid tests found' }, 400);
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.line_total, 0);
  const discountAmount = Math.max(0, Math.min(subtotal, Number(body.discount_amount ?? 0)));
  const discountBearer = body.discount_bearer || 'Center';
  const netPayable = Math.max(0, subtotal - discountAmount);
  const paidAmount = Math.max(0, Math.min(netPayable, Number(body.paid_amount ?? netPayable)));
  const dueAmount = Math.max(0, netPayable - paidAmount);
  const paymentMethod = body.payment_method || 'Cash';

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const seqNum = Math.floor(100 + Math.random() * 900);
  const tsTail = String(Date.now()).slice(-4);
  const invoiceNo = `INV-${dateTag}-${tsTail}`;
  const barcode = `HDMS${dateTag.slice(2)}${tsTail}${seqNum}`.slice(0, 14);

  // Insert invoice first to get invoice_id, then batch items + lab samples + commissions + cash ledger
  const invRes = await db
    .prepare(
      `INSERT INTO invoices
       (invoice_no, patient_id, referrer_id, pc_id, subtotal, discount_amount, discount_bearer, net_payable, paid_amount, due_amount, payment_method, barcode, shift_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      invoiceNo,
      body.patient_id,
      body.referrer_id || null,
      body.pc_id || null,
      subtotal,
      discountAmount,
      discountBearer,
      netPayable,
      paidAmount,
      dueAmount,
      paymentMethod,
      barcode,
      shiftId,
      body.created_by || 2
    )
    .run();

  const invoiceId = Number(invRes.meta.last_row_id);

  // Build atomic batch for items, lab samples, commissions, and cash ledger
  const batchStmts = [];

  for (let idx = 0; idx < resolvedItems.length; idx++) {
    const item = resolvedItems[idx];
    const itemRes = await db
      .prepare(
        `INSERT INTO invoice_items (invoice_id, test_id, test_code, test_name, category, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        invoiceId,
        item.test_id,
        item.test_code,
        item.test_name,
        item.category,
        item.unit_price,
        item.quantity,
        item.line_total
      )
      .run();

    const itemId = Number(itemRes.meta.last_row_id);
    const sampleBarcode = `SMP-${dateTag.slice(2)}-${tsTail}${String.fromCharCode(65 + (idx % 26))}`;

    batchStmts.push(
      db
        .prepare(
          `INSERT INTO lab_samples_reports (invoice_id, invoice_item_id, patient_id, test_id, sample_barcode, status)
           VALUES (?, ?, ?, ?, ?, 'Billed')`
        )
        .bind(invoiceId, itemId, body.patient_id, item.test_id, sampleBarcode)
    );
  }

  // Commission calculation if referrer_id is present
  const commTargetId = body.referrer_id || body.pc_id;
  if (commTargetId) {
    const ref = await db
      .prepare('SELECT * FROM referrers_pc WHERE id = ?')
      .bind(commTargetId)
      .first<{ id: number; pathology_commission_pct: number; imaging_commission_pct: number }>();

    if (ref) {
      const pathGross = resolvedItems
        .filter((i) => i.category === 'Pathology')
        .reduce((s, i) => s + i.line_total, 0);
      const imgGross = resolvedItems
        .filter((i) => i.category === 'Imaging')
        .reduce((s, i) => s + i.line_total, 0);

      const refDiscountShare =
        discountBearer === 'Referrer' ? discountAmount : discountBearer === 'Split' ? discountAmount * 0.5 : 0;

      if (pathGross > 0) {
        const commAmt = (pathGross * ref.pathology_commission_pct) / 100;
        const ded = subtotal > 0 ? refDiscountShare * (pathGross / subtotal) : 0;
        const netComm = Math.max(0, commAmt - ded);
        batchStmts.push(
          db
            .prepare(
              `INSERT INTO commission_ledger
               (referrer_id, invoice_id, category, gross_amount, commission_pct, commission_amount, discount_deduction, net_commission, payout_status, shift_id)
               VALUES (?, ?, 'Pathology', ?, ?, ?, ?, ?, 'Pending', ?)`
            )
            .bind(ref.id, invoiceId, pathGross, ref.pathology_commission_pct, commAmt, ded, netComm, shiftId)
        );
      }

      if (imgGross > 0) {
        const commAmt = (imgGross * ref.imaging_commission_pct) / 100;
        const ded = subtotal > 0 ? refDiscountShare * (imgGross / subtotal) : 0;
        const netComm = Math.max(0, commAmt - ded);
        batchStmts.push(
          db
            .prepare(
              `INSERT INTO commission_ledger
               (referrer_id, invoice_id, category, gross_amount, commission_pct, commission_amount, discount_deduction, net_commission, payout_status, shift_id)
               VALUES (?, ?, 'Imaging', ?, ?, ?, ?, ?, 'Pending', ?)`
            )
            .bind(ref.id, invoiceId, imgGross, ref.imaging_commission_pct, commAmt, ded, netComm, shiftId)
        );
      }
    }
  }

  if (paidAmount > 0) {
    batchStmts.push(
      db
        .prepare(
          `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
           VALUES (?, 'Cash_In', 'New_Bill', 'invoice', ?, ?, ?, ?, ?)`
        )
        .bind(shiftId, invoiceNo, paidAmount, paymentMethod, `Diagnostic Bill ${invoiceNo}`, body.created_by || 2)
    );
  }

  if (batchStmts.length > 0) {
    await db.batch(batchStmts);
  }

  const createdInvoice = await db.prepare('SELECT * FROM invoices WHERE id = ?').bind(invoiceId).first();
  return c.json({ invoice: createdInvoice, items: resolvedItems }, 201);
});

billingRoutes.post('/:id/collect-due', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Reception' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Reception staff or Admin can collect dues' }, 403);
  }

  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = c.get('db');
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{
    amount: number;
    payment_method?: 'Cash' | 'bKash' | 'Nagad' | 'Card';
    shift_id?: number;
    collected_by?: number;
  }>();

  const invoice = await db
    .prepare('SELECT * FROM invoices WHERE id = ?')
    .bind(id)
    .first<{ id: number; invoice_no: string; paid_amount: number; due_amount: number }>();

  if (!invoice) {
    return c.json({ error: 'Invoice not found' }, 404);
  }

  const collectAmt = Math.max(0, Math.min(invoice.due_amount, Number(body.amount || 0)));
  if (collectAmt <= 0) {
    return c.json({ error: 'Collection amount must be greater than 0' }, 400);
  }

  const newPaid = invoice.paid_amount + collectAmt;
  const newDue = Math.max(0, invoice.due_amount - collectAmt);
  const method = body.payment_method || 'Cash';

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  await db.batch([
    db
      .prepare('UPDATE invoices SET paid_amount = ?, due_amount = ? WHERE id = ?')
      .bind(newPaid, newDue, id),
    db
      .prepare(
        `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
         VALUES (?, 'Cash_In', 'Due_Collection', 'invoice', ?, ?, ?, ?, ?)`
      )
      .bind(shiftId, invoice.invoice_no, collectAmt, method, `Due Collection for ${invoice.invoice_no}`, body.collected_by || 2),
  ]);

  const updated = await db.prepare('SELECT * FROM invoices WHERE id = ?').bind(id).first();
  return c.json({ invoice: updated });
});

