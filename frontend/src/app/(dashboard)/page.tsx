'use client';

import { useEffect, useState } from 'react';
import {
  ClipboardList,
  Wallet,
  Users,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '@/lib/api';
import type { DashboardSummary, WorkOrder } from '@/lib/types';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency, formatDate } from '@/lib/format';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#64748b'];

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentWorkOrders, setRecentWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<DashboardSummary>('/api/dashboard/summary'),
      api.get<WorkOrder[]>('/api/work-orders'),
    ])
      .then(([s, wo]) => {
        setSummary(s);
        setRecentWorkOrders(wo.slice(0, 5));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !summary) {
    return <div className="text-sm text-slate-400">Memuat data dashboard...</div>;
  }

  const statusData = Object.entries(summary.statusBreakdown).map(([name, value]) => ({ name, value }));
  const revenueData = summary.revenueTrend.map((r) => ({ ...r, totalM: r.total / 1_000_000 }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pekerjaan Aktif"
          value={String(summary.activeWorkOrders)}
          hint="Status berjalan"
          icon={<ClipboardList size={18} />}
        />
        <StatCard
          label="Nilai Kontrak Berjalan"
          value={formatCurrency(summary.activeContractValue)}
          icon={<Wallet size={18} />}
        />
        <StatCard
          label="Invoice Outstanding"
          value={formatCurrency(summary.outstandingInvoiceTotal)}
          tone={summary.outstandingInvoiceTotal > 0 ? 'warning' : 'default'}
          icon={<AlertTriangle size={18} />}
        />
        <StatCard
          label="Tenaga Kerja Aktif"
          value={String(summary.activeEmployees)}
          icon={<Users size={18} />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Tren Revenue (6 bulan terakhir)" subtitle="Dari invoice lunas, dalam juta rupiah" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}jt`} />
                <Tooltip formatter={(v) => [`Rp ${v}jt`, 'Revenue']} />
                <Bar dataKey="totalM" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Status Pekerjaan" subtitle="Semua work order" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                  {statusData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {summary.documentsNeedAttention.length > 0 && (
        <Card>
          <CardHeader title="Perlu Perhatian" subtitle="Dokumen & sertifikasi mendekati expired" />
          <div className="divide-y divide-slate-100 px-5">
            {summary.documentsNeedAttention.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-slate-700">{d.title}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">exp. {formatDate(d.expiryDate)}</span>
                  <StatusBadge status={d.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Pekerjaan Terbaru" subtitle="5 work order paling baru" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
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
                  <td className="px-5 py-3 font-medium text-slate-900">{wo.code}</td>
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
    </div>
  );
}
