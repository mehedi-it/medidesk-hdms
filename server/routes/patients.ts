import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const patientsRoutes = new Hono<AppEnv>();

patientsRoutes.get('/', async (c) => {
  const db = c.get('db');
  const mobile = (c.req.query('mobile') || '').trim();
  const q = (c.req.query('q') || '').trim();

  if (mobile) {
    const res = await db
      .prepare('SELECT * FROM patients WHERE mobile_no LIKE ? ORDER BY patient_id ASC')
      .bind(`%${mobile}%`)
      .all();
    return c.json({ patients: res.results });
  }

  if (q) {
    const res = await db
      .prepare(
        'SELECT * FROM patients WHERE mobile_no LIKE ? OR full_name LIKE ? OR patient_id LIKE ? ORDER BY patient_id DESC LIMIT 25'
      )
      .bind(`%${q}%`, `%${q}%`, `%${q}%`)
      .all();
    return c.json({ patients: res.results });
  }

  const res = await db.prepare('SELECT * FROM patients ORDER BY patient_id DESC LIMIT 50').all();
  return c.json({ patients: res.results });
});

patientsRoutes.post('/', async (c) => {
  const db = c.get('db');
  const body = await c.req.json<{
    mobile_no: string;
    full_name: string;
    relation_tag?: string;
    gender: string;
    dob: string;
    blood_group?: string;
    address?: string;
  }>();

  if (!body.mobile_no || !body.full_name || !body.gender || !body.dob) {
    return c.json({ error: 'mobile_no, full_name, gender, and dob are required' }, 400);
  }

  const last = await db
    .prepare("SELECT patient_id FROM patients WHERE patient_id LIKE 'P-%' ORDER BY CAST(SUBSTR(patient_id, 3) AS INTEGER) DESC LIMIT 1")
    .first<{ patient_id: string }>();

  const nextNum = last ? Number(last.patient_id.replace('P-', '')) + 1 : 10001;
  const patientId = `P-${nextNum}`;

  await db
    .prepare(
      `INSERT INTO patients (patient_id, mobile_no, full_name, relation_tag, gender, dob, blood_group, address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      patientId,
      body.mobile_no.trim(),
      body.full_name.trim(),
      body.relation_tag || 'Self',
      body.gender,
      body.dob,
      body.blood_group || null,
      body.address || null
    )
    .run();

  const created = await db
    .prepare('SELECT * FROM patients WHERE patient_id = ?')
    .bind(patientId)
    .first();

  return c.json({ patient: created }, 201);
});

patientsRoutes.get('/:id/history', async (c) => {
  const db = c.get('db');
  const patientId = c.req.param('id');

  const [patient, invoices, serials, reports, pharmacySales] = await Promise.all([
    db.prepare('SELECT * FROM patients WHERE patient_id = ?').bind(patientId).first(),
    db
      .prepare('SELECT * FROM invoices WHERE patient_id = ? ORDER BY id DESC LIMIT 20')
      .bind(patientId)
      .all(),
    db
      .prepare(
        `SELECT ds.*, d.full_name AS doctor_name, d.specialty
         FROM doctor_serials ds
         JOIN doctors d ON d.id = ds.doctor_id
         WHERE ds.patient_id = ? ORDER BY ds.id DESC LIMIT 20`
      )
      .bind(patientId)
      .all(),
    db
      .prepare(
        `SELECT lsr.*, tc.short_code, tc.test_name
         FROM lab_samples_reports lsr
         JOIN tests_catalog tc ON tc.id = lsr.test_id
         WHERE lsr.patient_id = ? ORDER BY lsr.id DESC LIMIT 20`
      )
      .bind(patientId)
      .all(),
    db
      .prepare('SELECT * FROM pharmacy_sales WHERE patient_id = ? ORDER BY id DESC LIMIT 20')
      .bind(patientId)
      .all(),
  ]);

  if (!patient) {
    return c.json({ error: 'Patient not found' }, 404);
  }

  return c.json({
    patient,
    invoices: invoices.results,
    serials: serials.results,
    reports: reports.results,
    pharmacySales: pharmacySales.results,
  });
});

