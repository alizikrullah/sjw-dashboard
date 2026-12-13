import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function DaySelector({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const label = new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex items-center gap-2">
      <button onClick={() => onChange(addDays(date, -1))} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Hari sebelumnya">
        <ChevronLeft size={16} />
      </button>
      <label className="relative flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <Calendar size={14} className="text-slate-400" />
        {label}
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <button onClick={() => onChange(addDays(date, 1))} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Hari berikutnya">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
