import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CalendarCheck } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import type { Attendance, AttendanceStatus } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { TextField, TextareaField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/lib/format';

interface MeResponse {
  employee: { id: string; name: string; position: string };
  today: Attendance | null;
  records: Attendance[];
  summary: { hadir: number; izin: number; sakit: number };
}

const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'HADIR', label: 'Hadir' },
  { value: 'IZIN', label: 'Izin' },
  { value: 'SAKIT', label: 'Sakit' },
];

export default function AbsenSayaPage() {
  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<AttendanceStatus>('HADIR');
  const [picName, setPicName] = useState('');
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('17:00');
  const [pekerjaan, setPekerjaan] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<MeResponse>('/api/attendance/me');
      setData(res);
      if (res.today) {
        setStatus(res.today.status);
        setPicName(res.today.picName ?? '');
        setJamMulai(res.today.jamMulai ?? '08:00');
        setJamSelesai(res.today.jamSelesai ?? '17:00');
        setPekerjaan(res.today.pekerjaan ?? '');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal memuat data absensi');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const body: Record<string, unknown> = { status };
      if (status === 'HADIR') {
        body.picName = picName || null;
        body.jamMulai = jamMulai || null;
        body.jamSelesai = jamSelesai || null;
        body.pekerjaan = pekerjaan || null;
      }
      await api.post('/api/attendance/me', body);
      setSaved(true);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan absensi');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-400">Memuat...</div>;
  }

  if (!data) {
    return <Card className="p-6 text-sm text-rose-600">{error ?? 'Gagal memuat data.'}</Card>;
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Halo, {data.employee.name}</h1>
        <p className="text-sm text-slate-500">{data.employee.position}</p>
      </div>

      <StatChipRow>
        <StatChip label="Hadir Bulan Ini" value={String(data.summary.hadir)} />
        <StatChip label="Izin" value={String(data.summary.izin)} />
        <StatChip label="Sakit" value={String(data.summary.sakit)} />
      </StatChipRow>

      <Card>
        <CardHeader
          title={data.today ? 'Absen Hari Ini (sudah diisi)' : 'Isi Absen Hari Ini'}
          subtitle={new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          icon={<CalendarCheck size={16} />}
        />
        <div className="space-y-4 p-5">
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}
          {saved && !error && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">Absen tersimpan.</p>}

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-600">Status</p>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStatus(opt.value);
                    setSaved(false);
                  }}
                  className={clsx(
                    'rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                    status === opt.value ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {status === 'HADIR' && (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <TextField label="PIC" placeholder="Nama PIC yang nugasin hari ini" value={picName} onChange={(e) => setPicName(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Jam Mulai" type="time" value={jamMulai} onChange={(e) => setJamMulai(e.target.value)} />
                <TextField label="Jam Selesai" type="time" value={jamSelesai} onChange={(e) => setJamSelesai(e.target.value)} />
              </div>
              <TextareaField label="Pekerjaan Hari Ini" placeholder="Ngerjain apa aja hari ini?" value={pekerjaan} onChange={(e) => setPekerjaan(e.target.value)} />
            </div>
          )}

          <Button onClick={handleSubmit} loading={saving} className="w-full justify-center">
            {data.today ? 'Update Absen' : 'Simpan Absen'}
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Riwayat Absen Bulan Ini" />
        <div className="divide-y divide-slate-100">
          {data.records.length === 0 && <p className="px-5 py-4 text-sm text-slate-400">Belum ada riwayat.</p>}
          {data.records.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{formatDate(r.date)}</p>
                {r.status === 'HADIR' && r.pekerjaan && <p className="mt-0.5 max-w-sm truncate text-xs text-slate-500">{r.pekerjaan}</p>}
              </div>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
