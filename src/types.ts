export type UserRole = 'Admin' | 'Reception' | 'Lab' | 'Pharmacy';

export type RoutePath =
  | '/'
  | '/login'
  | '/dashboard'
  | '/billing'
  | '/doctors'
  | '/lab'
  | '/commissions'
  | '/pharmacy'
  | '/accounts';

export interface UserSession {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

export interface ShiftSession {
  id: number;
  user_id: number;
  shift_name: 'Morning' | 'Evening';
  shift_date: string;
  opening_cash: number;
  closing_cash?: number | null;
  expected_cash?: number | null;
  variance_amount?: number;
  status: 'Open' | 'Handed_Over';
  started_at: string;
  ended_at?: string | null;
  handover_notes?: string | null;
  user_name?: string;
}

export interface Patient {
  patient_id: string;
  mobile_no: string;
  full_name: string;
  relation_tag: 'Self' | 'Wife' | 'Son' | 'Daughter' | 'Father' | 'Mother' | 'Other';
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  blood_group?: string | null;
  address?: string | null;
}

export interface TestCatalogItem {
  id: number;
  short_code: string;
  test_name: string;
  category: 'Pathology' | 'Imaging';
  department: string;
  price: number;
  delivery_time: string;
  sample_type: string;
}

export interface Doctor {
  id: number;
  full_name: string;
  specialty: string;
  bmdc_no: string;
  qualification?: string;
  room_no: string;
  visiting_days: string;
  visiting_time: string;
  fee_new: number;
  fee_followup: number;
  fee_report: number;
  center_cut_amount: number;
}

export interface ReferrerPc {
  id: number;
  name: string;
  type: 'Doctor' | 'PC_Agent';
  mobile_no?: string;
  organization?: string;
  pathology_commission_pct: number;
  imaging_commission_pct: number;
}

export interface PharmacyMedicine {
  id: number;
  brand_name: string;
  generic_name: string;
  manufacturer: string;
  dosage_form: string;
  strength: string;
  unit_name: string;
  strip_size: number;
  box_size: number;
  mrp_per_unit: number;
  reorder_level: number;
}

export interface PharmacyBatch {
  id: number;
  medicine_id: number;
  batch_no: string;
  expiry_date: string;
  purchase_price: number;
  mrp_per_unit: number;
  qty_available: number;
  days_to_expiry?: number;
}

export interface BootstrapCache {
  catalog_version?: string;
  syncedAt: string;
  tests_catalog: TestCatalogItem[];
  doctors: Doctor[];
  referrers_pc: ReferrerPc[];
  pharmacy_medicines: PharmacyMedicine[];
  pharmacy_batches: PharmacyBatch[];
  activeShift: ShiftSession | null;
}

