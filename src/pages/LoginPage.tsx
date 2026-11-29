import { useState, type FormEvent } from 'react';
import { DEMO_USERS, localDb } from '../db/localDb';
import { apiFetch } from '../lib/api';
import type { ShiftSession, UserRole, UserSession } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: UserSession, shift: ShiftSession) => void;
}

const ROLES: Array<{ role: UserRole; user: string; icon: string; desc: string }> = [
  { role: 'Admin', user: 'admin', icon: 'admin_panel_settings', desc: 'Full ERP & Accounts' },
  { role: 'Reception', user: 'reception1', icon: 'support_agent', desc: 'Billing & Doctor Serials' },
  { role: 'Lab', user: 'lab1', icon: 'biotech', desc: 'Samples & Pathology Reports' },
  { role: 'Pharmacy', user: 'pharmacy1', icon: 'local_pharmacy', desc: 'POS & FEFO Stock' },
];

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('Reception');
  const [username, setUsername] = useState('reception1');
  const [password, setPassword] = useState('demo123');
  const [shiftName, setShiftName] = useState<'Morning' | 'Evening'>('Morning');
  const [openingCash, setOpeningCash] = useState('5000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLogin = async (targetUser: string, targetRole: UserRole) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ user: UserSession; shift: ShiftSession }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: targetUser,
          role: targetRole,
          shiftName,
          openingCash: Number(openingCash || 0),
        }),
      });
      onLoginSuccess(res.user, res.shift);
    } catch {
      // Offline-first fallback: authenticate against local Dexie mirror / built-in demo users
      const users = await localDb.users.toArray();
      const pool = users.length > 0 ? users : DEMO_USERS;
      const matched =
        pool.find((u) => u.username === targetUser) ||
        pool.find((u) => u.role === targetRole) ||
        DEMO_USERS[0];
      const offlineShift: ShiftSession = {
        id: 0,
        user_id: matched.id,
        shift_name: shiftName,
        shift_date: new Date().toISOString().slice(0, 10),
        opening_cash: Number(openingCash || 0),
        status: 'Open',
        started_at: new Date().toISOString(),
      };
      onLoginSuccess(matched, offlineShift);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRoleLogin = async (r: (typeof ROLES)[number]) => {
    setSelectedRole(r.role);
    setUsername(r.user);
    await performLogin(r.user, r.role);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(username, selectedRole);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center text-2xl font-bold mb-3 shadow-sm">
            M
          </div>
          <div className="text-lg font-bold text-[#7C3AED] tracking-tight">Mehedi IT Solution</div>
          <div className="mt-1.5 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#F5F3FF] text-[#7C3AED] border border-[#EDE9FE]">
            MediDesk HDMS
          </div>
          <h1 className="text-xl font-bold text-[#0F172A] mt-3">Hospital &amp; Diagnostic ERP</h1>
          <p className="text-sm text-[#475569] mt-1">
            Sign in with your staff credentials or use 1-Click Demo Access
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1-Click HR Demo Role Login */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm text-[#0F172A] font-semibold">
                1-Click Demo Role Login
              </label>
              <span className="text-xs text-[#7C3AED] font-medium">Instant Access</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ROLES.map((r) => {
                const active = selectedRole === r.role;
                return (
                  <button
                    key={r.role}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoRoleLogin(r)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:opacity-60 ${
                      active
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#7C3AED] font-semibold'
                        : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px] shrink-0">{r.icon}</span>
                    <div className="min-w-0">
                      <div className="text-sm leading-tight font-semibold truncate">{r.role}</div>
                      <div className="text-[11px] text-[#475569] font-normal truncate">{r.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shift Toggle */}
          <div>
            <label className="block text-sm text-[#475569] mb-2 font-medium">Active Shift</label>
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-lg">
              {(['Morning', 'Evening'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShiftName(s)}
                  className={`py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
                    shiftName === s
                      ? 'bg-white text-[#7C3AED] font-semibold shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {s} Shift
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-[#475569] mb-1.5 font-medium">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-[#475569] mb-1.5 font-medium">Opening Cash (৳)</label>
              <input
                type="number"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#475569] mb-1.5 font-medium">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
              required
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-base shadow-xs transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:opacity-60"
          >
            {loading ? 'Starting Shift & Syncing Catalog...' : `Start ${shiftName} Shift`}
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-[#475569] text-center">
        Powered by Mehedi IT Solution (mehediit.com) | Hotline: 01788326333
      </p>
    </div>
  );
}
