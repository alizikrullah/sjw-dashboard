import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import type { WorkOrder, WorkOrderStatus, WorkOrderType } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency, formatDate } from '@/lib/format';

const STATUS_OPTIONS: WorkOrderStatus[] = ['BELUM_MULAI', 'BERJALAN', 'SELESAI', 'TERTUNDA'];
const TYPE_OPTIONS: WorkOrderType[] = ['PROYEK', 'MAINTENANCE'];

export default function PekerjaanPage() {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get<WorkOrder[]>('/api/work-orders')
      .then(setWorkOrders)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      if (statusFilter && wo.status !== statusFilter) return false;
      if (typeFilter && wo.type !== typeFilter) return false;
      if (search && !`${wo.code} ${wo.title} ${wo.client?.name ?? ''}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [workOrders, statusFilter, typeFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          placeholder="Cari kode / judul / client..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
        >
          <option value="">Semua Tipe</option>
          {TYPE_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t === 'PROYEK' ? 'Proyek' : 'Kontrak Maintenance'}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
        >
          <option value="">Semua Status</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-400">{filtered.length} pekerjaan</span>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Kode</th>
                <th className="px-5 py-3 font-medium">Pekerjaan</th>
                <th className="px-5 py-3 font-medium">Client</th>
                <th className="px-5 py-3 font-medium">Tipe</th>
                <th className="px-5 py-3 font-medium">Lokasi</th>
                <th className="px-5 py-3 font-medium">Mulai</th>
                <th className="px-5 py-3 font-medium">Progress</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Nilai Kontrak</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-6 text-center text-slate-400">
                    Tidak ada pekerjaan yang cocok.
                  </td>
                </tr>
              )}
              {filtered.map((wo) => (
                <tr key={wo.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-medium text-slate-900">{wo.code}</td>
                  <td className="px-5 py-3 text-slate-600">
                    <div>{wo.title}</div>
                    {wo.siteDetail && <div className="text-xs text-slate-400">{wo.siteDetail}</div>}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{wo.client?.name}</td>
                  <td className="px-5 py-3">
                    <Badge variant={wo.type === 'PROYEK' ? 'info' : 'neutral'}>
                      {wo.type === 'PROYEK' ? 'Proyek' : 'Maintenance'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{wo.location === 'WORKSHOP' ? 'Workshop' : 'On-Site'}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{formatDate(wo.startDate)}</td>
                  <td className="px-5 py-3">
                    <ProgressBar value={wo.progressPct} />
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={wo.status} />
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-600">{formatCurrency(wo.contractValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
