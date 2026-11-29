import Dexie, { type Table } from 'dexie';
import type {
  BootstrapCache,
  Doctor,
  PharmacyBatch,
  PharmacyMedicine,
  ReferrerPc,
  ShiftSession,
  TestCatalogItem,
  UserSession,
} from '../types';

export interface LocalPatient {
  patient_id: string;
  mobile_no: string;
  full_name: string;
  relation_tag: string;
  gender: string;
  dob: string;
  blood_group?: string;
  address?: string;
  updated_at: string;
}

export interface LocalRecord {
  id: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface SyncQueueRow {
  id: string;
  table: string;
  op: 'upsert' | 'delete';
  recordId: string;
  payload: string;
  clientUpdatedAt: string;
  status: 'pending' | 'synced';
  syncedAt?: string;
}

export interface MetaStateRow {
  key: string;
  value: string;
  updatedAt: string;
}

export class MediDeskDB extends Dexie {
  users!: Table<UserSession & { password_hash?: string }, number>;
  shifts!: Table<ShiftSession, number>;
  patients!: Table<LocalPatient, string>;
  doctors!: Table<Doctor, number>;
  doctor_serials!: Table<LocalRecord, string>;
  referrers_pc!: Table<ReferrerPc, number>;
  tests_catalog!: Table<TestCatalogItem, number>;
  invoices!: Table<LocalRecord, string>;
  invoice_items!: Table<LocalRecord, string>;
  lab_samples_reports!: Table<LocalRecord, string>;
  commission_ledger!: Table<LocalRecord, string>;
  pharmacy_medicines!: Table<PharmacyMedicine, number>;
  pharmacy_batches!: Table<PharmacyBatch, number>;
  pharmacy_sales!: Table<LocalRecord, string>;
  pharmacy_sale_items!: Table<LocalRecord, string>;
  cash_ledger!: Table<LocalRecord, string>;
  audit_logs!: Table<LocalRecord, string>;
  system_settings!: Table<MetaStateRow, string>;
  sync_queue!: Table<SyncQueueRow, string>;
  meta_state!: Table<MetaStateRow, string>;

  constructor() {
    super('medidesk_hdms_db');
    this.version(1).stores({
      users: 'id, username, role',
      shifts: 'id, user_id, shift_date, status',
      patients: 'patient_id, mobile_no, full_name, updated_at',
      doctors: 'id, full_name, specialty',
      doctor_serials: 'id, doctor_id, patient_id, serial_date, queue_status',
      referrers_pc: 'id, name, type',
      tests_catalog: 'id, short_code, category, test_name',
      invoices: 'id, invoice_no, patient_id, barcode, created_at',
      invoice_items: 'id, invoice_id, test_id',
      lab_samples_reports: 'id, invoice_id, patient_id, sample_barcode, status',
      commission_ledger: 'id, referrer_id, invoice_id, payout_status',
      pharmacy_medicines: 'id, brand_name, generic_name, manufacturer',
      pharmacy_batches: 'id, medicine_id, batch_no, expiry_date',
      pharmacy_sales: 'id, sale_no, patient_id, created_at',
      pharmacy_sale_items: 'id, sale_id, medicine_id',
      cash_ledger: 'id, shift_id, direction, category, created_at',
      audit_logs: 'id, user_id, action, created_at',
      system_settings: 'key',
      sync_queue: 'id, table, recordId, status, clientUpdatedAt, syncedAt',
      meta_state: 'key',
    });
  }
}

export const localDb = new MediDeskDB();

export const DEMO_USERS: UserSession[] = [
  { id: 1, username: 'admin', full_name: 'Mehedi Hasan (Admin)', role: 'Admin' },
  { id: 2, username: 'reception1', full_name: 'Sadia Afrin (Front Desk)', role: 'Reception' },
  { id: 3, username: 'lab1', full_name: 'Md. Kamrul Islam (MLT)', role: 'Lab' },
  { id: 4, username: 'pharmacy1', full_name: 'Tanvir Ahmed (Pharmacist)', role: 'Pharmacy' },
];

export async function initializeLocalDatabase(): Promise<void> {
  const count = await localDb.users.count();
  if (count === 0) {
    await localDb.users.bulkPut(DEMO_USERS);
  }
  const testsCount = await localDb.tests_catalog.count();
  if (testsCount === 0) {
    await localDb.tests_catalog.bulkPut([
      { id: 1, short_code: 'CBC', test_name: 'Complete Blood Count (CBC with ESR)', category: 'Pathology', department: 'Hematology', price: 500, delivery_time: '3 Hours', sample_type: 'EDTA Whole Blood' },
      { id: 2, short_code: 'RBS', test_name: 'Random Blood Sugar (RBS)', category: 'Pathology', department: 'Biochemistry', price: 150, delivery_time: '1 Hour', sample_type: 'Fluoride Plasma / Serum' },
      { id: 3, short_code: 'HbA1c', test_name: 'Glycosylated Hemoglobin (HbA1c)', category: 'Pathology', department: 'Biochemistry', price: 1000, delivery_time: '4 Hours', sample_type: 'EDTA Whole Blood' },
      { id: 8, short_code: 'USG-WA', test_name: 'Ultrasonography of Whole Abdomen', category: 'Imaging', department: 'Ultrasonography', price: 1200, delivery_time: '1 Hour', sample_type: 'Imaging' },
      { id: 9, short_code: 'CXR', test_name: 'Digital Chest X-Ray (P/A View)', category: 'Imaging', department: 'Radiology', price: 500, delivery_time: '1 Hour', sample_type: 'Imaging' },
      { id: 10, short_code: 'ECG', test_name: '12-Lead Electrocardiogram (ECG)', category: 'Imaging', department: 'Cardiology', price: 300, delivery_time: '30 Mins', sample_type: 'Imaging' },
    ]);
  }
}

export async function hydrateDexieFromBootstrap(data: BootstrapCache): Promise<void> {
  await localDb.transaction(
    'rw',
    [
      localDb.tests_catalog,
      localDb.doctors,
      localDb.referrers_pc,
      localDb.pharmacy_medicines,
      localDb.pharmacy_batches,
      localDb.meta_state,
    ],
    async () => {
      if (data.tests_catalog?.length) await localDb.tests_catalog.bulkPut(data.tests_catalog);
      if (data.doctors?.length) await localDb.doctors.bulkPut(data.doctors);
      if (data.referrers_pc?.length) await localDb.referrers_pc.bulkPut(data.referrers_pc);
      if (data.pharmacy_medicines?.length) await localDb.pharmacy_medicines.bulkPut(data.pharmacy_medicines);
      if (data.pharmacy_batches?.length) await localDb.pharmacy_batches.bulkPut(data.pharmacy_batches);
      await localDb.meta_state.put({
        key: 'lastBootstrapAt',
        value: data.syncedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  );
}
