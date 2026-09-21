import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const doctorsRoutes = new Hono<AppEnv>();

doctorsRoutes.get('/', async (c) => {
  const db = c.get('db');
  const res = await db.prepare('SELECT * FROM doctors WHERE is_active = 1 ORDER BY id ASC').all();
  return c.json({ doctors: res.results });
});

doctorsRoutes.get('/serials', async (c) => {
  const db = c.get('db');
  const date = c.req.query('date') || '';
  const doctorId = c.req.query('doctor_id');

  let sql = `
    SELECT ds.*, p.full_name AS patient_name, p.mobile_no, p.gender, p.dob,
           d.full_name AS doctor_name, d.specialty, d.room_no
    FROM doctor_serials ds
    JOIN patients p ON p.patient_id = ds.patient_id
    JOIN doctors d ON d.id = ds.doctor_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (date) {
    sql += ' AND ds.serial_date = ?';
    params.push(date);
  }
  if (doctorId) {
    sql += ' AND ds.doctor_id = ?';
    params.push(Number(doctorId));
  }
  sql += ' ORDER BY ds.serial_date DESC, ds.id DESC LIMIT 100';

  const res = await db.prepare(sql).bind(...params).all();
  return c.json({ serials: res.results });
});

doctorsRoutes.post('/serials', async (c) => {
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = c.get('db');
  const body = await c.req.json<{
    doctor_id: number;
    patient_id: string;
    serial_date?: string;
    visit_type: 'New' | 'Followup' | 'Report';
    payment_status?: 'Paid' | 'Due';
    shift_id?: number;
    created_by?: number;
  }>();

  if (!body.doctor_id || !body.patient_id || !body.visit_type) {
    return c.json({ error: 'doctor_id, patient_id, and visit_type are required' }, 400);
  }

  const doctor = await db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .bind(body.doctor_id)
    .first<{
      id: number;
      full_name: string;
      fee_new: number;
      fee_followup: number;
      fee_report: number;
      center_cut_amount: number;
    }>();

  if (!doctor) {
    return c.json({ error: 'Doctor not found' }, 404);
  }

  const serialDate = body.serial_date || new Date().toISOString().slice(0, 10);
  const countRow = await db
    .prepare('SELECT COUNT(*) AS cnt FROM doctor_serials WHERE doctor_id = ? AND serial_date = ?')
    .bind(body.doctor_id, serialDate)
    .first<{ cnt: number }>();

  const nextNum = (countRow?.cnt ?? 0) + 1;
  const serialNo = `#${String(nextNum).padStart(2, '0')}`;

  const feeAmount =
    body.visit_type === 'New'
      ? doctor.fee_new
      : body.visit_type === 'Followup'
        ? doctor.fee_followup
        : doctor.fee_report;

  const centerCut = body.visit_type === 'Report' ? 0 : Math.min(feeAmount, doctor.center_cut_amount);
  const doctorPayable = Math.max(0, feeAmount - centerCut);
  const paymentStatus = body.payment_status || 'Paid';

  const activeShift = body.shift_id
    ? { id: body.shift_id }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const ins = await db
    .prepare(
      `INSERT INTO doctor_serials
       (doctor_id, patient_id, serial_date, serial_no, visit_type, fee_amount, center_cut_amount, doctor_payable_amount, payment_status, queue_status, settlement_status, shift_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', 'Unsettled', ?)`
    )
    .bind(
      body.doctor_id,
      body.patient_id,
      serialDate,
      serialNo,
      body.visit_type,
      feeAmount,
      centerCut,
      doctorPayable,
      paymentStatus,
      shiftId
    )
    .run();

  const serialId = Number(ins.meta.last_row_id);

  if (paymentStatus === 'Paid' && feeAmount > 0) {
    await db
      .prepare(
        `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
         VALUES (?, 'Cash_In', 'Doctor_Chamber_Fee', 'doctor_serial', ?, ?, 'Cash', ?, ?)`
      )
      .bind(
        shiftId,
        String(serialId),
        feeAmount,
        `${doctor.full_name} - Serial ${serialNo} (${body.visit_type})`,
        body.created_by || 2
      )
      .run();
  }

  const created = await db
    .prepare(
      `SELECT ds.*, p.full_name AS patient_name, p.mobile_no, p.gender, p.dob,
              d.full_name AS doctor_name, d.specialty, d.room_no
       FROM doctor_serials ds
       JOIN patients p ON p.patient_id = ds.patient_id
       JOIN doctors d ON d.id = ds.doctor_id
       WHERE ds.id = ?`
    )
    .bind(serialId)
    .first();

  return c.json({ serial: created }, 201);
});

doctorsRoutes.patch('/serials/:id/status', async (c) => {
  const db = c.get('db');
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ queue_status: string }>();

  await db
    .prepare('UPDATE doctor_serials SET queue_status = ? WHERE id = ?')
    .bind(body.queue_status, id)
    .run();

  return c.json({ ok: true });
});

doctorsRoutes.post('/:id/settle', async (c) => {
  const callerRole = c.req.header('x-user-role') || 'Admin';
  if (callerRole !== 'Reception' && callerRole !== 'Admin') {
    return c.json({ error: 'Permission denied: Only Reception or Admin can settle doctor chamber fees' }, 403);
  }

  c.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = c.get('db');
  const doctorId = Number(c.req.param('id'));
  const body = await c.req.json<{ shift_id?: number; settled_by?: number }>().catch(() => ({}));

  const doctor = await db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .bind(doctorId)
    .first<{ id: number; full_name: string; room_no: string }>();

  if (!doctor) {
    return c.json({ error: 'Doctor not found' }, 404);
  }

  const unsettled = await db
    .prepare(
      `SELECT * FROM doctor_serials
       WHERE doctor_id = ? AND settlement_status = 'Unsettled' AND payment_status = 'Paid' AND queue_status != 'Cancelled'`
    )
    .bind(doctorId)
    .all<{ id: number; fee_amount: number; center_cut_amount: number; doctor_payable_amount: number }>();

  if (unsettled.results.length === 0) {
    return c.json({ error: 'No unsettled paid serials for this doctor' }, 400);
  }

  const totalCollected = unsettled.results.reduce((s, r) => s + r.fee_amount, 0);
  const totalCenterCut = unsettled.results.reduce((s, r) => s + r.center_cut_amount, 0);
  const totalPayable = unsettled.results.reduce((s, r) => s + r.doctor_payable_amount, 0);

  const activeShift = (body as { shift_id?: number }).shift_id
    ? { id: (body as { shift_id?: number }).shift_id! }
    : await db.prepare("SELECT id FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").first<{ id: number }>();
  const shiftId = activeShift?.id ?? 1;

  const voucherNo = `DOC-PAY-${String(Date.now()).slice(-6)}`;

  const stmts = unsettled.results.map((r) =>
    db.prepare("UPDATE doctor_serials SET settlement_status = 'Settled' WHERE id = ?").bind(r.id)
  );

  if (totalPayable > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO cash_ledger (shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by)
           VALUES (?, 'Cash_Out', 'Doctor_Payout', 'doctor_settlement', ?, ?, 'Cash', ?, ?)`
        )
        .bind(
          shiftId,
          voucherNo,
          totalPayable,
          `Doctor Cash Settlement - ${doctor.full_name} (${unsettled.results.length} patients)`,
          (body as { settled_by?: number }).settled_by || 2
        )
    );
  }

  await db.batch(stmts);

  return c.json({
    voucher: {
      voucher_no: voucherNo,
      doctor_name: doctor.full_name,
      room_no: doctor.room_no,
      patient_count: unsettled.results.length,
      total_collected: totalCollected,
      center_cut: totalCenterCut,
      net_doctor_payout: totalPayable,
      settled_at: new Date().toISOString(),
    },
  });
});

