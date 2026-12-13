import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { api, ApiClientError } from '@/lib/api';
import type { AttendanceStatus } from '@/lib/types';
import { MonthSelector } from '@/components/ui/MonthSelector';

interface GridResponse {
  month: number;
  year: number;
  employees: { id: string; name: string; position: string }[];
  attendances: { employeeId: string; date: string; status: AttendanceStatus }[];
}

const CELL_CLASS: Record<AttendanceStatus, string> = {
  HADIR: 'bg-emerald-50 text-emerald-700',
  IZIN: 'bg-blue-50 text-blue-700',
  SAKIT: 'bg-amber-50 text-amber-700',
};
const CELL_LETTER: Record<AttendanceStatus, string> = { HADIR: 'H', IZIN: 'I', SAKIT: 'S' };

function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

export function AttendanceGrid() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<GridResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<GridResponse>(`/api/attendance?month=${month}&year=${year}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Gagal memuat absensi'))
      .finally(() => setLoading(false));
  }, [month, year]);

  const days = data ? Array.from({ length: daysInMonth(data.month, data.year) }, (_, i) => i + 1) : [];

  // map employeeId -> { 'YYYY-MM-DD': status }
  const byEmployee = new Map<string, Map<string, AttendanceStatus>>();
  for (const a of data?.attendances ?? []) {
    if (!byEmployee.has(a.employeeId)) byEmployee.set(a.employeeId, new Map());
    byEmployee.get(a.employeeId)!.set(a.date.slice(0, 10), a.status);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">Status dari self-service tiap karyawan. H = Hadir, I = Izin, S = Sakit, kosong = belum diisi.</p>
        <MonthSelector month={month} year={year} onChange={(m, y) => { setMonth(m); setYear(y); }} />
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full whitespace-nowrap text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-slate-500">
              <th className="sticky left-0 bg-slate-50 px-3 py-2 text-left font-medium">Nama</th>
              {days.map((d) => (
                <th key={d} className="min-w-[28px] px-1 py-2 text-center font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={days.length + 1} className="px-3 py-6 text-center text-slate-400">Memuat...</td>
              </tr>
            )}
            {!loading && data?.employees.length === 0 && (
              <tr>
                <td colSpan={days.length + 1} className="px-3 py-6 text-center text-slate-400">Belum ada karyawan aktif.</td>
              </tr>
            )}
            {!loading && data?.employees.map((emp) => {
              const records = byEmployee.get(emp.id);
              return (
                <tr key={emp.id} className="border-b border-slate-50 last:border-0">
                  <td className="sticky left-0 bg-white px-3 py-1.5 font-medium text-slate-700">{emp.name}</td>
                  {days.map((d) => {
                    const dateKey = `${data.year}-${String(data.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    const status = records?.get(dateKey);
                    return (
                      <td key={d} className="px-1 py-1.5 text-center">
                        {status ? (
                          <span className={clsx('inline-flex h-5 w-5 items-center justify-center rounded font-semibold', CELL_CLASS[status])}>
                            {CELL_LETTER[status]}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
