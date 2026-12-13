import { useEffect, useState } from 'react';
import { UserCircle2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { Card, CardHeader } from '@/components/ui/Card';
import { formatDate } from '@/lib/format';
import { MonthSelector } from './MonthSelector';

interface PicEntry {
  date: string;
  employeeName: string;
  jamMulai: string | null;
  jamSelesai: string | null;
  pekerjaan: string | null;
}
interface ByPicResponse {
  month: number;
  year: number;
  groups: { picName: string; entries: PicEntry[] }[];
}

export function WorkByPic() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<ByPicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<ByPicResponse>(`/api/attendance/by-pic?month=${month}&year=${year}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Gagal memuat data'))
      .finally(() => setLoading(false));
  }, [month, year]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">Dikumpulin otomatis dari absen harian karyawan yang hadir.</p>
        <MonthSelector month={month} year={year} onChange={(m, y) => { setMonth(m); setYear(y); }} />
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}
      {loading && <p className="px-1 py-6 text-center text-sm text-slate-400">Memuat...</p>}
      {!loading && data?.groups.length === 0 && (
        <Card className="px-5 py-6 text-center text-sm text-slate-400">Belum ada data pekerjaan bulan ini.</Card>
      )}

      {!loading && data?.groups.map((group) => (
        <Card key={group.picName}>
          <CardHeader title={group.picName} subtitle={`${group.entries.length} entri`} icon={<UserCircle2 size={16} />} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-2.5 font-medium">Tanggal</th>
                  <th className="px-5 py-2.5 font-medium">Karyawan</th>
                  <th className="px-5 py-2.5 font-medium">Jam</th>
                  <th className="px-5 py-2.5 font-medium">Pekerjaan</th>
                </tr>
              </thead>
              <tbody>
                {group.entries.map((e, i) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0">
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-500">{formatDate(e.date)}</td>
                    <td className="px-5 py-2.5 font-medium text-slate-700">{e.employeeName}</td>
                    <td className="px-5 py-2.5 text-xs text-slate-500">{e.jamMulai ?? '-'}-{e.jamSelesai ?? '-'}</td>
                    <td className="whitespace-normal px-5 py-2.5 text-xs text-slate-600">{e.pekerjaan ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </div>
  );
}
