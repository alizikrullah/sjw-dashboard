import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Plus, Pencil, Trash2 } from 'lucide-react';
import { ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { Employee } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { RadialGauge } from '@/components/ui/RadialGauge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/FormField';
import { formatDate } from '@/lib/format';
import { AttendanceGrid } from '@/components/sdm/AttendanceGrid';
import { WorkByPic } from '@/components/sdm/WorkByPic';
import { PayrollTable } from '@/components/sdm/PayrollTable';
import { OvertimeTable } from '@/components/sdm/OvertimeTable';

const TABS = [
  { key: 'ringkasan', label: 'Ringkasan' },
  { key: 'absensi', label: 'Absensi' },
  { key: 'pekerjaan-pic', label: 'Pekerjaan per PIC' },
  { key: 'lembur', label: 'Lembur' },
  { key: 'gaji', label: 'Gaji Karyawan' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

type FormState = {
  name: string;
  position: string;
  department: string;
  skills: string;
  k3Certified: boolean;
  k3ExpiryDate: string;
  phone: string;
  active: boolean;
};

const EMPTY_FORM: FormState = {
  name: '',
  position: '',
  department: '',
  skills: '',
  k3Certified: false,
  k3ExpiryDate: '',
  phone: '',
  active: true,
};

function toForm(e: Employee): FormState {
  return {
    name: e.name,
    position: e.position,
    department: e.department ?? '',
    skills: e.skills ?? '',
    k3Certified: e.k3Certified,
    k3ExpiryDate: e.k3ExpiryDate?.slice(0, 10) ?? '',
    phone: e.phone ?? '',
    active: e.active,
  };
}

export default function SdmPage() {
  const { can } = useAuth();
  const canEdit = can('SDM', 'FULL');
  const { items: employees, loading, create, update, remove } = useCrud<Employee>('/api/employees');
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'ringkasan';
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const monthParam = Number(searchParams.get('month'));
  const yearParam = Number(searchParams.get('year'));

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);

  const active = employees.filter((e) => e.active).length;
  const k3Certified = employees.filter((e) => e.k3Certified).length;
  const expiringSoon = employees.filter(
    (e) => e.k3ExpiryDate && new Date(e.k3ExpiryDate).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000,
  ).length;
  // Skor kepatuhan K3 beneran dihitung dari data karyawan, bukan angka karangan.
  const k3Score = employees.length === 0 ? 100 : Math.round((k3Certified / employees.length) * 100);

  // Breakdown departemen dari data karyawan asli (ngisi ruang kosong di card
  // Ringkasan SDM dengan insight beneran, bukan dekorasi).
  const departmentCounts = Object.entries(
    employees.reduce<Record<string, number>>((acc, e) => {
      const key = e.department || 'Tanpa Departemen';
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxDeptCount = Math.max(1, ...departmentCounts.map(([, c]) => c));

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(emp: Employee) {
    setEditing(emp);
    setForm(toForm(emp));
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
        department: form.department || null,
        skills: form.skills || null,
        k3ExpiryDate: form.k3ExpiryDate || null,
        phone: form.phone || null,
      };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan karyawan');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus karyawan');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-1 border-b border-slate-200">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'absensi' && <AttendanceGrid />}
      {activeTab === 'pekerjaan-pic' && <WorkByPic />}
      {activeTab === 'lembur' && (
        <OvertimeTable
          initialMonth={monthParam >= 1 && monthParam <= 12 ? monthParam : undefined}
          initialYear={yearParam > 2000 ? yearParam : undefined}
        />
      )}
      {activeTab === 'gaji' && (
        <PayrollTable
          initialMonth={monthParam >= 1 && monthParam <= 12 ? monthParam : undefined}
          initialYear={yearParam > 2000 ? yearParam : undefined}
        />
      )}

      {activeTab === 'ringkasan' && (
        <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ringkasan SDM" icon={<Users size={16} />} />
          <StatChipRow>
            <StatChip label="Total Tenaga Kerja Aktif" value={String(active)} />
            <StatChip label="Bersertifikat K3" value={String(k3Certified)} />
            <StatChip label="Sertifikasi Segera Expire" value={String(expiringSoon)} tone={expiringSoon > 0 ? 'warning' : 'default'} />
          </StatChipRow>
          <div className="border-t border-slate-100 px-5 py-4">
            <p className="mb-3 text-xs font-medium text-slate-500">Sebaran per Departemen</p>
            <div className="space-y-2.5">
              {departmentCounts.map(([dept, count]) => (
                <div key={dept} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-xs text-slate-600">{dept}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${(count / maxDeptCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-4 shrink-0 text-right font-mono text-xs font-semibold text-slate-900">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <Card className="flex flex-col items-center justify-center py-6">
          <RadialGauge value={k3Score} label="Kepatuhan Sertifikasi K3" colors={['#059669', '#0d9488', '#2563eb']} size={128} />
          <p className="mt-4 max-w-[13rem] text-center text-xs text-slate-500">
            % tenaga kerja bersertifikat K3 dari total yang terdaftar
          </p>
        </Card>
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah Karyawan
          </Button>
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="px-5 py-3 font-medium">Posisi</th>
                <th className="px-5 py-3 font-medium">Departemen</th>
                <th className="px-5 py-3 font-medium">Skill</th>
                <th className="px-5 py-3 font-medium">K3</th>
                <th className="px-5 py-3 font-medium">Expiry K3</th>
                <th className="px-5 py-3 font-medium">Ditugaskan</th>
                {canEdit && <th className="px-5 py-3 font-medium"></th>}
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
              {employees.map((emp) => (
                <tr key={emp.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">{emp.name}</td>
                  <td className="px-5 py-3 text-slate-600">{emp.position}</td>
                  <td className="px-5 py-3 text-slate-500">{emp.department ?? '-'}</td>
                  <td className="px-5 py-3 text-xs text-slate-400">{emp.skills ?? '-'}</td>
                  <td className="px-5 py-3">
                    {emp.k3Certified ? <Badge variant="success">Tersertifikasi</Badge> : <span className="text-xs text-slate-400">-</span>}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{formatDate(emp.k3ExpiryDate)}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">
                    {emp.assignments?.map((a) => a.workOrder.code).join(', ') || '-'}
                  </td>
                  {canEdit && (
                    <td className="whitespace-nowrap px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEdit(emp)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setDeleteTarget(emp)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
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
        title={editing ? 'Edit Karyawan' : 'Tambah Karyawan'}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Nama" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField label="Posisi" required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Departemen" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            <TextField label="Telepon" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <TextField label="Skill (pisahkan koma)" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
            <TextField label="Tanggal Expiry K3" type="date" value={form.k3ExpiryDate} onChange={(e) => setForm({ ...form, k3ExpiryDate: e.target.value })} />
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.k3Certified} onChange={(e) => setForm({ ...form, k3Certified: e.target.checked })} className="rounded border-slate-300" />
              Bersertifikat K3
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded border-slate-300" />
            Aktif bekerja
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Karyawan"
        message={`Yakin hapus "${deleteTarget?.name}" dari daftar karyawan?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
        </>
      )}
    </div>
  );
}
