import { useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';

const TITLES: Record<string, string> = {
  '/pekerjaan': 'Pekerjaan / Work Order',
  '/keuangan': 'Keuangan',
  '/sdm': 'SDM & Tenaga Kerja',
  '/inventaris': 'Inventaris',
  '/dokumen': 'Dokumen & Sertifikasi',
  '/klien': 'Klien',
  '/pengaturan': 'Pengaturan',
};

export function Topbar() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const title = TITLES[pathname];

  // Halaman Dashboard punya header sapaan sendiri, topbar generik ga perlu judul lagi di situ.
  if (!title) {
    return (
      <header className="flex h-16 shrink-0 items-center justify-end border-b border-slate-200 bg-white px-6">
        <UserMenu name={user?.name} roleLabel={user?.role.label} onLogout={logout} />
      </header>
    );
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <UserMenu name={user?.name} roleLabel={user?.role.label} onLogout={logout} />
    </header>
  );
}

function UserMenu({ name, roleLabel, onLogout }: { name?: string; roleLabel?: string; onLogout: () => void }) {
  return (
    <div className="flex items-center gap-4">
      <div className="text-right">
        <p className="text-sm font-medium text-slate-900">{name ?? '-'}</p>
        <p className="text-xs text-slate-500">{roleLabel ?? ''}</p>
      </div>
      <button
        onClick={onLogout}
        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        <LogOut size={14} />
        Keluar
      </button>
    </div>
  );
}
