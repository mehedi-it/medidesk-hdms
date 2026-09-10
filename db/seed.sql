-- Hospital & Diagnostic Management Software — Mehedi IT Solution
-- Realistic Bangladeshi Diagnostic Center & Pharmacy Seed Data

-- 1. USERS
INSERT OR IGNORE INTO users (id, username, password_hash, full_name, role, is_active) VALUES
(1, 'admin', 'demo-hash-admin123', 'Mehedi Hasan (Admin)', 'Admin', 1),
(2, 'reception1', 'demo-hash-rec123', 'Sadia Afrin (Front Desk)', 'Reception', 1),
(3, 'lab1', 'demo-hash-lab123', 'Md. Kamrul Islam (MLT)', 'Lab', 1),
(4, 'pharmacy1', 'demo-hash-phar123', 'Tanvir Ahmed (Pharmacist)', 'Pharmacy', 1);

-- 2. SHIFTS
INSERT OR IGNORE INTO shifts (id, user_id, shift_name, shift_date, opening_cash, closing_cash, expected_cash, variance_amount, status, started_at, ended_at, handover_notes) VALUES
(1, 2, 'Evening', '2026-11-11', 5000, 32450, 32450, 0, 'Handed_Over', '2026-11-11 14:00:00', '2026-11-11 22:00:00', 'All evening cash & bKash reconciled.'),
(2, 2, 'Morning', '2026-11-12', 5000, NULL, NULL, 0, 'Open', '2026-11-12 08:00:00', NULL, NULL);

-- 3. PATIENTS (1-Phone-to-Many Family Members Lookup)
INSERT OR IGNORE INTO patients (patient_id, mobile_no, full_name, relation_tag, gender, dob, blood_group, address) VALUES
('P-10001', '01711223344', 'Md. Tariqul Islam', 'Self', 'Male', '1986-04-15', 'B+', 'House 14, Road 6, Mirpur-10, Dhaka'),
('P-10002', '01711223344', 'Nasrin Akter', 'Wife', 'Female', '1991-09-22', 'O+', 'House 14, Road 6, Mirpur-10, Dhaka'),
('P-10003', '01711223344', 'Arafat Islam', 'Son', 'Male', '2018-02-10', 'B+', 'House 14, Road 6, Mirpur-10, Dhaka'),
('P-10004', '01819556677', 'Abul Kalam Azad', 'Self', 'Male', '1965-11-03', 'A+', 'Sector 7, Uttara, Dhaka'),
('P-10005', '01912889900', 'Fatema Begum', 'Self', 'Female', '1978-07-19', 'AB+', 'Dhanmondi 27, Dhaka'),
('P-10006', '01755443322', 'Nusrat Jahan Mim', 'Self', 'Female', '2001-01-28', 'O-', 'Banani Block C, Dhaka');

-- 4. DOCTORS
INSERT OR IGNORE INTO doctors (id, full_name, specialty, bmdc_no, qualification, room_no, visiting_days, visiting_time, fee_new, fee_followup, fee_report, center_cut_amount, is_active) VALUES
(1, 'Prof. Dr. Mahbubur Rahman', 'Medicine & Diabetes', 'BMDC-A-24510', 'MBBS, FCPS (Medicine), MD', 'Room-201', 'Sat, Sun, Tue, Thu', '05:00 PM - 09:00 PM', 1000, 600, 300, 200, 1),
(2, 'Dr. Farhana Yasmin', 'Gynae & Obstetrics', 'BMDC-A-38912', 'MBBS, FCPS (OBGYN)', 'Room-204', 'Sun, Mon, Wed, Thu', '04:00 PM - 08:30 PM', 800, 500, 200, 150, 1),
(3, 'Dr. Ashraful Alam', 'Cardiology', 'BMDC-A-31204', 'MBBS, MD (Cardiology)', 'Room-208', 'Sat, Mon, Wed', '06:00 PM - 09:30 PM', 1200, 700, 300, 250, 1),
(4, 'Dr. Nusrat Sharmin', 'Pediatrics', 'BMDC-A-45190', 'MBBS, DCH, FCPS (Child)', 'Room-105', 'Daily (Except Fri)', '10:00 AM - 02:00 PM', 700, 400, 200, 150, 1);

-- 5. DOCTOR SERIALS (Today's queue)
INSERT OR IGNORE INTO doctor_serials (id, doctor_id, patient_id, serial_date, serial_no, visit_type, fee_amount, center_cut_amount, doctor_payable_amount, payment_status, queue_status, settlement_status, shift_id) VALUES
(1, 4, 'P-10003', '2026-11-12', '#01', 'New', 700, 150, 550, 'Paid', 'Completed', 'Unsettled', 2),
(2, 4, 'P-10006', '2026-11-12', '#02', 'Followup', 400, 150, 250, 'Paid', 'Checked_In', 'Unsettled', 2),
(3, 1, 'P-10001', '2026-11-12', '#01', 'New', 1000, 200, 800, 'Paid', 'Waiting', 'Unsettled', 2),
(4, 1, 'P-10004', '2026-11-12', '#02', 'Report', 300, 0, 300, 'Paid', 'Waiting', 'Unsettled', 2),
(5, 2, 'P-10002', '2026-11-12', '#01', 'New', 800, 150, 650, 'Paid', 'Waiting', 'Unsettled', 2);

-- 6. REFERRERS & PC AGENTS
INSERT OR IGNORE INTO referrers_pc (id, name, type, mobile_no, organization, pathology_commission_pct, imaging_commission_pct, is_active) VALUES
(1, 'Dr. Shafiqul Islam', 'Doctor', '01711001122', 'Popular Consultation Center', 25, 15, 1),
(2, 'Dr. Kamrun Nahar', 'Doctor', '01811334455', 'Mirpur Maternity Clinic', 25, 15, 1),
(3, 'Md. Rafiqul Islam (PC)', 'PC_Agent', '01911667788', 'Field Referral Network', 20, 10, 1),
(4, 'Al-Amin Hossain (PC)', 'PC_Agent', '01611998877', 'Uttara Health Link', 20, 10, 1);

-- 7. TESTS CATALOG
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

-- 8. INVOICES & INVOICE ITEMS
INSERT OR IGNORE INTO invoices (id, invoice_no, patient_id, referrer_id, pc_id, subtotal, discount_amount, discount_bearer, net_payable, paid_amount, due_amount, payment_method, barcode, shift_id, created_by, created_at) VALUES
(1, 'INV-20261112-001', 'P-10001', 1, NULL, 1650, 150, 'Center', 1500, 1500, 0, 'Cash', 'HDMS261112001', 2, 2, '2026-11-12 08:45:00'),
(2, 'INV-20261112-002', 'P-10002', 2, 3, 1700, 200, 'Split', 1500, 1000, 500, 'bKash', 'HDMS261112002', 2, 2, '2026-11-12 09:30:00'),
(3, 'INV-20261112-003', 'P-10004', 1, NULL, 1950, 0, 'Center', 1950, 1950, 0, 'Cash', 'HDMS261112003', 2, 2, '2026-11-12 10:15:00');

INSERT OR IGNORE INTO invoice_items (id, invoice_id, test_id, test_code, test_name, category, unit_price, quantity, line_total) VALUES
(1, 1, 1, 'CBC', 'Complete Blood Count (CBC with ESR)', 'Pathology', 500, 1, 500),
(2, 1, 2, 'RBS', 'Random Blood Sugar (RBS)', 'Pathology', 150, 1, 150),
(3, 1, 3, 'HbA1c', 'Glycosylated Hemoglobin (HbA1c)', 'Pathology', 1000, 1, 1000),
(4, 2, 1, 'CBC', 'Complete Blood Count (CBC with ESR)', 'Pathology', 500, 1, 500),
(5, 2, 8, 'USG-WA', 'Ultrasonography of Whole Abdomen', 'Imaging', 1200, 1, 1200),
(6, 3, 6, 'LIPID', 'Fasting Lipid Profile', 'Pathology', 1100, 1, 1100),
(7, 3, 5, 'CREAT', 'Serum Creatinine', 'Pathology', 350, 1, 350),
(8, 3, 9, 'CXR', 'Digital Chest X-Ray (P/A View)', 'Imaging', 500, 1, 500);

-- 9. LAB SAMPLES & REPORTS
INSERT OR IGNORE INTO lab_samples_reports (id, invoice_id, invoice_item_id, patient_id, test_id, sample_barcode, status, result_json, narrative_html, preprinted_pad_mode, pad_top_margin_mm, collected_at, entered_by, verified_by, verified_at, delivered_at) VALUES
(1, 1, 1, 'P-10001', 1, 'SMP-261112-001A', 'Verified',
 '{"parameters":[{"name":"Hemoglobin (Hb)","value":"13.8","unit":"g/dL","ref":"13.0 - 17.0","flag":"Normal"},{"name":"Total WBC Count","value":"7800","unit":"/cumm","ref":"4000 - 11000","flag":"Normal"},{"name":"Platelet Count","value":"245000","unit":"/cumm","ref":"150000 - 450000","flag":"Normal"},{"name":"ESR (Westergren)","value":"14","unit":"mm/1st hr","ref":"0 - 15","flag":"Normal"}]}',
 NULL, 0, 35, '2026-11-12 08:55:00', 3, 3, '2026-11-12 10:40:00', NULL),
(2, 1, 2, 'P-10001', 2, 'SMP-261112-001B', 'Delivered',
 '{"parameters":[{"name":"Random Blood Sugar","value":"7.4","unit":"mmol/L","ref":"< 7.8","flag":"Normal"}]}',
 NULL, 1, 38, '2026-11-12 08:55:00', 3, 3, '2026-11-12 09:45:00', '2026-11-12 10:05:00'),
(3, 1, 3, 'P-10001', 3, 'SMP-261112-001C', 'Result_Entered',
 '{"parameters":[{"name":"HbA1c","value":"6.9","unit":"%","ref":"< 5.7 (Normal), >= 6.5 (Diabetic)","flag":"High"}]}',
 NULL, 0, 35, '2026-11-12 08:55:00', 3, NULL, NULL, NULL),
(4, 2, 4, 'P-10002', 1, 'SMP-261112-002A', 'Sample_Collected', NULL, NULL, 0, 35, '2026-11-12 09:40:00', NULL, NULL, NULL, NULL),
(5, 2, 5, 'P-10002', 8, 'SMP-261112-002B', 'Verified', NULL,
 '<h4>ULTRASONOGRAPHY OF WHOLE ABDOMEN</h4><p><strong>Liver:</strong> Normal in size and echotexture. No focal lesion seen.</p><p><strong>Gallbladder:</strong> Well-distended, wall thickness normal, no calculus.</p><p><strong>Kidneys:</strong> Both kidneys are normal in size, shape and cortical thickness. No hydronephrosis.</p><p><strong>Impression:</strong> Normal study of whole abdomen.</p>',
 1, 40, '2026-11-12 09:50:00', 3, 3, '2026-11-12 10:30:00', NULL),
(6, 3, 6, 'P-10004', 6, 'SMP-261112-003A', 'Billed', NULL, NULL, 0, 35, NULL, NULL, NULL, NULL, NULL);

-- 10. COMMISSION LEDGER
INSERT OR IGNORE INTO commission_ledger (id, referrer_id, invoice_id, category, gross_amount, commission_pct, commission_amount, discount_deduction, net_commission, payout_status, voucher_no, paid_at, shift_id) VALUES
(1, 1, 1, 'Pathology', 1650, 25, 412.5, 0, 412.5, 'Pending', NULL, NULL, 2),
(2, 2, 2, 'Pathology', 500, 25, 125, 30, 95, 'Pending', NULL, NULL, 2),
(3, 2, 2, 'Imaging', 1200, 15, 180, 70, 110, 'Pending', NULL, NULL, 2),
(4, 1, 3, 'Pathology', 1450, 25, 362.5, 0, 362.5, 'Paid', 'VCH-20261112-01', '2026-11-12 11:00:00', 2);

-- 11. PHARMACY MEDICINES & BATCHES (Top Bangladeshi Brands across Tablets, Capsules, Syrups, Injections, Inhalers)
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

INSERT OR IGNORE INTO pharmacy_sales (id, sale_no, patient_id, customer_name, customer_mobile, subtotal, discount_amount, net_payable, paid_amount, payment_method, shift_id, sold_by, created_at) VALUES
(1, 'PHR-20261112-001', 'P-10001', 'Md. Tariqul Islam', '01711223344', 280, 0, 280, 280, 'Cash', 2, 4, '2026-11-12 09:10:00');

INSERT OR IGNORE INTO pharmacy_sale_items (id, sale_id, medicine_id, batch_id, qty_units, unit_price, line_total) VALUES
(1, 1, 2, 3, 20, 7.00, 140),
(2, 1, 4, 6, 8, 17.50, 140);

-- 12. CASH LEDGER & AUDIT LOGS
INSERT OR IGNORE INTO cash_ledger (id, shift_id, direction, category, reference_type, reference_id, amount, payment_method, description, created_by, created_at) VALUES
(1, 2, 'Cash_In', 'New_Bill', 'invoice', 'INV-20261112-001', 1500, 'Cash', 'Diagnostic Bill INV-20261112-001 (Md. Tariqul Islam)', 2, '2026-11-12 08:45:00'),
(2, 2, 'Cash_In', 'Pharmacy_POS', 'pharmacy_sale', 'PHR-20261112-001', 280, 'Cash', 'Pharmacy POS PHR-20261112-001', 4, '2026-11-12 09:10:00'),
(3, 2, 'Cash_In', 'New_Bill', 'invoice', 'INV-20261112-002', 1000, 'bKash', 'Diagnostic Bill INV-20261112-002 (Nasrin Akter)', 2, '2026-11-12 09:30:00'),
(4, 2, 'Cash_In', 'Doctor_Chamber_Fee', 'doctor_serial', '1', 700, 'Cash', 'Dr. Nusrat Sharmin - Serial #01', 2, '2026-11-12 10:00:00'),
(5, 2, 'Cash_In', 'New_Bill', 'invoice', 'INV-20261112-003', 1950, 'Cash', 'Diagnostic Bill INV-20261112-003 (Abul Kalam Azad)', 2, '2026-11-12 10:15:00'),
(6, 2, 'Cash_Out', 'PC_Commission', 'commission_voucher', 'VCH-20261112-01', 362.5, 'Cash', 'Commission Payout - Dr. Shafiqul Islam', 2, '2026-11-12 11:00:00');

INSERT OR IGNORE INTO audit_logs (id, user_id, action, entity_type, entity_id, details_json) VALUES
(1, 2, 'SHIFT_OPEN', 'shift', '2', '{"shift_name":"Morning","opening_cash":5000}'),
(2, 2, 'INVOICE_CREATE', 'invoice', 'INV-20261112-001', '{"patient_id":"P-10001","net_payable":1500}'),
(3, 3, 'REPORT_VERIFY', 'lab_sample', 'SMP-261112-001A', '{"test_code":"CBC"}');
