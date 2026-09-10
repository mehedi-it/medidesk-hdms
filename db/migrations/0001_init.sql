-- Hospital & Diagnostic Management Software — Mehedi IT Solution
-- Normalized SQLite / Cloudflare D1 Schema (0001_init.sql)

PRAGMA foreign_keys = ON;

-- 1. USERS & SHIFTS
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Reception', 'Lab', 'Pharmacy')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  shift_name TEXT NOT NULL CHECK (shift_name IN ('Morning', 'Evening')),
  shift_date TEXT NOT NULL,
  opening_cash REAL NOT NULL DEFAULT 0,
  closing_cash REAL,
  expected_cash REAL,
  variance_amount REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Handed_Over')),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT,
  handover_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_shifts_date_user ON shifts(shift_date, user_id);

-- 2. PATIENTS (1-Phone-to-Many Family Members Lookup)
CREATE TABLE IF NOT EXISTS patients (
  patient_id TEXT PRIMARY KEY,
  mobile_no VARCHAR(11) NOT NULL,
  full_name TEXT NOT NULL,
  relation_tag TEXT NOT NULL DEFAULT 'Self' CHECK (relation_tag IN ('Self', 'Wife', 'Son', 'Daughter', 'Father', 'Mother', 'Other')),
  gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
  dob TEXT NOT NULL,
  blood_group TEXT,
  address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- NON-UNIQUE index on mobile_no so multiple family members share one phone number
CREATE INDEX IF NOT EXISTS idx_patients_mobile_no ON patients(mobile_no);

-- 3. DOCTORS & DOCTOR SERIALS
CREATE TABLE IF NOT EXISTS doctors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  bmdc_no TEXT NOT NULL UNIQUE,
  qualification TEXT,
  room_no TEXT NOT NULL,
  visiting_days TEXT NOT NULL,
  visiting_time TEXT NOT NULL,
  fee_new REAL NOT NULL DEFAULT 0,
  fee_followup REAL NOT NULL DEFAULT 0,
  fee_report REAL NOT NULL DEFAULT 0,
  center_cut_amount REAL NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS doctor_serials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id),
  patient_id TEXT NOT NULL REFERENCES patients(patient_id),
  serial_date TEXT NOT NULL,
  serial_no TEXT NOT NULL,
  visit_type TEXT NOT NULL CHECK (visit_type IN ('New', 'Followup', 'Report')),
  fee_amount REAL NOT NULL,
  center_cut_amount REAL NOT NULL DEFAULT 0,
  doctor_payable_amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'Paid' CHECK (payment_status IN ('Paid', 'Due')),
  queue_status TEXT NOT NULL DEFAULT 'Waiting' CHECK (queue_status IN ('Waiting', 'Checked_In', 'Completed', 'Cancelled')),
  settlement_status TEXT NOT NULL DEFAULT 'Unsettled' CHECK (settlement_status IN ('Unsettled', 'Settled')),
  shift_id INTEGER REFERENCES shifts(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (doctor_id, serial_date, serial_no)
);

CREATE INDEX IF NOT EXISTS idx_doctor_serials_date ON doctor_serials(serial_date, doctor_id);

-- 4. REFERRERS & PC AGENTS (Created before invoices for FK integrity)
CREATE TABLE IF NOT EXISTS referrers_pc (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Doctor', 'PC_Agent')),
  mobile_no VARCHAR(11),
  organization TEXT,
  pathology_commission_pct REAL NOT NULL DEFAULT 0,
  imaging_commission_pct REAL NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

-- 5. TESTS CATALOG, INVOICES & INVOICE ITEMS
CREATE TABLE IF NOT EXISTS tests_catalog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  short_code TEXT NOT NULL UNIQUE,
  test_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Pathology', 'Imaging')),
  department TEXT NOT NULL,
  price REAL NOT NULL,
  delivery_time TEXT NOT NULL,
  sample_type TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_no TEXT NOT NULL UNIQUE,
  patient_id TEXT NOT NULL REFERENCES patients(patient_id),
  referrer_id INTEGER REFERENCES referrers_pc(id),
  pc_id INTEGER REFERENCES referrers_pc(id),
  subtotal REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  discount_bearer TEXT NOT NULL DEFAULT 'Center' CHECK (discount_bearer IN ('Center', 'Referrer', 'Split')),
  net_payable REAL NOT NULL DEFAULT 0,
  paid_amount REAL NOT NULL DEFAULT 0,
  due_amount REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'bKash', 'Nagad', 'Card')),
  barcode TEXT NOT NULL UNIQUE,
  shift_id INTEGER REFERENCES shifts(id),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices(patient_id);
CREATE INDEX IF NOT EXISTS idx_invoices_barcode ON invoices(barcode);

CREATE TABLE IF NOT EXISTS invoice_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  test_id INTEGER NOT NULL REFERENCES tests_catalog(id),
  test_code TEXT NOT NULL,
  test_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Pathology', 'Imaging')),
  unit_price REAL NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  line_total REAL NOT NULL
);

-- 6. LAB SAMPLES & REPORTS
CREATE TABLE IF NOT EXISTS lab_samples_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  invoice_item_id INTEGER NOT NULL REFERENCES invoice_items(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES patients(patient_id),
  test_id INTEGER NOT NULL REFERENCES tests_catalog(id),
  sample_barcode TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'Billed' CHECK (status IN ('Billed', 'Sample_Collected', 'Result_Entered', 'Verified', 'Delivered')),
  result_json TEXT,
  narrative_html TEXT,
  preprinted_pad_mode INTEGER NOT NULL DEFAULT 0,
  pad_top_margin_mm INTEGER NOT NULL DEFAULT 35,
  collected_at TEXT,
  entered_by INTEGER REFERENCES users(id),
  verified_by INTEGER REFERENCES users(id),
  verified_at TEXT,
  delivered_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_lab_samples_status ON lab_samples_reports(status);
CREATE INDEX IF NOT EXISTS idx_lab_samples_barcode ON lab_samples_reports(sample_barcode);

-- 7. COMMISSION LEDGER
CREATE TABLE IF NOT EXISTS commission_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL REFERENCES referrers_pc(id),
  invoice_id INTEGER NOT NULL REFERENCES invoices(id),
  category TEXT NOT NULL CHECK (category IN ('Pathology', 'Imaging')),
  gross_amount REAL NOT NULL,
  commission_pct REAL NOT NULL,
  commission_amount REAL NOT NULL,
  discount_deduction REAL NOT NULL DEFAULT 0,
  net_commission REAL NOT NULL,
  payout_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payout_status IN ('Pending', 'Paid')),
  voucher_no TEXT,
  paid_at TEXT,
  shift_id INTEGER REFERENCES shifts(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_commission_referrer_status ON commission_ledger(referrer_id, payout_status);

-- 8. PHARMACY MEDICINES, BATCHES (FEFO) & SALES
CREATE TABLE IF NOT EXISTS pharmacy_medicines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  brand_name TEXT NOT NULL,
  generic_name TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  dosage_form TEXT NOT NULL,
  strength TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT 'Pcs',
  strip_size INTEGER NOT NULL DEFAULT 10,
  box_size INTEGER NOT NULL DEFAULT 100,
  mrp_per_unit REAL NOT NULL,
  reorder_level INTEGER NOT NULL DEFAULT 50,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS pharmacy_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medicine_id INTEGER NOT NULL REFERENCES pharmacy_medicines(id),
  batch_no TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  purchase_price REAL NOT NULL,
  mrp_per_unit REAL NOT NULL,
  qty_available INTEGER NOT NULL DEFAULT 0,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (medicine_id, batch_no)
);

-- Indexed expiry_date for fast 60-day expiry alerts and FEFO sorting
CREATE INDEX IF NOT EXISTS idx_pharmacy_batches_expiry ON pharmacy_batches(expiry_date, medicine_id);

CREATE TABLE IF NOT EXISTS pharmacy_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_no TEXT NOT NULL UNIQUE,
  patient_id TEXT REFERENCES patients(patient_id),
  customer_name TEXT,
  customer_mobile VARCHAR(11),
  subtotal REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  net_payable REAL NOT NULL DEFAULT 0,
  paid_amount REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'bKash', 'Nagad', 'Card')),
  shift_id INTEGER REFERENCES shifts(id),
  sold_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pharmacy_sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES pharmacy_sales(id) ON DELETE CASCADE,
  medicine_id INTEGER NOT NULL REFERENCES pharmacy_medicines(id),
  batch_id INTEGER NOT NULL REFERENCES pharmacy_batches(id),
  qty_units INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  line_total REAL NOT NULL
);

-- 9. CASH LEDGER & AUDIT LOGS
CREATE TABLE IF NOT EXISTS cash_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shift_id INTEGER NOT NULL REFERENCES shifts(id),
  direction TEXT NOT NULL CHECK (direction IN ('Cash_In', 'Cash_Out')),
  category TEXT NOT NULL CHECK (category IN (
    'New_Bill',
    'Due_Collection',
    'Doctor_Chamber_Fee',
    'Pharmacy_POS',
    'Doctor_Payout',
    'PC_Commission',
    'Refund',
    'Petty_Expense'
  )),
  reference_type TEXT,
  reference_id TEXT,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'bKash', 'Nagad', 'Card')),
  description TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cash_ledger_shift ON cash_ledger(shift_id, direction);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

