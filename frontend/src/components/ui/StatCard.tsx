import type { ReactNode } from 'react';
import clsx from 'clsx';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'warning' | 'danger';
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p
            className={clsx(
              'mt-2 text-2xl font-semibold tracking-tight',
              tone === 'danger' && 'text-rose-600',
              tone === 'warning' && 'text-amber-600',
              tone === 'default' && 'text-slate-900',
            )}
          >
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        {icon && <div className="rounded-lg bg-slate-50 p-2.5 text-slate-500">{icon}</div>}
      </div>
    </div>
  );
}
