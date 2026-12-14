import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

const TONE_ICON_CLASS = {
  default: 'bg-blue-50 text-blue-600',
  warning: 'bg-amber-50 text-amber-600',
  danger: 'bg-rose-50 text-rose-600',
};

/**
 * Item di dalam satu strip metrik horizontal (bukan kotak kartu terpisah per
 * angka), biar KPI ga keliatan kayak "4 kotak kembar identik" generik. Icon
 * opsional dikasih badge warna senada tone-nya -- bukan dekorasi doang, bantu
 * scan cepat pas banyak metrik berjejer.
 */
export function StatChip({
  label,
  value,
  tone = 'default',
  icon: Icon,
}: {
  label: string;
  value: string;
  tone?: 'default' | 'warning' | 'danger';
  icon?: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
      {Icon && (
        <span className={clsx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', TONE_ICON_CLASS[tone])}>
          <Icon size={17} />
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-xs font-medium text-slate-500">{label}</span>
        <span
          className={clsx(
            'truncate font-mono text-base font-semibold tracking-tight sm:text-xl',
            tone === 'danger' && 'text-rose-600',
            tone === 'warning' && 'text-amber-600',
            tone === 'default' && 'text-slate-900',
          )}
          title={value}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

export function StatChipRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 divide-y divide-slate-100 min-[400px]:grid-cols-2 min-[400px]:divide-x sm:flex sm:flex-wrap sm:divide-y-0">
      {children}
    </div>
  );
}
