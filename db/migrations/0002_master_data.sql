-- Hospital & Diagnostic Management Software — Mehedi IT Solution
-- Master Production Seed: Initial Users & Diagnostic/Pharmacy Catalogs (No dummy patients/invoices)

-- 1. INITIAL STAFF USERS
INSERT OR IGNORE INTO users (id, username, password_hash, full_name, role, is_active) VALUES
(1, 'admin', 'demo-hash-admin123', 'Mehedi Hasan (Admin)', 'Admin', 1),
(2, 'reception1', 'demo-hash-rec123', 'Sadia Afrin (Front Desk)', 'Reception', 1),
(3, 'lab1', 'demo-hash-lab123', 'Md. Kamrul Islam (MLT)', 'Lab', 1),
(4, 'pharmacy1', 'demo-hash-phar123', 'Tanvir Ahmed (Pharmacist)', 'Pharmacy', 1);

-- 2. MASTER TESTS CATALOG
INSERT OR IGNORE INTO tests_catalog (id, short_code, test_name, category, department, price, delivery_time, sample_type, is_active) VALUES
(1, 'CBC', 'Complete Blood Count (CBC with ESR)', 'Pathology', 'Hematology', 500, '3 Hours', 'EDTA Whole Blood', 1),
(2, 'RBS', 'Random Blood Sugar (RBS)', 'Pathology', 'Biochemistry', 150, '1 Hour', 'Fluoride Plasma / Serum', 1),
(3, 'HbA1c', 'Glycosylated Hemoglobin (HbA1c)', 'Pathology', 'Biochemistry', 1000, '4 Hours', 'EDTA Whole Blood', 1),
(4, 'SGPT', 'Serum Glutamic Pyruvic Transaminase (ALT)', 'Pathology', 'Biochemistry', 400, '3 Hours', 'Serum', 1),
(5, 'CREAT', 'Serum Creatinine', 'Pathology', 'Biochemistry', 350, '2 Hours', 'Serum', 1),
(6, 'LIPID', 'Fasting Lipid Profile', 'Pathology', 'Biochemistry', 1100, '4 Hours', 'Fasting Serum', 1),
(7, 'URINE-RE', 'Urine Routine Examination (R/E)', 'Pathology', 'Clinical Pathology', 200, '2 Hours', 'Urine Container', 1),
(8, 'USG-WA', 'Ultrasonography of Whole Abdomen', 'Imaging', 'Ultrasonography', 1200, '1 Hour', 'Imaging', 1),
(9, 'CXR', 'Digital Chest X-Ray (P/A View)', 'Imaging', 'Radiology', 500, '1 Hour', 'Imaging', 1),
(10, 'ECG', '12-Lead Electrocardiogram (ECG)', 'Imaging', 'Cardiology', 300, '30 Mins', 'Imaging', 1);

-- 3. MASTER DOCTORS
INSERT OR IGNORE INTO doctors (id, full_name, specialty, bmdc_no, qualification, room_no, visiting_days, visiting_time, fee_new, fee_followup, fee_report, center_cut_amount, is_active) VALUES
(1, 'Prof. Dr. Mahbubur Rahman', 'Medicine & Diabetes', 'BMDC-A-24510', 'MBBS, FCPS (Medicine), MD', 'Room-201', 'Sat, Sun, Tue, Thu', '05:00 PM - 09:00 PM', 1000, 600, 300, 200, 1),
(2, 'Dr. Farhana Yasmin', 'Gynae & Obstetrics', 'BMDC-A-38912', 'MBBS, FCPS (OBGYN)', 'Room-204', 'Sun, Mon, Wed, Thu', '04:00 PM - 08:30 PM', 800, 500, 200, 150, 1),
(3, 'Dr. Ashraful Alam', 'Cardiology', 'BMDC-A-31204', 'MBBS, MD (Cardiology)', 'Room-208', 'Sat, Mon, Wed', '06:00 PM - 09:30 PM', 1200, 700, 300, 250, 1),
(4, 'Dr. Nusrat Sharmin', 'Pediatrics', 'BMDC-A-45190', 'MBBS, DCH, FCPS (Child)', 'Room-105', 'Daily (Except Fri)', '10:00 AM - 02:00 PM', 700, 400, 200, 150, 1);

-- 4. MASTER REFERRERS & PC AGENTS
INSERT OR IGNORE INTO referrers_pc (id, name, type, mobile_no, organization, pathology_commission_pct, imaging_commission_pct, is_active) VALUES
(1, 'Dr. Shafiqul Islam', 'Doctor', '01711001122', 'Popular Consultation Center', 25, 15, 1),
(2, 'Dr. Kamrun Nahar', 'Doctor', '01811334455', 'Mirpur Maternity Clinic', 25, 15, 1),
(3, 'Md. Rafiqul Islam (PC)', 'PC_Agent', '01911667788', 'Field Referral Network', 20, 10, 1),
(4, 'Al-Amin Hossain (PC)', 'PC_Agent', '01611998877', 'Uttara Health Link', 20, 10, 1);

-- 5. MASTER PHARMACY MEDICINES
INSERT OR IGNORE INTO pharmacy_medicines (id, brand_name, generic_name, manufacturer, dosage_form, strength, unit_name, strip_size, box_size, mrp_per_unit, reorder_level) VALUES
(1, 'Napa Extend', 'Paracetamol', 'Beximco Pharmaceuticals', 'Tablet', '665mg', 'Pcs', 12, 120, 2.00, 100),
(2, 'Sergel 20', 'Esomeprazole', 'Healthcare Pharmaceuticals', 'Capsule', '20mg', 'Pcs', 10, 100, 7.00, 100),
(3, 'Seclo 20', 'Omeprazole', 'Square Pharmaceuticals', 'Capsule', '20mg', 'Pcs', 10, 100, 6.00, 80),
(4, 'Monas 10', 'Montelukast', 'ACME Laboratories', 'Tablet', '10mg', 'Pcs', 10, 30, 17.50, 50),
(5, 'Maxpro 20', 'Esomeprazole', 'Renata Limited', 'Tablet', '20mg', 'Pcs', 14, 140, 7.00, 80),
(6, 'Azithrocin 500', 'Azithromycin', 'Beximco Pharmaceuticals', 'Tablet', '500mg', 'Pcs', 6, 30, 35.00, 30),
(7, 'Alatrol 10', 'Cetirizine', 'Square Pharmaceuticals', 'Tablet', '10mg', 'Pcs', 10, 100, 3.00, 60),
(8, 'Ceevit', 'Vitamin C (Ascorbic Acid)', 'Square Pharmaceuticals', 'Tablet', '250mg', 'Pcs', 10, 250, 1.90, 100),
(9, 'Ace Syrup', 'Paracetamol', 'Square Pharmaceuticals', 'Syrup', '120mg/5ml (60ml)', 'Bottle', 1, 12, 35.00, 20),
(10, 'Pantonix 20', 'Pantoprazole', 'Incepta Pharmaceuticals', 'Tablet', '20mg', 'Pcs', 14, 140, 7.00, 80),
(11, 'Cef-3 200', 'Cefixime', 'Square Pharmaceuticals', 'Capsule', '200mg', 'Pcs', 6, 30, 35.00, 40),
(12, 'Zimax 500', 'Azithromycin', 'Square Pharmaceuticals', 'Tablet', '500mg', 'Pcs', 6, 30, 35.00, 30),
(13, 'Losectil 20', 'Omeprazole', 'Eskayef Pharmaceuticals', 'Capsule', '20mg', 'Pcs', 10, 100, 5.50, 80),
(14, 'Finix 20', 'Rabeprazole', 'Opsonin Pharma', 'Tablet', '20mg', 'Pcs', 14, 140, 7.00, 60),
(15, 'Amodis 400', 'Metronidazole', 'Square Pharmaceuticals', 'Tablet', '400mg', 'Pcs', 10, 100, 1.70, 100),
(16, 'Ceftriaxone 1g IV', 'Ceftriaxone', 'Aristopharma Ltd.', 'Injection', '1gm', 'Vial', 1, 10, 190.00, 15),
(17, 'Sultolin HFA', 'Salbutamol', 'Square Pharmaceuticals', 'Inhaler', '100mcg/puff', 'Canister', 1, 10, 220.00, 10),
(18, 'Bextram Gold', 'Multivitamin & Multimineral', 'Beximco Pharmaceuticals', 'Tablet', '30s', 'Pcs', 15, 30, 12.00, 60),
(19, 'Tofen 1', 'Ketotifen', 'Beximco Pharmaceuticals', 'Tablet', '1mg', 'Pcs', 10, 100, 3.00, 60),
(20, 'Napa Syrup', 'Paracetamol', 'Beximco Pharmaceuticals', 'Syrup', '120mg/5ml (60ml)', 'Bottle', 1, 12, 35.00, 20);

-- 6. MASTER PHARMACY BATCHES
INSERT OR IGNORE INTO pharmacy_batches (id, medicine_id, batch_no, expiry_date, purchase_price, mrp_per_unit, qty_available) VALUES
(1, 1, 'BX-2601A', '2026-12-08', 1.65, 2.00, 180),
(2, 1, 'BX-2609B', '2027-09-30', 1.65, 2.00, 480),
(3, 2, 'HC-2512A', '2026-12-22', 5.80, 7.00, 90),
(4, 2, 'HC-2608C', '2027-11-15', 5.80, 7.00, 300),
(5, 3, 'SQ-2604D', '2027-06-30', 4.95, 6.00, 240),
(6, 4, 'AC-2602M', '2026-12-18', 14.50, 17.50, 40),
(7, 5, 'RN-2607E', '2028-01-31', 5.80, 7.00, 280),
(8, 6, 'BX-2605Z', '2027-08-20', 29.00, 35.00, 72),
(9, 7, 'SQ-2603K', '2027-05-15', 2.40, 3.00, 150),
(10, 8, 'SQ-2601C', '2027-04-01', 1.50, 1.90, 500),
(11, 9, 'SQ-2610S', '2027-10-30', 28.00, 35.00, 32),
(12, 10, 'IN-2605P', '2027-07-15', 5.80, 7.00, 210),
(13, 11, 'SQ-2606C', '2027-09-10', 29.00, 35.00, 96),
(14, 12, 'SQ-2608Z', '2027-12-01', 29.00, 35.00, 60),
(15, 13, 'SK-2602L', '2027-03-20', 4.50, 5.50, 200),
(16, 14, 'OP-2604F', '2027-08-10', 5.80, 7.00, 140),
(17, 15, 'SQ-2609A', '2028-02-15', 1.35, 1.70, 320),
(18, 16, 'AR-2601V', '2026-12-28', 155.00, 190.00, 25),
(19, 17, 'SQ-2605I', '2027-11-30', 180.00, 220.00, 18),
(20, 18, 'BX-2607G', '2027-10-15', 10.00, 12.00, 120),
(21, 19, 'BX-2603T', '2027-06-01', 2.40, 3.00, 180),
(22, 20, 'BX-2609N', '2027-09-25', 28.00, 35.00, 28);

