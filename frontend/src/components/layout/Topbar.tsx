import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LogOut, Menu, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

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

// Avatar + nama + role dibungkus JADI SATU trigger dropdown (dulu avatar,
// teks, dan tombol Keluar berdiri sendiri-sendiri -- keliatan berantakan,
// icon vs tulisan ga jelas yang mana). Keluar disembunyiin di dalam dropdown
// + wajib konfirmasi dulu, ga langsung logout begitu diklik kayak sebelumnya.
function UserMenu({ name, roleLabel, onLogout }: { name?: string; roleLabel?: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-50 sm:gap-2.5 sm:pr-2.5"
      >
        <Avatar name={name} />
        <div className="hidden text-left sm:block">
          <p className="text-sm font-medium text-slate-900">{name ?? '-'}</p>
          <p className="text-xs text-slate-500">{roleLabel ?? ''}</p>
        </div>
        <ChevronDown size={16} className={`hidden shrink-0 text-slate-400 transition-transform sm:block ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg shadow-slate-200/60">
          <div className="border-b border-slate-100 px-3.5 py-2.5 sm:hidden">
            <p className="truncate text-sm font-medium text-slate-900">{name ?? '-'}</p>
            <p className="truncate text-xs text-slate-500">{roleLabel ?? ''}</p>
          </div>
          <button
            onClick={() => { setOpen(false); setConfirmOpen(true); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut size={15} /> Keluar
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Keluar dari akun"
        message="Yakin mau keluar? Sesi lo bakal diakhiri dan harus login lagi buat lanjut."
        confirmLabel="Keluar"
        danger
        onConfirm={onLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
