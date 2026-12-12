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
    <div className="flex flex-1 flex-col gap-1 px-5 py-4">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span
        className={clsx(
          'font-mono text-xl font-semibold tracking-tight',
          tone === 'danger' && 'text-rose-600',
          tone === 'warning' && 'text-amber-600',
          tone === 'default' && 'text-slate-900',
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function StatChipRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:flex sm:flex-wrap sm:divide-y-0">
      {children}
    </div>
  );
}
