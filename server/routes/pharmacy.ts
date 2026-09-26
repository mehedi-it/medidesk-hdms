import { Hono } from 'hono';
import type { AppEnv } from '../app';
import { bumpCatalogVersion } from '../version';

export const pharmacyRoutes = new Hono<AppEnv>();

pharmacyRoutes.get('/inventory', async (c) => {
  const db = c.get('db');

  const [medsRes, batchesRes] = await Promise.all([
    db.prepare('SELECT * FROM pharmacy_medicines WHERE is_active = 1 ORDER BY brand_name ASC LIMIT 250').all(),
    db
      .prepare(
        `SELECT pb.*,
                CAST(julianday(pb.expiry_date) - julianday('now') AS INTEGER) AS days_to_expiry
         FROM pharmacy_batches pb
         WHERE pb.qty_available > 0
         ORDER BY pb.expiry_date ASC, pb.id ASC LIMIT 250`
      )
      .all(),
  ]);

  c.header('Cache-Control', 'public, max-age=60, s-maxage=60, must-revalidate');

  return c.json({
    medicines: medsRes.results,
    batches: batchesRes.results,
  });
});

pharmacyRoutes.put('/medicines/:id/price', async (c) => {
  c.header('Cache-Control', 'no-store');
  const db = c.get('db');
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ mrp_per_unit: number }>();

  if (!body.mrp_per_unit || body.mrp_per_unit <= 0) {
    return c.json({ error: 'Valid mrp_per_unit is required' }, 400);
  }

  await db
    .prepare('UPDATE pharmacy_medicines SET mrp_per_unit = ? WHERE id = ?')
    .bind(Number(body.mrp_per_unit), id)
    .run();

  const nextVer = await bumpCatalogVersion(db);
  return c.json({ ok: true, id, mrp_per_unit: body.mrp_per_unit, catalog_version: nextVer });
});

pharmacyRoutes.post('/batches', async (c) => {
  c.header('Cache-Control', 'no-store');
  const db = c.get('db');
  const body = await c.req.json<{
    medicine_id: number;
    batch_no: string;
    expiry_date: string;
    purchase_price: number;
    mrp_per_unit: number;
    qty_available: number;
  }>();

  if (!body.medicine_id || !body.batch_no || !body.expiry_date || !body.qty_available) {
    return c.json({ error: 'medicine_id, batch_no, expiry_date, and qty_available are required' }, 400);
  }

  await db
    .prepare(
      `INSERT INTO pharmacy_batches (medicine_id, batch_no, expiry_date, purchase_price, mrp_per_unit, qty_available)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(medicine_id, batch_no) DO UPDATE SET
         qty_available = qty_available + excluded.qty_available,
         expiry_date = excluded.expiry_date,
         mrp_per_unit = excluded.mrp_per_unit`
    )
    .bind(
      body.medicine_id,
      body.batch_no.trim(),
      body.expiry_date,
      Number(body.purchase_price || 0),
      Number(body.mrp_per_unit || 0),
      Number(body.qty_available)
    )
    .run();

  await bumpCatalogVersion(db);
  return c.json({ ok: true }, 201);
});

pharmacyRoutes.get('/sales', async (c) => {
  const db = c.get('db');
  const res = await db
    .prepare(
      `SELECT ps.*,
              p.full_name AS patient_name,
              u.full_name AS sold_by_name,
              EXISTS (
                SELECT 1 FROM cash_ledger cl
                WHERE cl.category = 'Refund'
                  AND cl.reference_type = 'pharmacy_sale'
                  AND cl.reference_id = ps.sale_no
              ) AS is_refunded
       FROM pharmacy_sales ps
       LEFT JOIN patients p ON p.patient_id = ps.patient_id
       LEFT JOIN users u ON u.id = ps.sold_by
       ORDER BY ps.id DESC LIMIT 50`
    )
    .all();

  return c.json({ sales: res.results });
});

pharmacyRoutes.get('/sales/:id/items', async (c) => {
  const db = c.get('db');
  const saleId = Number(c.req.param('id'));

  const itemsRes = await db
    .prepare(
      `SELECT psi.*, pm.brand_name, pm.generic_name, pm.strength, pb.batch_no
       FROM pharmacy_sale_items psi
       JOIN pharmacy_medicines pm ON pm.id = psi.medicine_id
       LEFT JOIN pharmacy_batches pb ON pb.id = psi.batch_id
       WHERE psi.sale_id = ?`
    )
    .bind(saleId)
    .all();

  return c.json({ items: itemsRes.results });
});

pharmacyRoutes.post('/sales', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Pharmacy' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Pharmacy staff or Admin can process sales' }, 403);
  }

  c.header('Cache-Control', 'no-store');
  const db = c.get('db');
  const body = await c.req.json<{
    patient_id?: string | null;
    customer_name?: string;
    customer_mobile?: string;
    discount_amount?: number;
    payment_method?: 'Cash' | 'bKash' | 'Nagad' | 'Card';
    shift_id?: number;
    sold_by?: number;
    items: Array<{ medicine_id: number; batch_id?: number; qty_units: number; unit_price?: number }>;
  }>();

  if (!body.items || body.items.length === 0) {
    return c.json({ error: 'At least one medicine item is required' }, 400);
  }

  // Strict Financial Data Integrity: Always look up live prices from D1
  const medIds = Array.from(new Set(body.items.map((i) => i.medicine_id)));
  const placeholders = medIds.map(() => '?').join(',');
  const liveMedsRes = await db
    .prepare(`SELECT id, mrp_per_unit, brand_name FROM pharmacy_medicines WHERE id IN (${placeholders})`)
    .bind(...medIds)
    .all<{ id: number; mrp_per_unit: number; brand_name: string }>();

  const medMap = new Map(liveMedsRes.results.map((m) => [m.id, m]));

  const validatedItems = body.items.map((item) => {
    const liveMed = medMap.get(item.medicine_id);
    const unitPrice = liveMed ? liveMed.mrp_per_unit : Number(item.unit_price || 0);
    const qty = Math.max(1, Number(item.qty_units || 1));
    return {
      medicine_id: item.medicine_id,
      batch_id: item.batch_id,
      qty_units: qty,
      unit_price: unitPrice,
      line_total: qty * unitPrice,
    };
  });

  const subtotal = validatedItems.reduce((s, i) => s + i.line_total, 0);
  const discountAmount = Math.max(0, Math.min(subtotal, Number(body.discount_amount ?? 0)));
  const netPayable = Math.max(0, subtotal - discountAmount);
  const paymentMethod = body.payment_method || 'Cash';

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const saleNo = `PHR-${dateTag}-${String(Date.now()).slice(-4)}`;

  const saleRes = await db
    .prepare(
      `INSERT INTO pharmacy_sales
       (sale_no, patient_id, customer_name, customer_mobile, subtotal, discount_amount, net_payable, paid_amount, payment_method, shift_id, sold_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      saleNo,
      body.patient_id || null,
      body.customer_name || 'Walk-in Customer',
      body.customer_mobile || null,
      subtotal,
      discountAmount,
      netPayable,
      netPayable,
      paymentMethod,
      shiftId,
      body.sold_by || 4
    )
    .run();

  const saleId = Number(saleRes.meta.last_row_id);
  const batchStmts = [];

  for (const item of validatedItems) {
    let batchId = item.batch_id;
    if (!batchId) {
      const fefo = await db
        .prepare(
          'SELECT id FROM pharmacy_batches WHERE medicine_id = ? AND qty_available > 0 ORDER BY expiry_date ASC, id ASC LIMIT 1'
        )
        .bind(item.medicine_id)
        .first<{ id: number }>();
      batchId = fefo?.id;
    }

    if (batchId) {
      batchStmts.push(
        db
          .prepare('UPDATE pharmacy_batches SET qty_available = MAX(0, qty_available - ?) WHERE id = ?')
          .bind(item.qty_units, batchId),
        db
          .prepare(
            `INSERT INTO pharmacy_sale_items (sale_id, medicine_id, batch_id, qty_units, unit_price, line_total)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(saleId, item.medicine_id, batchId, item.qty_units, item.unit_price, item.line_total)
      );
    }
  }

  batchStmts.push(
    db
      .prepare(
        `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
         VALUES (?, 'Cash_In', 'Pharmacy_POS', 'pharmacy_sale', ?, ?, ?, ?, ?)`
      )
      .bind(shiftId, saleNo, netPayable, paymentMethod, `Pharmacy POS ${saleNo}`, body.sold_by || 4)
  );

  await db.batch(batchStmts);
  await bumpCatalogVersion(db);

  return c.json(
    {
      sale: {
        id: saleId,
        sale_no: saleNo,
        subtotal,
        discount_amount: discountAmount,
        net_payable: netPayable,
        payment_method: paymentMethod,
      },
    },
    201
  );
});

pharmacyRoutes.post('/sales/:id/refund', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Pharmacy' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Pharmacy staff or Admin can process refunds' }, 403);
  }

  const db = c.get('db');
  const saleId = Number(c.req.param('id'));
  const body = await c.req.json<{ shift_id?: number; refunded_by?: number }>().catch(() => ({}));

  const sale = await db
    .prepare('SELECT * FROM pharmacy_sales WHERE id = ?')
    .bind(saleId)
    .first<{
      id: number;
      sale_no: string;
      net_payable: number;
      paid_amount: number;
      payment_method: string;
    }>();

  if (!sale) {
    return c.json({ error: 'Sale not found' }, 404);
  }

  // Check if already refunded
  const existingRefund = await db
    .prepare(
      `SELECT id FROM cash_ledger
       WHERE category = 'Refund' AND reference_type = 'pharmacy_sale' AND reference_id = ?`
    )
    .bind(sale.sale_no)
    .first();

  if (existingRefund) {
    return c.json({ error: `Sale ${sale.sale_no} has already been refunded` }, 400);
  }

  // Fetch sale items to restore stock
  const saleItems = await db
    .prepare('SELECT * FROM pharmacy_sale_items WHERE sale_id = ?')
    .bind(saleId)
    .all<{ medicine_id: number; batch_id: number; qty_units: number }>();

  const activeShift = (body as { shift_id?: number }).shift_id
    ? { id: (body as { shift_id?: number }).shift_id! }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const stmts = [];

  // Restore inventory batches
  for (const item of saleItems.results) {
    if (item.batch_id) {
      stmts.push(
        db
          .prepare('UPDATE pharmacy_batches SET qty_available = qty_available + ? WHERE id = ?')
          .bind(item.qty_units, item.batch_id)
      );
    }
  }

  // Record Cash_Out in cash_ledger
  stmts.push(
    db
      .prepare(
        `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
         VALUES (?, 'Cash_Out', 'Refund', 'pharmacy_sale', ?, ?, 'Cash', ?, ?)`
      )
      .bind(
        shiftId,
        sale.sale_no,
        sale.net_payable,
        `Pharmacy Sale Refund & Return Stock - ${sale.sale_no}`,
        (body as { refunded_by?: number }).refunded_by || 4
      )
  );

  await db.batch(stmts);
  await bumpCatalogVersion(db);

  return c.json({
    ok: true,
    message: `Sale ${sale.sale_no} refunded successfully. ৳${sale.net_payable} cash returned and stock replenished.`,
    refund_amount: sale.net_payable,
  });
});

function parseCsvRows(csvText: string) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseLine = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
  const rows: Array<Record<string, unknown>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    rows.push({
      brand_name: obj.brand_name || obj.brand || obj.name || '',
      generic_name: obj.generic_name || obj.generic || 'Unknown Generic',
      strength: obj.strength || obj.dose || '-',
      dosage_form: obj.dosage_form || obj.type || 'Tablet',
      manufacturer: obj.manufacturer || obj.company || 'Local Pharma',
      mrp_per_unit: Number(obj.mrp_per_unit || obj.price || obj.unit_price || 1) || 1,
      units_per_strip: Number(obj.units_per_strip || obj.strip_size || 10) || 10,
      strips_per_box: Number(obj.strips_per_box || 10) || 10,
    });
  }
  return rows;
}

pharmacyRoutes.post('/import-bd-medicines', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Pharmacy' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Pharmacy staff or Admin can import medicines' }, 403);
  }

  c.header('Cache-Control', 'no-store');
  const db = c.get('db');
  const body = await c.req.json<{
    csv?: string;
    medicines?: Array<{
      brand_name: string;
      generic_name: string;
      strength?: string;
      dosage_form?: string;
      manufacturer?: string;
      mrp_per_unit?: number;
      units_per_strip?: number;
      strips_per_box?: number;
    }>;
  }>();

  const items = body.csv ? parseCsvRows(body.csv) : body.medicines || [];
  if (items.length === 0) {
    return c.json({ error: 'Provide either csv text or medicines array' }, 400);
  }

  const CHUNK = 50;
  let imported = 0;

  for (let i = 0; i < items.length; i += CHUNK) {
    const slice = items.slice(i, i + CHUNK);
    const stmts = [];
    for (const m of slice) {
      const brand = String(m.brand_name || '').trim();
      if (!brand) continue;
      const stripSize = Number(m.units_per_strip || 10) || 10;
      const boxSize = stripSize * (Number(m.strips_per_box || 10) || 10);
      stmts.push(
        db
          .prepare(
            `INSERT INTO pharmacy_medicines
             (brand_name, generic_name, manufacturer, dosage_form, strength, unit_name, strip_size, box_size, mrp_per_unit, reorder_level)
             VALUES (?, ?, ?, ?, ?, 'Pcs', ?, ?, ?, 50)`
          )
          .bind(
            brand,
            String(m.generic_name || 'Unknown Generic'),
            String(m.manufacturer || 'Local Pharma'),
            String(m.dosage_form || 'Tablet'),
            String(m.strength || '-'),
            stripSize,
            boxSize,
            Number(m.mrp_per_unit || 1) || 1
          )
      );
      imported++;
    }
    if (stmts.length > 0) {
      await db.batch(stmts);
    }
  }

  await bumpCatalogVersion(db);
  return c.json({ imported });
});
