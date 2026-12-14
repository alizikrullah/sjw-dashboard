import { useLocation } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Avatar } from '@/components/ui/Avatar';

const TITLES: Record<string, string> = {
  '/pekerjaan': 'Work Order',
  '/keuangan': 'Keuangan',
  '/sdm': 'SDM & Tenaga Kerja',
  '/inventaris': 'Inventaris',
  '/dokumen': 'Dokumen & Sertifikasi',
  '/klien': 'Klien',
  '/pengaturan': 'Pengaturan',
  '/absen-saya': 'Absen Saya',
};

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const title = TITLES[pathname];

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3 lg:h-16 lg:px-6">
      <button
        onClick={onOpenMobileMenu}
        aria-label="Buka menu"
        className="-ml-1 shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
      >
        <Menu size={20} />
      </button>
      {/* Halaman Dashboard punya header sapaan sendiri, topbar generik ga perlu judul lagi di situ. */}
      {title && <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 lg:flex-none lg:text-lg">{title}</h1>}
      <div className="ml-auto flex items-center">
        <UserMenu name={user?.name} roleLabel={user?.role.label} onLogout={logout} />
      </div>
    </header>
  );
}

function UserMenu({ name, roleLabel, onLogout }: { name?: string; roleLabel?: string; onLogout: () => void }) {
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Avatar name={name} />
      <div className="hidden text-right sm:block">
        <p className="text-sm font-medium text-slate-900">{name ?? '-'}</p>
        <p className="text-xs text-slate-500">{roleLabel ?? ''}</p>
      </div>
      <button
        onClick={onLogout}
        aria-label="Keluar"
        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:px-3"
      >
        <LogOut size={14} />
        <span className="hidden sm:inline">Keluar</span>
      </button>
    </div>
  );
}
