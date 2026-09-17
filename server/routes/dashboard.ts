import { Hono } from 'hono';
import type { AppEnv } from '../app';

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get('/', async (c) => {
  const db = c.get('db');

  // Optimized single batched KPI aggregation query for free-tier D1 performance
  const [
    kpiAgg,
    activeQueue,
    expiryAlerts,
    lowStockAlerts,
    recentInvoices,
  ] = await Promise.all([
    db
      .prepare(
        `SELECT 
           (SELECT COALESCE(SUM(paid_amount), 0) FROM invoices) AS collected,
           (SELECT COALESCE(SUM(due_amount), 0) FROM invoices) AS total_due,
           (SELECT COUNT(*) FROM invoices) AS invoice_count,
           (SELECT COUNT(*) FROM doctor_serials) AS total_serials,
           (SELECT COUNT(*) FROM doctor_serials WHERE queue_status IN ('Checked_In', 'Completed')) AS checked_in,
           (SELECT COALESCE(SUM(net_payable), 0) FROM pharmacy_sales) AS total_sales,
           (SELECT COUNT(*) FROM pharmacy_sales) AS sale_count,
           (SELECT COUNT(*) FROM lab_samples_reports WHERE status != 'Delivered') AS pending_count,
           (SELECT COUNT(*) FROM lab_samples_reports WHERE status = 'Billed') AS awaiting_sample`
      )
      .first<{
        collected: number;
        total_due: number;
        invoice_count: number;
        total_serials: number;
        checked_in: number;
        total_sales: number;
        sale_count: number;
        pending_count: number;
        awaiting_sample: number;
      }>(),
    db
      .prepare(
        `SELECT ds.id, ds.serial_no, ds.visit_type, ds.queue_status, ds.fee_amount,
                p.full_name AS patient_name, p.patient_id, p.mobile_no,
                d.full_name AS doctor_name, d.room_no
         FROM doctor_serials ds
         JOIN patients p ON p.patient_id = ds.patient_id
         JOIN doctors d ON d.id = ds.doctor_id
         ORDER BY ds.id DESC LIMIT 6`
      )
      .all(),
    db
      .prepare(
        `SELECT pb.id, pb.batch_no, pb.expiry_date, pb.qty_available,
                pm.brand_name, pm.strength, pm.dosage_form
         FROM pharmacy_batches pb
         JOIN pharmacy_medicines pm ON pm.id = pb.medicine_id
         WHERE pb.qty_available > 0 AND date(pb.expiry_date) <= date('now', '+60 days')
         ORDER BY pb.expiry_date ASC LIMIT 6`
      )
      .all(),
    db
      .prepare(
        `SELECT pm.id, pm.brand_name, pm.strength, pm.reorder_level,
                COALESCE(SUM(pb.qty_available), 0) AS total_stock
         FROM pharmacy_medicines pm
         LEFT JOIN pharmacy_batches pb ON pb.medicine_id = pm.id
         GROUP BY pm.id
         HAVING total_stock <= pm.reorder_level
         ORDER BY total_stock ASC LIMIT 5`
      )
      .all(),
    db
      .prepare(
        `SELECT i.id, i.invoice_no, i.net_payable, i.paid_amount, i.due_amount, i.payment_method, i.created_at,
                p.full_name AS patient_name, p.patient_id
         FROM invoices i
         JOIN patients p ON p.patient_id = i.patient_id
         ORDER BY i.id DESC LIMIT 5`
      )
      .all(),
  ]);

  c.header('Cache-Control', 'public, max-age=60, s-maxage=60, must-revalidate');

  return c.json({
    kpis: {
      diagnosticCollection: kpiAgg?.collected ?? 0,
      diagnosticDue: kpiAgg?.total_due ?? 0,
      invoiceCount: kpiAgg?.invoice_count ?? 0,
      doctorSerialCount: kpiAgg?.total_serials ?? 0,
      doctorCheckedIn: kpiAgg?.checked_in ?? 0,
      pharmacySales: kpiAgg?.total_sales ?? 0,
      pharmacySaleCount: kpiAgg?.sale_count ?? 0,
      pendingLabReports: kpiAgg?.pending_count ?? 0,
      awaitingSample: kpiAgg?.awaiting_sample ?? 0,
    },
    activeQueue: activeQueue.results,
    expiryAlerts: expiryAlerts.results,
    lowStockAlerts: lowStockAlerts.results,
    recentInvoices: recentInvoices.results,
  });
});
