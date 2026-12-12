import clsx from 'clsx';

/**
 * Item di dalam satu strip metrik horizontal (bukan kotak kartu terpisah per
 * angka), biar KPI ga keliatan kayak "4 kotak kembar identik" generik.
 */
export function StatChip({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'warning' | 'danger';
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3.5 sm:px-5 sm:py-4">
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
  );
}

export function StatChipRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 divide-y divide-slate-100 min-[400px]:grid-cols-2 min-[400px]:divide-x sm:flex sm:flex-wrap sm:divide-y-0">
      {children}
    </div>
  );
}
