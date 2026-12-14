import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { ArrowUpRight, ArrowDownRight, ClipboardList, Wallet, Receipt, Users } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { DashboardSummary, WorkOrder } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { RadialGauge } from '@/components/ui/RadialGauge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency, formatDate } from '@/lib/format';

const STATUS_COLOR: Record<string, string> = {
  BERJALAN: '#2563eb',
  PENAGIHAN: '#d97706',
  SELESAI: '#059669',
  TERTUNDA: '#e11d48',
  BELUM_MULAI: '#94a3b8',
};

const STATUS_LABEL: Record<string, string> = {
  BERJALAN: 'Berjalan',
  PENAGIHAN: 'Penagihan',
  SELESAI: 'Selesai',
  TERTUNDA: 'Tertunda',
  BELUM_MULAI: 'Belum Mulai',
};

const TYPE_COLOR: Record<string, string> = {
  PROYEK: '#2563eb',
  MAINTENANCE: '#0d9488',
};

const TYPE_LABEL: Record<string, string> = {
  PROYEK: 'Proyek',
  MAINTENANCE: 'Man Power',
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export default function DashboardPage() {
  const { user, can } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentWorkOrders, setRecentWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const seePekerjaan = can('PEKERJAAN');
  const seeKeuangan = can('KEUANGAN');
  const seeSdm = can('SDM');
  const seeDokumen = can('DOKUMEN');

  useEffect(() => {
    const calls: Promise<unknown>[] = [api.get<DashboardSummary>('/api/dashboard/summary').then(setSummary)];
    if (seePekerjaan) {
      calls.push(api.get<WorkOrder[]>('/api/work-orders').then((wo) => setRecentWorkOrders(wo.slice(0, 5))));
    }
    Promise.all(calls).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !summary) {
    return <div className="text-sm text-slate-400">Memuat data dashboard...</div>;
  }

  const statusData = Object.entries(summary.statusBreakdown ?? {}).map(([name, value]) => ({ name, value }));
  const typeEntries = Object.entries(summary.typeBreakdown ?? {});
  const totalWorkOrders = typeEntries.reduce((s, [, v]) => s + v, 0);
  const revenueData = (summary.revenueTrend ?? []).map((r) => ({ ...r, totalM: Math.round(r.total / 1_000_000) }));
  // Perubahan bulan ini vs bulan lalu, dihitung dari data revenue beneran -- bukan angka karangan.
  // Kalau datanya kurang dari 2 bulan atau bulan lalu nol, ga ditampilin sama sekali (R-17: no data = no claim).
  const revenueMoM = (() => {
    if (revenueData.length < 2) return null;
    const last = revenueData[revenueData.length - 1].total;
    const prev = revenueData[revenueData.length - 2].total;
    if (prev <= 0) return null;
    return Math.round(((last - prev) / prev) * 100);
  })();
  const firstName = user?.name?.split(' ')[0] ?? 'Admin';
  const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(),
  );
  const documentsNeedAttention = summary.documentsNeedAttention ?? [];

  return (
    <div className="space-y-6">
      {/* Header sapaan, bukan judul generik "Dashboard Overview" doang */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">{today} · Ringkasan operasional SJW hari ini</p>
      </div>

      {/* Strip metrik -- cuma nampilin chip buat modul yang role ini bisa akses */}
      <Card>
        <StatChipRow>
          {seePekerjaan && <StatChip label="Pekerjaan Aktif" value={String(summary.activeWorkOrders ?? 0)} icon={ClipboardList} />}
          {seeKeuangan && (
            <StatChip label="Nilai Kontrak Berjalan" value={formatCurrency(summary.activeContractValue ?? 0)} icon={Wallet} />
          )}
          {seeKeuangan && (
            <StatChip
              label="Invoice Outstanding"
              value={formatCurrency(summary.outstandingInvoiceTotal ?? 0)}
              tone={(summary.outstandingInvoiceTotal ?? 0) > 0 ? 'warning' : 'default'}
              icon={Receipt}
            />
          )}
          {seeSdm && <StatChip label="Tenaga Kerja Aktif" value={String(summary.activeEmployees ?? 0)} icon={Users} />}
        </StatChipRow>
      </Card>

      {/* Baris asimetris: chart revenue (dominan) + gauge kepatuhan dokumen */}
      {(seeKeuangan || seeDokumen) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {seeKeuangan && (
            <Card className={seeDokumen ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Tren Revenue</h3>
                  <p className="mt-0.5 text-xs text-slate-500">Dari invoice lunas, 6 bulan terakhir (juta rupiah)</p>
                </div>
                {revenueMoM !== null && (
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
                      revenueMoM >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600',
                    )}
                  >
                    {revenueMoM >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {Math.abs(revenueMoM)}% vs bulan lalu
                  </span>
                )}
              </div>
              <div className="h-64 p-4 pl-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fontFamily: 'IBM Plex Mono', fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      tickMargin={12}
                      padding={{ left: 12, right: 12 }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fontFamily: 'IBM Plex Mono', fill: '#94a3b8' }}
                      tickFormatter={(v) => `${v}jt`}
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      width={52}
                    />
                    <Tooltip formatter={(v) => [`Rp ${v}jt`, 'Revenue']} />
                    <Area type="monotone" dataKey="totalM" stroke="#2563eb" strokeWidth={2} fill="url(#revenueFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {seeDokumen && (
            <Card className={seeKeuangan ? 'flex flex-col items-center justify-center py-8' : 'lg:col-span-3 flex flex-col items-center justify-center py-8'}>
              <RadialGauge value={summary.documentComplianceScore ?? 0} label="Skor Kepatuhan Dokumen" />
              <p className="mt-5 max-w-[14rem] text-center text-xs text-slate-500">
                % sertifikasi &amp; dokumen (ISO, SBU) berstatus valid dari total yang terdaftar
              </p>
            </Card>
          )}
        </div>
      )}

      {/* Baris kedua: breakdown tipe pekerjaan + donut status */}
      {seePekerjaan && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Ringkasan Pekerjaan per Tipe" />
            <div className="divide-y divide-slate-100 px-5">
              {typeEntries.map(([type, count]) => {
                const pct = totalWorkOrders > 0 ? Math.round((count / totalWorkOrders) * 100) : 0;
                return (
                  <div key={type} className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TYPE_COLOR[type] }} />
                        <p className="text-sm font-medium text-slate-900">{TYPE_LABEL[type] ?? type}</p>
                      </div>
                      <span className="font-mono text-lg font-semibold text-slate-900">{count}</span>
                    </div>
                    {/* Bar proporsi beneran merepresentasikan data (share dari total), bukan cuma dekorasi */}
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: TYPE_COLOR[type] }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {pct}% dari {totalWorkOrders} pekerjaan
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader title="Status Pekerjaan" />
            <div className="h-56 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={2}>
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLOR[entry.name] ?? '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [v, STATUS_LABEL[n as string] ?? n]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-5 pb-4">
              {statusData.map((s) => (
                <div key={s.name} className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR[s.name] }} />
                  {STATUS_LABEL[s.name] ?? s.name}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {seeDokumen && documentsNeedAttention.length > 0 && (
        <Card>
          <CardHeader title="Perlu Perhatian" subtitle="Dokumen & sertifikasi mendekati expired" />
          <div className="divide-y divide-slate-100 px-5">
            {documentsNeedAttention.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-slate-700">{d.title}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-400">exp. {formatDate(d.expiryDate)}</span>
                  <StatusBadge status={d.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {seePekerjaan && (
        <Card>
          <CardHeader title="Pekerjaan Terbaru" subtitle="5 work order paling baru" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">Kode</th>
                  <th className="px-5 py-3 font-medium">Pekerjaan</th>
                  <th className="px-5 py-3 font-medium">Client</th>
                  <th className="px-5 py-3 font-medium">Progress</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentWorkOrders.map((wo) => (
                  <tr key={wo.id} className="border-b border-slate-50 last:border-0">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-medium text-slate-900">{wo.code}</td>
                    <td className="px-5 py-3 text-slate-600">{wo.title}</td>
                    <td className="px-5 py-3 text-slate-600">{wo.client?.name}</td>
                    <td className="px-5 py-3">
                      <ProgressBar value={wo.progressPct} />
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={wo.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
