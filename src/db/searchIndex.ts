import { localDb, type LocalPatient } from './localDb';
import type { Doctor, PharmacyMedicine, TestCatalogItem } from '../types';

interface IndexedItem<T> {
  searchText: string;
  item: T;
}

const testIndex = new Map<number, IndexedItem<TestCatalogItem>>();
const doctorIndex = new Map<number, IndexedItem<Doctor>>();
const medicineIndex = new Map<number, IndexedItem<PharmacyMedicine>>();
const patientIndex = new Map<string, IndexedItem<LocalPatient>>();

export async function rebuildSearchIndexes(): Promise<void> {
  const [tests, doctors, medicines, patients] = await Promise.all([
    localDb.tests_catalog.toArray(),
    localDb.doctors.toArray(),
    localDb.pharmacy_medicines.toArray(),
    localDb.patients.toArray(),
  ]);

  testIndex.clear();
  for (const t of tests) {
    testIndex.set(t.id, {
      searchText: `${t.short_code} ${t.test_name} ${t.category} ${t.department}`.toLowerCase(),
      item: t,
    });
  }

  doctorIndex.clear();
  for (const d of doctors) {
    doctorIndex.set(d.id, {
      searchText: `${d.full_name} ${d.specialty} ${d.bmdc_no} ${d.room_no}`.toLowerCase(),
      item: d,
    });
  }

  medicineIndex.clear();
  for (const m of medicines) {
    medicineIndex.set(m.id, {
      searchText: `${m.brand_name} ${m.generic_name} ${m.manufacturer} ${m.strength}`.toLowerCase(),
      item: m,
    });
  }

  patientIndex.clear();
  for (const p of patients) {
    patientIndex.set(p.patient_id, {
      searchText: `${p.patient_id} ${p.mobile_no} ${p.full_name}`.toLowerCase(),
      item: p,
    });
  }
}

export function searchTests(query: string, limit = 25): TestCatalogItem[] {
  const q = query.trim().toLowerCase();
  const results: TestCatalogItem[] = [];
  for (const entry of testIndex.values()) {
    if (!q || entry.searchText.includes(q)) {
      results.push(entry.item);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function searchDoctors(query: string, limit = 25): Doctor[] {
  const q = query.trim().toLowerCase();
  const results: Doctor[] = [];
  for (const entry of doctorIndex.values()) {
    if (!q || entry.searchText.includes(q)) {
      results.push(entry.item);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function searchMedicines(query: string, limit = 25): PharmacyMedicine[] {
  const q = query.trim().toLowerCase();
  const results: PharmacyMedicine[] = [];
  for (const entry of medicineIndex.values()) {
    if (!q || entry.searchText.includes(q)) {
      results.push(entry.item);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function searchPatients(query: string, limit = 25): LocalPatient[] {
  const q = query.trim().toLowerCase();
  const results: LocalPatient[] = [];
  for (const entry of patientIndex.values()) {
    if (!q || entry.searchText.includes(q)) {
      results.push(entry.item);
      if (results.length >= limit) break;
    }
  }
  return results;
}
