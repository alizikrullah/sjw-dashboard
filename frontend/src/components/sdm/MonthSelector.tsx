import { ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function MonthSelector({
  month,
  year,
  onChange,
}: {
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
}) {
  function go(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    onChange(m, y);
  }

  return (
    <div className="flex items-center gap-2">
      <button onClick={() => go(-1)} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Bulan sebelumnya">
        <ChevronLeft size={16} />
      </button>
      <span className="w-36 text-center text-sm font-medium text-slate-700">{MONTH_NAMES[month - 1]} {year}</span>
      <button onClick={() => go(1)} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Bulan berikutnya">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
