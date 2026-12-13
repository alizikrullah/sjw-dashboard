import { useMemo, useState, type FormEvent } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react';
import { ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { InventoryItem, InventoryMovement, InventoryMovementType } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { formatCurrency, formatDate, formatNumber, todayLocal } from '@/lib/format';

type FormState = {
  inventoryItemId: string;
  type: InventoryMovementType;
  quantity: string;
  date: string;
  personName: string;
  pricePerUnit: string;
  notes: string;
};

function emptyForm(itemId?: string): FormState {
  return {
    inventoryItemId: itemId ?? '',
    type: 'MASUK',
    quantity: '',
    date: todayLocal(),
    personName: '',
    pricePerUnit: '',
    notes: '',
  };
}

export function InventoryMovements({ items, initialItemId }: { items: InventoryItem[]; initialItemId?: string }) {
  const { can } = useAuth();
  const canEdit = can('INVENTARIS', 'FULL');
  const { items: movements, loading, create } = useCrud<InventoryMovement>('/api/inventory-movements');
  const [itemFilter, setItemFilter] = useState(initialItemId ?? '');
  const [typeFilter, setTypeFilter] = useState<InventoryMovementType | ''>('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm(initialItemId));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      movements.filter((m) => (itemFilter ? m.inventoryItemId === itemFilter : true) && (typeFilter ? m.type === typeFilter : true)),
    [movements, itemFilter, typeFilter],
  );

  const totalPembelianBulanIni = useMemo(() => {
    const now = new Date();
    return movements
      .filter((m) => m.type === 'MASUK' && m.totalCost != null && new Date(m.date).getMonth() === now.getMonth() && new Date(m.date).getFullYear() === now.getFullYear())
      .reduce((sum, m) => sum + Number(m.totalCost), 0);
  }, [movements]);

  const totalPengambilanBulanIni = useMemo(() => {
    const now = new Date();
    return movements.filter(
      (m) => m.type === 'KELUAR' && new Date(m.date).getMonth() === now.getMonth() && new Date(m.date).getFullYear() === now.getFullYear(),
    ).length;
  }, [movements]);

  function openCreate() {
    setForm(emptyForm(itemFilter || undefined));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (!form.inventoryItemId) throw new Error('Pilih item dulu');
      await create({
        inventoryItemId: form.inventoryItemId,
        type: form.type,
        quantity: Number(form.quantity),
        date: form.date,
        personName: form.personName,
        pricePerUnit: form.type === 'MASUK' && form.pricePerUnit ? Number(form.pricePerUnit) : null,
        notes: form.notes || null,
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : err instanceof Error ? err.message : 'Gagal menyimpan riwayat');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Ringkasan Riwayat Stok" />
        <StatChipRow>
          <StatChip label="Pembelian Bulan Ini" value={formatCurrency(totalPembelianBulanIni)} />
          <StatChip label="Pengambilan Bulan Ini" value={`${totalPengambilanBulanIni}x`} />
        </StatChipRow>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={itemFilter}
          onChange={(e) => setItemFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600"
        >
          <option value="">Semua Item</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
        {(['', 'MASUK', 'KELUAR'] as const).map((t) => (
          <button
            key={t || 'semua'}
            onClick={() => setTypeFilter(t)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              typeFilter === t ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
            }`}
          >
            {t === '' ? 'Semua Tipe' : t === 'MASUK' ? 'Pembelian (Masuk)' : 'Pengambilan (Keluar)'}
          </button>
        ))}
        {canEdit && (
          <Button onClick={openCreate} className="ml-auto">
            <Plus size={16} /> Tambah Riwayat
          </Button>
        )}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Tanggal</th>
                <th className="px-5 py-3 font-medium">Item</th>
                <th className="px-5 py-3 font-medium">Tipe</th>
                <th className="px-5 py-3 font-medium">Qty</th>
                <th className="px-5 py-3 font-medium">Stok (Awal → Akhir)</th>
                <th className="px-5 py-3 font-medium">PJ / Supplier</th>
                <th className="px-5 py-3 font-medium">Nilai</th>
                <th className="px-5 py-3 font-medium">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-slate-400">
                    Belum ada riwayat.
                  </td>
                </tr>
              )}
              {filtered.map((m) => (
                <tr key={m.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 text-slate-600">{formatDate(m.date)}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{m.inventoryItem?.name ?? '-'}</td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-1">
                      {m.type === 'MASUK' ? <ArrowDownCircle size={14} className="text-emerald-500" /> : <ArrowUpCircle size={14} className="text-blue-500" />}
                      <StatusBadge status={m.type} />
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-600">
                    {m.type === 'MASUK' ? '+' : '-'}
                    {formatNumber(m.quantity)} {m.inventoryItem?.unit}
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-500">
                    {formatNumber(m.quantityBefore)} → {formatNumber(m.quantityAfter)}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{m.personName}</td>
                  <td className="px-5 py-3 text-slate-600">{m.totalCost != null ? formatCurrency(m.totalCost) : '-'}</td>
                  <td className="max-w-[200px] truncate px-5 py-3 text-slate-500" title={m.notes ?? ''}>
                    {m.notes ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Tambah Riwayat Stok"
        width="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button onClick={handleSubmit} loading={saving}>
              Simpan
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{formError}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'MASUK' })}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                form.type === 'MASUK' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500'
              }`}
            >
              Pembelian (Masuk)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'KELUAR' })}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                form.type === 'KELUAR' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'
              }`}
            >
              Pengambilan (Keluar)
            </button>
          </div>
          <SelectField label="Item" required value={form.inventoryItemId} onChange={(e) => setForm({ ...form, inventoryItemId: e.target.value })}>
            <option value="">Pilih item...</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} (stok: {formatNumber(i.quantity)} {i.unit})
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Jumlah" type="number" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            <TextField label="Tanggal" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <TextField
            label={form.type === 'MASUK' ? 'Beli dari (Supplier)' : 'Diambil oleh (PJ)'}
            required
            value={form.personName}
            onChange={(e) => setForm({ ...form, personName: e.target.value })}
          />
          {form.type === 'MASUK' && (
            <TextField
              label="Harga per Unit (opsional)"
              type="number"
              placeholder="Kosongin kalau cuma koreksi stok, ga sinkron ke Keuangan"
              value={form.pricePerUnit}
              onChange={(e) => setForm({ ...form, pricePerUnit: e.target.value })}
            />
          )}
          <TextareaField label="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </form>
      </Modal>
    </div>
  );
}
