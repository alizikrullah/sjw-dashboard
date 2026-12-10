'use client';

import { useEffect, useMemo, useState } from 'react';
import { Boxes, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import type { InventoryCategory, InventoryItem } from '@/lib/types';
import { StatCard } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { formatNumber } from '@/lib/format';

const CATEGORY_LABEL: Record<InventoryCategory, string> = {
  BAHAN_BAKU: 'Bahan Baku',
  SPAREPART_WIP: 'Sparepart (WIP)',
  MESIN_ALAT: 'Mesin & Alat',
  APD: 'APD / Safety',
};

export default function InventarisPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  useEffect(() => {
    api
      .get<InventoryItem[]>('/api/inventory')
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () => (categoryFilter ? items.filter((i) => i.category === categoryFilter) : items),
    [items, categoryFilter],
  );

  const lowStock = items.filter((i) => i.status === 'MENIPIS').length;
  const inUse = items.filter((i) => i.status === 'DIPAKAI').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Jenis Item" value={String(items.length)} icon={<Boxes size={18} />} />
        <StatCard
          label="Stok Menipis"
          value={String(lowStock)}
          tone={lowStock > 0 ? 'warning' : 'default'}
          icon={<AlertTriangle size={18} />}
        />
        <StatCard label="Sedang Dipakai" value={String(inUse)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setCategoryFilter('')}
          className={`rounded-full px-3 py-1.5 text-xs font-medium ${
            categoryFilter === '' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
          }`}
        >
          Semua
        </button>
        {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setCategoryFilter(key)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              categoryFilter === key ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama Item</th>
                <th className="px-5 py-3 font-medium">Kategori</th>
                <th className="px-5 py-3 font-medium">Stok</th>
                <th className="px-5 py-3 font-medium">Lokasi</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{item.name}</td>
                  <td className="px-5 py-3 text-slate-600">{CATEGORY_LABEL[item.category]}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {formatNumber(item.quantity)} {item.unit}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{item.location ?? '-'}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={item.status} />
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
