import { useState } from 'react';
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
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { ModuleKey } from '@/lib/types';

const NAV_ITEMS: { to: string; label: string; icon: typeof LayoutDashboard; module?: ModuleKey }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pekerjaan', label: 'Pekerjaan', icon: ClipboardList, module: 'PEKERJAAN' },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet, module: 'KEUANGAN' },
  { to: '/sdm', label: 'SDM', icon: Users, module: 'SDM' },
  { to: '/inventaris', label: 'Inventaris', icon: Boxes, module: 'INVENTARIS' },
  { to: '/dokumen', label: 'Dokumen & Sertifikasi', icon: FileCheck2, module: 'DOKUMEN' },
  { to: '/klien', label: 'Klien', icon: Building2, module: 'KLIEN' },
];

const STORAGE_KEY = 'sjw_sidebar_collapsed';

export function Sidebar() {
  const { can, user } = useAuth();
  const [collapsed, setCollapsed] = useState(() => window.localStorage.getItem(STORAGE_KEY) === '1');

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  }

  const visibleItems = NAV_ITEMS.filter((item) => !item.module || can(item.module));

  return (
    <aside
      className={clsx(
        'flex h-screen shrink-0 flex-col bg-slate-900 text-slate-300 transition-[width] duration-200',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      <div className={clsx('flex items-center gap-2 px-5 py-5', collapsed && 'justify-center px-0')}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
          <Factory size={18} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">SJW Dashboard</p>
            <p className="truncate text-[11px] text-slate-400">Sumber Jayatama Wiguna</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}

        {user?.role.isSuperRole && (
          <NavLink
            to="/pengaturan"
            title={collapsed ? 'Pengaturan' : undefined}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-0',
                isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
              )
            }
          >
            <Settings size={18} className="shrink-0" />
            {!collapsed && <span className="truncate">Pengaturan</span>}
          </NavLink>
        )}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <button
          onClick={toggle}
          title={collapsed ? 'Perbesar sidebar' : 'Perkecil sidebar'}
          className={clsx(
            'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
          {!collapsed && <span>Perkecil sidebar</span>}
        </button>
      </div>
    </aside>
  );
}
