-- Hospital & Diagnostic Management Software — Mehedi IT Solution
-- Optimization Migration: System Settings Versioning & Query Indexes

-- 1. SYSTEM SETTINGS (Catalog versioning for 1-minute financial cache sync)
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO system_settings (key, value) VALUES
('catalog_version', '1001');

-- 2. QUERY PERFORMANCE INDEXES FOR MEDIUM-SCALE HOSPITAL CAPACITY
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_no ON invoices(invoice_no);
CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(created_at);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON patients(full_name);
CREATE INDEX IF NOT EXISTS idx_tests_catalog_search ON tests_catalog(short_code, category);
CREATE INDEX IF NOT EXISTS idx_pharmacy_meds_names ON pharmacy_medicines(brand_name, generic_name);
CREATE INDEX IF NOT EXISTS idx_pharmacy_sales_sale_no ON pharmacy_sales(sale_no);
CREATE INDEX IF NOT EXISTS idx_pharmacy_sales_created_at ON pharmacy_sales(created_at);
CREATE INDEX IF NOT EXISTS idx_lab_samples_patient ON lab_samples_reports(patient_id, status);
CREATE INDEX IF NOT EXISTS idx_doctor_serials_patient ON doctor_serials(patient_id);

