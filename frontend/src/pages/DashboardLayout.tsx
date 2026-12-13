import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import type { ModuleKey } from '@/lib/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';

const PATH_MODULE: Record<string, ModuleKey> = {
  '/pekerjaan': 'PEKERJAAN',
  '/keuangan': 'KEUANGAN',
  '/sdm': 'SDM',
  '/inventaris': 'INVENTARIS',
  '/dokumen': 'DOKUMEN',
  '/klien': 'KLIEN',
};

const COLLAPSE_STORAGE_KEY = 'sjw_sidebar_collapsed';

export default function DashboardLayout() {
  const { user, loading, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login', { replace: true });
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    // Karyawan cuma boleh di 1 halaman self-service, modul lain bukan urusan dia.
    if (user.role.key === 'KARYAWAN') {
      if (pathname !== '/absen-saya') navigate('/absen-saya', { replace: true });
      return;
    }
    // Jaga-jaga kalau user ngetik URL modul yang ga dia punya akses (backend udah nolak juga,
    // ini cuma biar UX-nya ga nyasar ke halaman kosong/error).
    if (pathname === '/pengaturan' && !user.role.isSuperRole) {
      navigate('/', { replace: true });
      return;
    }
    const requiredModule = PATH_MODULE[pathname];
    if (requiredModule && !can(requiredModule)) {
      navigate('/', { replace: true });
    }
  }, [pathname, user, can, navigate]);

  // Drawer mobile nutup otomatis tiap pindah halaman.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0');
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">Memuat...</div>;
  }

  if (!user) return null;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto bg-slate-50 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
