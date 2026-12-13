import { useEffect, useState } from 'react';
import { UserCircle2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { Card, CardHeader } from '@/components/ui/Card';
import { todayLocal } from '@/lib/format';
import { DaySelector } from './DaySelector';

interface PicEntry {
  employeeName: string;
  jamMulai: string | null;
  jamSelesai: string | null;
  pekerjaan: string | null;
}
interface ByPicResponse {
  date: string;
  groups: { picName: string; entries: PicEntry[] }[];
}

export function WorkByPic() {
  const [date, setDate] = useState(todayLocal());
  const [data, setData] = useState<ByPicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<ByPicResponse>(`/api/attendance/by-pic?date=${date}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Gagal memuat data'))
      .finally(() => setLoading(false));
  }, [date]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Dikumpulin otomatis dari absen karyawan yang hadir hari itu.</p>
        <DaySelector date={date} onChange={setDate} />
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}
      {loading && <p className="px-1 py-6 text-center text-sm text-slate-400">Memuat...</p>}
      {!loading && data?.groups.length === 0 && (
        <Card className="px-5 py-6 text-center text-sm text-slate-400">Belum ada data pekerjaan di tanggal ini.</Card>
      )}

      {!loading && data?.groups.map((group) => (
        <Card key={group.picName}>
          <CardHeader title={group.picName} subtitle={`${group.entries.length} entri`} icon={<UserCircle2 size={16} />} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] table-fixed whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="w-[26%] px-5 py-2.5 font-medium">Karyawan</th>
                  <th className="w-[18%] px-5 py-2.5 font-medium">Jam</th>
                  <th className="w-[56%] px-5 py-2.5 font-medium">Pekerjaan</th>
                </tr>
              </thead>
              <tbody>
                {group.entries.map((e, i) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0">
                    <td className="truncate px-5 py-2.5 font-medium text-slate-700">{e.employeeName}</td>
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
