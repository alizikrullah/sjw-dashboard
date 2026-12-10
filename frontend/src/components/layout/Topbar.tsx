'use client';

import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';

const TITLES: Record<string, string> = {
  '/': 'Dashboard Overview',
  '/pekerjaan': 'Pekerjaan / Work Order',
  '/keuangan': 'Keuangan',
  '/sdm': 'SDM & Tenaga Kerja',
  '/inventaris': 'Inventaris',
  '/dokumen': 'Dokumen & Sertifikasi',
  '/klien': 'Klien',
};

export function Topbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const title = TITLES[pathname] ?? 'SJW Dashboard';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-900">{user?.name ?? '—'}</p>
          <p className="text-xs text-slate-500">{user?.role ?? ''}</p>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <LogOut size={14} />
          Keluar
        </button>
      </div>
    </header>
  );
}
