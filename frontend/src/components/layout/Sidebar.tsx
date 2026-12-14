import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard,
  ClipboardList,
  Wallet,
  Users,
  Boxes,
  FileCheck2,
  Building2,
  Factory,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  CalendarCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { ModuleKey } from '@/lib/types';

const NAV_ITEMS: { to: string; label: string; icon: typeof LayoutDashboard; module?: ModuleKey }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pekerjaan', label: 'Work Order', icon: ClipboardList, module: 'PEKERJAAN' },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet, module: 'KEUANGAN' },
  { to: '/sdm', label: 'SDM', icon: Users, module: 'SDM' },
  { to: '/inventaris', label: 'Inventaris', icon: Boxes, module: 'INVENTARIS' },
  { to: '/dokumen', label: 'Dokumen & Sertifikasi', icon: FileCheck2, module: 'DOKUMEN' },
  { to: '/klien', label: 'Klien', icon: Building2, module: 'KLIEN' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/**
 * Di desktop (lg+): sidebar statis, bisa di-collapse jadi icon-only.
 * Di mobile/tablet (<lg): sidebar jadi drawer overlay yang default-nya
 * tersembunyi di luar layar, muncul lewat tombol hamburger di Topbar, dan
 * selalu full-width + full-label (konsep "collapsed" ga relevan buat overlay
 * sementara). Satu komponen buat dua perilaku, dibedain lewat class lg:.
 */
export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const { can, user } = useAuth();

  const isKaryawan = user?.role.key === 'KARYAWAN';
  const visibleItems = isKaryawan
    ? [{ to: '/absen-saya', label: 'Absen Saya', icon: CalendarCheck }]
    : NAV_ITEMS.filter((item) => !item.module || can(item.module));

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={onCloseMobile} aria-hidden="true" />
      )}
      <aside
        className={clsx(
          'flex flex-col bg-slate-900 text-slate-300 transition-[transform,width] duration-200',
          'fixed inset-y-0 left-0 z-50 h-screen w-64 -translate-x-full',
          'lg:static lg:translate-x-0 lg:shrink-0',
          mobileOpen && 'translate-x-0',
          collapsed ? 'lg:w-[72px]' : 'lg:w-64',
        )}
      >
        <div className={clsx('flex items-center gap-2 px-5 py-5', collapsed && 'lg:justify-center lg:px-0')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Factory size={18} />
          </div>
          <div className={clsx('min-w-0 flex-1', collapsed && 'lg:hidden')}>
            <p className="truncate text-sm font-semibold text-white">SJW Dashboard</p>
            <p className="truncate text-[11px] text-slate-400">Sumber Jayatama Wiguna</p>
          </div>
          <button
            onClick={onCloseMobile}
            aria-label="Tutup menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={collapsed ? item.label : undefined}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    collapsed && 'lg:justify-center lg:px-0',
                    isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                  )
                }
              >
                <Icon size={18} className="shrink-0" />
                <span className={clsx('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
              </NavLink>
            );
          })}

          {user?.role.isSuperRole && (
            <NavLink
              to="/pengaturan"
              title={collapsed ? 'Pengaturan' : undefined}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  collapsed && 'lg:justify-center lg:px-0',
                  isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Settings size={18} className="shrink-0" />
              <span className={clsx('truncate', collapsed && 'lg:hidden')}>Pengaturan</span>
            </NavLink>
          )}
        </nav>

        <div className="hidden border-t border-slate-800 p-3 lg:block">
          <button
            onClick={onToggleCollapsed}
            title={collapsed ? 'Perbesar sidebar' : 'Perkecil sidebar'}
            className={clsx(
              'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Perkecil sidebar</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
