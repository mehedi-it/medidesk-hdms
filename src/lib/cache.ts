import type { BootstrapCache, PharmacyBatch, PharmacyMedicine, TestCatalogItem } from '../types';

const CACHE_KEY = 'hdms_bootstrap_cache_v1';
const SESSION_KEY = 'hdms_user_session_v1';

export function getBootstrapCache(): BootstrapCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as BootstrapCache) : null;
  } catch {
    return null;
  }
}

export function setBootstrapCache(data: BootstrapCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredSession<T>(): T | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: unknown): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * <5ms zero-read local search for tests_catalog
 */
export function filterTestsLocal(tests: TestCatalogItem[], query: string): TestCatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return tests;
  return tests.filter(
    (t) =>
      t.short_code.toLowerCase().includes(q) ||
      t.test_name.toLowerCase().includes(q) ||
      t.department.toLowerCase().includes(q)
  );
}

/**
 * <5ms zero-read local search for pharmacy_medicines with FEFO batch info
 */
export function filterMedicinesLocal(
  medicines: PharmacyMedicine[],
  batches: PharmacyBatch[],
  query: string
): Array<PharmacyMedicine & { totalStock: number; fefoBatch: PharmacyBatch | null }> {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? medicines.filter(
      (m) =>
        m.brand_name.toLowerCase().includes(q) ||
        m.generic_name.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q)
    )
    : medicines;

  return filtered.slice(0, 40).map((m) => {
    const medBatches = batches.filter((b) => b.medicine_id === m.id && b.qty_available > 0);
    const totalStock = medBatches.reduce((s, b) => s + b.qty_available, 0);
    return {
      ...m,
      totalStock,
      fefoBatch: medBatches[0] || null,
    };
  });
}

/**
 * Dynamic age calculation in Years / Months / Days from DOB
 */
export function formatAgeFromDob(dobStr: string): string {
  if (!dobStr) return '-';
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return '-';
  const now = new Date();
  let years = now.getFullYear() - dob.getFullYear();
  let months = now.getMonth() - dob.getMonth();
  let days = now.getDate() - dob.getDate();

  if (days < 0) {
    months--;
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years >= 1) return days > 0 ? `${years}Y ${months}M ${days}D` : `${years}Y ${months}M`;
  if (months >= 1) return `${months}M ${days}D`;
  return `${days}D`;
}

export function formatBDT(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString('en-BD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

