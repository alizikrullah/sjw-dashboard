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
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pekerjaan', label: 'Pekerjaan', icon: ClipboardList },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet },
  { to: '/sdm', label: 'SDM', icon: Users },
  { to: '/inventaris', label: 'Inventaris', icon: Boxes },
  { to: '/dokumen', label: 'Dokumen & Sertifikasi', icon: FileCheck2 },
  { to: '/klien', label: 'Klien', icon: Building2 },
];

export function Sidebar() {
  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
          <Factory size={18} />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">SJW Dashboard</p>
          <p className="text-[11px] text-slate-400">Sumber Jayatama Wiguna</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Icon size={18} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-5 py-4 text-[11px] text-slate-500">
        Demo dashboard — data dummy
      </div>
    </aside>
  );
}
