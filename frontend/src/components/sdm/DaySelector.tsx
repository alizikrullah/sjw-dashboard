import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

function addDays(dateStr: string, delta: number): string {
  // Parse & manipulasi full UTC (bukan local time lalu di-extract via
  // toISOString yang selalu UTC) -- campur local-parse + UTC-extract bikin
  // hasilnya geser 1 hari diam-diam kalau timezone browser > UTC (misal WIB
  // +7): "selanjutnya" jadi net 0 (keliatan ga ngefek), "sebelumnya" malah
  // loncat 2 hari. Konsisten UTC dari awal sampe akhir biar ga ada konversi.
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function DaySelector({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const label = new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  function openPicker() {
    // showPicker() dipanggil manual -- klik di invisible <input type=date> yang
    // di-overlay ga selalu kena area kecil "buka kalender" bawaan browser (cuma
    // sebagian kecil area input yang trigger-nya, bukan seluruh permukaan).
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button onClick={() => onChange(addDays(date, -1))} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Hari sebelumnya">
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        onClick={openPicker}
        className="relative flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <Calendar size={14} className="text-slate-400" />
        {label}
        <input
          ref={inputRef}
          type="date"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="pointer-events-none absolute inset-0 opacity-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      </button>
      <button onClick={() => onChange(addDays(date, 1))} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" aria-label="Hari berikutnya">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
