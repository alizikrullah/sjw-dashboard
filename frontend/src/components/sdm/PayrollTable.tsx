import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { formatCurrency } from '@/lib/format';
import { MonthSelector } from '@/components/ui/MonthSelector';

interface PayrollRow {
  employeeId: string;
  employeeName: string;
  position: string;
  totalHours: number;
  regularSalary: number;
  overtimeHours: number;
  overtimeSalary: number;
  totalSalary: number;
}
interface PayrollResponse {
  month: number;
  year: number;
  ratePerHour: number;
  rows: PayrollRow[];
}

export function PayrollTable({ initialMonth, initialYear }: { initialMonth?: number; initialYear?: number }) {
  const now = new Date();
  const [month, setMonth] = useState(initialMonth ?? now.getMonth() + 1);
  const [year, setYear] = useState(initialYear ?? now.getFullYear());
  const [data, setData] = useState<PayrollResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<PayrollResponse>(`/api/attendance/payroll?month=${month}&year=${year}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Gagal memuat data gaji'))
      .finally(() => setLoading(false));
  }, [month, year]);

  const totalHours = data?.rows.reduce((sum, r) => sum + r.totalHours, 0) ?? 0;
  const totalOvertimeHours = data?.rows.reduce((sum, r) => sum + r.overtimeHours, 0) ?? 0;
  const totalSalary = data?.rows.reduce((sum, r) => sum + r.totalSalary, 0) ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Gaji pokok dari jam kerja absen harian x Rp {data ? (data.ratePerHour / 1000).toLocaleString('id-ID') : '25'} rb/jam, lembur dari tab Lembur (jam konversi x rate yang sama).
        </p>
        <MonthSelector month={month} year={year} onChange={(m, y) => { setMonth(m); setYear(y); }} />
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}

      <StatChipRow>
        <StatChip label="Karyawan Dibayar" value={String(data?.rows.length ?? 0)} />
        <StatChip label="Total Jam Kerja" value={`${totalHours} jam`} />
        <StatChip label="Total Jam Lembur (konversi)" value={`${totalOvertimeHours.toFixed(1)} jam`} />
        <StatChip label="Total Gaji Bulan Ini" value={formatCurrency(totalSalary)} />
      </StatChipRow>

      <Card>
        <CardHeader title="Rincian Gaji per Karyawan" icon={<Wallet size={16} />} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="px-5 py-3 font-medium">Posisi</th>
                <th className="px-5 py-3 font-medium">Jam Kerja</th>
                <th className="px-5 py-3 font-medium">Gaji Pokok</th>
                <th className="px-5 py-3 font-medium">Lembur</th>
                <th className="px-5 py-3 font-medium">Total Gaji</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-400">Memuat...</td>
                </tr>
              )}
              {!loading && data?.rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-400">Belum ada data jam kerja bulan ini.</td>
                </tr>
              )}
              {!loading && data?.rows.map((r) => (
                <tr key={r.employeeId} className="border-b border-slate-50 last:border-0">
                  <td className="truncate px-5 py-3 font-medium text-slate-900">{r.employeeName}</td>
                  <td className="truncate px-5 py-3 text-slate-600">{r.position}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{r.totalHours} jam</td>
                  <td className="px-5 py-3 text-slate-600">{formatCurrency(r.regularSalary)}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {r.overtimeHours > 0 ? (
                      <span>
                        {formatCurrency(r.overtimeSalary)}
                        <span className="ml-1 font-mono text-xs text-slate-400">({r.overtimeHours.toFixed(1)}j)</span>
                      </span>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">{formatCurrency(r.totalSalary)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
