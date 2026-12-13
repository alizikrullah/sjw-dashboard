import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Clock3, Plus, Pencil, Trash2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { Employee, Overtime } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { formatCurrency, formatDate } from '@/lib/format';

type FormState = {
  employeeId: string;
  date: string;
  isRestDay: boolean;
  jamMulai: string;
  jamSelesai: string;
  notes: string;
};

function emptyForm(): FormState {
  return { employeeId: '', date: new Date().toISOString().slice(0, 10), isRestDay: false, jamMulai: '', jamSelesai: '', notes: '' };
}

function toForm(o: Overtime): FormState {
  return {
    employeeId: o.employeeId,
    date: o.date.slice(0, 10),
    isRestDay: o.isRestDay,
    jamMulai: o.jamMulai,
    jamSelesai: o.jamSelesai,
    notes: o.notes ?? '',
  };
}

// Basepath SENGAJA tanpa query string -- fetch semua, filter bulan di
// frontend (lihat catatan di ClientContactsModal.tsx soal kenapa).
export function OvertimeTable({ initialMonth, initialYear }: { initialMonth?: number; initialYear?: number }) {
  const { can } = useAuth();
  const canEdit = can('SDM', 'FULL');
  const { items: allOvertimes, loading, create, update, remove } = useCrud<Overtime>('/api/overtime');
  const [employees, setEmployees] = useState<Employee[]>([]);

  const now = new Date();
  const [month, setMonth] = useState(initialMonth ?? now.getMonth() + 1);
  const [year, setYear] = useState(initialYear ?? now.getFullYear());

  useEffect(() => {
    api.get<Employee[]>('/api/employees').then(setEmployees).catch(() => {});
  }, []);

  const overtimes = useMemo(
    () => allOvertimes.filter((o) => {
      const d = new Date(o.date);
      return d.getUTCMonth() + 1 === month && d.getUTCFullYear() === year;
    }),
    [allOvertimes, month, year],
  );

  const totalConverted = overtimes.reduce((sum, o) => sum + Number(o.convertedHours), 0);
  const totalAmount = overtimes.reduce((sum, o) => sum + Number(o.amount), 0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Overtime | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Overtime | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(o: Overtime) {
    setEditing(o);
    setForm(toForm(o));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = { ...form, notes: form.notes || null };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan data lembur');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus data lembur');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Konversi jam lembur ikut aturan PP 35/2021 -- hari kerja jam ke-1 x1.5, jam ke-2 dst x2; hari libur jam ke-1 s.d. 7 x2, jam ke-8 x3, jam ke-9 dst x4.
        </p>
        <MonthSelector month={month} year={year} onChange={(m, y) => { setMonth(m); setYear(y); }} />
      </div>

      {formError && !formOpen && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{formError}</p>}

      <StatChipRow>
        <StatChip label="Total Entri Lembur" value={String(overtimes.length)} />
        <StatChip label="Total Jam Konversi" value={`${totalConverted.toFixed(1)} jam`} />
        <StatChip label="Total Nominal Lembur" value={formatCurrency(totalAmount)} />
      </StatChipRow>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah Lembur
          </Button>
        </div>
      )}

      <Card>
        <CardHeader title="Rincian Lembur" icon={<Clock3 size={16} />} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Tanggal</th>
                <th className="px-5 py-3 font-medium">Karyawan</th>
                <th className="px-5 py-3 font-medium">Jam</th>
                <th className="px-5 py-3 font-medium">Hari</th>
                <th className="px-5 py-3 font-medium">Jam Konversi</th>
                <th className="px-5 py-3 font-medium">Nominal</th>
                {canEdit && <th className="px-5 py-3 font-medium"></th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">Memuat...</td>
                </tr>
              )}
              {!loading && overtimes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">Belum ada data lembur bulan ini.</td>
                </tr>
              )}
              {overtimes.map((o) => (
                <tr key={o.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{formatDate(o.date)}</td>
                  <td className="px-5 py-3 text-slate-900">{o.employee?.name ?? '-'}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{o.jamMulai} - {o.jamSelesai}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${o.isRestDay ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                      {o.isRestDay ? 'Libur' : 'Kerja'}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{Number(o.convertedHours).toFixed(1)} jam</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{formatCurrency(o.amount)}</td>
                  {canEdit && (
                    <td className="whitespace-nowrap px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEdit(o)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setDeleteTarget(o)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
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
        title={editing ? 'Edit Lembur' : 'Tambah Lembur'}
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
          <SelectField label="Karyawan" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
            <option value="">Pilih karyawan...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} - {emp.position}
              </option>
            ))}
          </SelectField>
          <TextField label="Tanggal" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Jam Mulai" type="time" required value={form.jamMulai} onChange={(e) => setForm({ ...form, jamMulai: e.target.value })} />
            <TextField label="Jam Selesai" type="time" required value={form.jamSelesai} onChange={(e) => setForm({ ...form, jamSelesai: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.isRestDay} onChange={(e) => setForm({ ...form, isRestDay: e.target.checked })} className="rounded border-slate-300" />
            Hari Libur / Weekend (tier konversi beda, lebih tinggi)
          </label>
          <TextareaField label="Catatan (opsional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Data Lembur"
        message={`Yakin hapus data lembur "${deleteTarget?.employee?.name}" tanggal ${deleteTarget ? formatDate(deleteTarget.date) : ''}?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
