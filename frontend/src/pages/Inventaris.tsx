import { useMemo, useState, type FormEvent } from 'react';
import { Boxes, Plus, Pencil, Trash2 } from 'lucide-react';
import { ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { InventoryCategory, InventoryItem, InventoryStatus } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField } from '@/components/ui/FormField';
import { formatNumber } from '@/lib/format';

const CATEGORY_LABEL: Record<InventoryCategory, string> = {
  BAHAN_BAKU: 'Bahan Baku',
  SPAREPART_WIP: 'Sparepart (WIP)',
  MESIN_ALAT: 'Mesin & Alat',
  APD: 'APD / Safety',
};

const STATUS_OPTIONS: InventoryStatus[] = ['TERSEDIA', 'MENIPIS', 'DIPAKAI', 'MAINTENANCE'];

type FormState = {
  name: string;
  category: InventoryCategory;
  quantity: string;
  unit: string;
  location: string;
  status: InventoryStatus;
  minThreshold: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  category: 'BAHAN_BAKU',
  quantity: '0',
  unit: '',
  location: '',
  status: 'TERSEDIA',
  minThreshold: '',
};

function toForm(i: InventoryItem): FormState {
  return {
    name: i.name,
    category: i.category,
    quantity: String(i.quantity),
    unit: i.unit,
    location: i.location ?? '',
    status: i.status,
    minThreshold: i.minThreshold != null ? String(i.minThreshold) : '',
  };
}

export default function InventarisPage() {
  const { can } = useAuth();
  const canEdit = can('INVENTARIS', 'FULL');
  const { items, loading, create, update, remove } = useCrud<InventoryItem>('/api/inventory');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(
    () => (categoryFilter ? items.filter((i) => i.category === categoryFilter) : items),
    [items, categoryFilter],
  );

  const lowStock = items.filter((i) => i.status === 'MENIPIS').length;
  const inUse = items.filter((i) => i.status === 'DIPAKAI').length;

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(item: InventoryItem) {
    setEditing(item);
    setForm(toForm(item));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...form,
        location: form.location || null,
        quantity: Number(form.quantity),
        minThreshold: form.minThreshold ? Number(form.minThreshold) : null,
      };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan item');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus item');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Ringkasan Inventaris" icon={<Boxes size={16} />} />
        <StatChipRow>
          <StatChip label="Total Jenis Item" value={String(items.length)} />
          <StatChip label="Stok Menipis" value={String(lowStock)} tone={lowStock > 0 ? 'warning' : 'default'} />
          <StatChip label="Sedang Dipakai" value={String(inUse)} />
        </StatChipRow>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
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
        {canEdit && (
          <Button onClick={openCreate} className="ml-auto">
            <Plus size={16} /> Tambah Item
          </Button>
        )}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama Item</th>
                <th className="px-5 py-3 font-medium">Kategori</th>
                <th className="px-5 py-3 font-medium">Stok</th>
                <th className="px-5 py-3 font-medium">Lokasi</th>
                <th className="px-5 py-3 font-medium">Status</th>
                {canEdit && <th className="px-5 py-3 font-medium"></th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{item.name}</td>
                  <td className="px-5 py-3 text-slate-600">{CATEGORY_LABEL[item.category]}</td>
                  <td className="px-5 py-3 font-mono text-slate-600">
                    {formatNumber(item.quantity)} {item.unit}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{item.location ?? '-'}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                  {canEdit && (
                    <td className="whitespace-nowrap px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEdit(item)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setDeleteTarget(item)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Item Inventaris' : 'Tambah Item Inventaris'}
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
          <TextField label="Nama Item" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField label="Kategori" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as InventoryCategory })}>
              {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectField>
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as InventoryStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TextField label="Jumlah Stok" type="number" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            <TextField label="Satuan" required placeholder="pcs, kg, unit..." value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <TextField label="Ambang Minimum" type="number" value={form.minThreshold} onChange={(e) => setForm({ ...form, minThreshold: e.target.value })} />
          </div>
          <TextField label="Lokasi" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Item Inventaris"
        message={`Yakin hapus "${deleteTarget?.name}" dari inventaris?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
