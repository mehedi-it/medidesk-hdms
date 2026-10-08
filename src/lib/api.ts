import { getStoredSession } from './cache';
import type { ShiftSession, UserSession } from '../types';

export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const session = getStoredSession<{ user: UserSession; shift: ShiftSession }>();
  const role = session?.user?.role || '';
  const userId = session?.user?.id ? String(session.user.id) : '';

  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(role ? { 'X-User-Role': role } : {}),
      ...(userId ? { 'X-User-Id': userId } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
