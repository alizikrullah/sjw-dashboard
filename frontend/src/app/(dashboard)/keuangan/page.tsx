'use client';

import { useEffect, useMemo, useState } from 'react';
import { Wallet, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import type { Invoice } from '@/lib/types';
import { StatCard } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/format';

export default function KeuanganPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Invoice[]>('/api/invoices')
      .then(setInvoices)
      .finally(() => setLoading(false));
  }, []);

  const totals = useMemo(() => {
    const total = invoices.reduce((s, i) => s + Number(i.amount), 0);
    const lunas = invoices.filter((i) => i.status === 'LUNAS').reduce((s, i) => s + Number(i.amount), 0);
    const outstanding = invoices
      .filter((i) => i.status === 'TERKIRIM' || i.status === 'DRAFT')
      .reduce((s, i) => s + Number(i.amount), 0);
    const overdue = invoices.filter((i) => i.status === 'JATUH_TEMPO').reduce((s, i) => s + Number(i.amount), 0);
    return { total, lunas, outstanding, overdue };
  }, [invoices]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Invoice Terbit" value={formatCurrency(totals.total)} icon={<Wallet size={18} />} />
        <StatCard label="Sudah Lunas" value={formatCurrency(totals.lunas)} icon={<CheckCircle2 size={18} />} />
        <StatCard
          label="Outstanding"
          value={formatCurrency(totals.outstanding)}
          tone="warning"
          icon={<Clock size={18} />}
        />
        <StatCard
          label="Jatuh Tempo"
          value={formatCurrency(totals.overdue)}
          tone="danger"
          icon={<AlertCircle size={18} />}
        />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">No. Invoice</th>
                <th className="px-5 py-3 font-medium">Client</th>
                <th className="px-5 py-3 font-medium">Pekerjaan Terkait</th>
                <th className="px-5 py-3 font-medium">Terbit</th>
                <th className="px-5 py-3 font-medium">Jatuh Tempo</th>
                <th className="px-5 py-3 font-medium">Nominal</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{inv.number}</td>
                  <td className="px-5 py-3 text-slate-600">{inv.client?.name}</td>
                  <td className="px-5 py-3 text-slate-500">{inv.workOrder?.code ?? '-'}</td>
                  <td className="px-5 py-3 text-slate-500">{formatDate(inv.issueDate)}</td>
                  <td className="px-5 py-3 text-slate-500">{formatDate(inv.dueDate)}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{formatCurrency(inv.amount)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={inv.status} />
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
