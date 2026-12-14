import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FileSearch, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import { ApiClientError } from '@/lib/api';
import type { ClientCompany, WorkOrder, WorkOrderStatus, WorkOrderType } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { ClientPicField } from '@/components/ui/ClientPicField';
import { formatCurrency, formatDate, todayLocal } from '@/lib/format';

const STATUS_OPTIONS: WorkOrderStatus[] = ['BELUM_MULAI', 'BERJALAN', 'PENAGIHAN', 'SELESAI', 'TERTUNDA'];
const TYPE_OPTIONS: WorkOrderType[] = ['PROYEK', 'MAINTENANCE'];

const STATUS_DOT_COLOR: Record<WorkOrderStatus, string> = {
  BERJALAN: '#2563eb',
  PENAGIHAN: '#d97706',
  SELESAI: '#059669',
  TERTUNDA: '#e11d48',
  BELUM_MULAI: '#94a3b8',
};

const STATUS_LABEL_SHORT: Record<WorkOrderStatus, string> = {
  BERJALAN: 'Berjalan',
  PENAGIHAN: 'Penagihan',
  SELESAI: 'Selesai',
  TERTUNDA: 'Tertunda',
  BELUM_MULAI: 'Belum Mulai',
};

type FormState = {
  code: string;
  title: string;
  type: WorkOrderType;
  clientId: string;
  location: 'WORKSHOP' | 'ON_SITE';
  siteDetail: string;
  description: string;
  startDate: string;
  targetDate: string;
  progressPct: number;
  status: WorkOrderStatus;
  contractValue: string;
  clientPicName: string;
  sjwPicName: string;
};

const EMPTY_FORM: FormState = {
  code: '',
  title: '',
  type: 'PROYEK',
  clientId: '',
  location: 'WORKSHOP',
  siteDetail: '',
  description: '',
  startDate: todayLocal(),
  targetDate: '',
  progressPct: 0,
  status: 'BELUM_MULAI',
  contractValue: '',
  clientPicName: '',
  sjwPicName: '',
};

// PROYEK: ada PIC SJW (pengelolaan internal) + client-nya "Penanggung Jawab".
// Man Power (MAINTENANCE): ga ada PIC SJW, client-nya yang disebut "PIC"
// (operasional, langsung nerima tenaga kerja yang disalurkan).
function clientPicLabel(type: WorkOrderType): string {
  return type === 'PROYEK' ? 'Penanggung Jawab' : 'PIC';
}

// Catatan: edit WO sekarang dilakuin dari halaman Rincian (/pekerjaan/:id),
// bukan dari modal di list ini -- modal di sini cuma buat bikin WO baru.
export default function PekerjaanPage() {
  const { can } = useAuth();
  const canEdit = can('PEKERJAAN', 'FULL');
  const { items: workOrders, loading, create, remove } = useCrud<WorkOrder>('/api/work-orders');
  const [clients, setClients] = useState<ClientCompany[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [codeTouched, setCodeTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkOrder | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (canEdit) api.get<ClientCompany[]>('/api/clients').then(setClients).catch(() => {});
  }, [canEdit]);

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      if (statusFilter && wo.status !== statusFilter) return false;
      if (typeFilter && wo.type !== typeFilter) return false;
      if (search && !`${wo.code} ${wo.title} ${wo.client?.name ?? ''}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [workOrders, statusFilter, typeFilter, search]);

  // Distribusi status dari data yang sama persis dengan tabel di bawah (bukan API/angka terpisah)
  const statusCounts = useMemo(() => {
    const counts: Record<WorkOrderStatus, number> = { BERJALAN: 0, PENAGIHAN: 0, SELESAI: 0, TERTUNDA: 0, BELUM_MULAI: 0 };
    for (const wo of workOrders) counts[wo.status]++;
    return counts;
  }, [workOrders]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setCodeTouched(false);
    setFormError(null);
    setFormOpen(true);
    fetchSuggestedCode(EMPTY_FORM.type);
  }

  // Auto-generate kode WO ngikutin kode terakhir per TIPE (Proyek beda
  // counter sama Man Power) -- tetep bisa ditimpa manual, begitu user ngetik
  // langsung di field Kode, auto-fill berhenti nimpa walau Tipe diganti lagi.
  async function fetchSuggestedCode(type: WorkOrderType) {
    try {
      const res = await api.get<{ code: string }>(`/api/work-orders/next-code?type=${type}`);
      setForm((f) => ({ ...f, code: res.code }));
    } catch {
      // gagal fetch -> biarin field kosong, user isi manual aja
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...form,
        siteDetail: form.siteDetail || null,
        description: form.description || null,
        targetDate: form.targetDate || null,
        contractValue: form.contractValue ? Number(form.contractValue) : null,
        clientPicName: form.clientPicName || null,
        sjwPicName: form.type === 'PROYEK' ? form.sjwPicName || null : null,
        progressPct: Number(form.progressPct),
      };
      await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan work order');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await remove(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Gagal menghapus work order');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Strip distribusi status -- klik buat langsung filter tabel di bawah, bukan cuma dekorasi */}
      <Card className="flex flex-wrap items-center gap-2 p-3">
        {STATUS_OPTIONS.map((s) => {
          const active = statusFilter === s;
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(active ? '' : s)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                active ? 'bg-blue-50 ring-1 ring-inset ring-blue-200' : 'hover:bg-slate-50'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_DOT_COLOR[s] }} />
              <span className="text-slate-600">{STATUS_LABEL_SHORT[s]}</span>
              <span className="font-mono font-semibold text-slate-900">{statusCounts[s]}</span>
            </button>
          );
        })}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <input
          placeholder="Cari kode / judul / client..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 sm:w-64"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
          >
            <option value="">Semua Tipe</option>
            {TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t === 'PROYEK' ? 'Proyek' : 'Man Power'}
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
          <span className="flex items-center text-xs text-slate-400">{filtered.length} Work Order</span>
        </div>
        {canEdit && (
          <Button onClick={openCreate} className="sm:ml-auto">
            <Plus size={16} /> Tambah Work Order
          </Button>
        )}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Kode</th>
                <th className="px-5 py-3 font-medium">Judul</th>
                <th className="px-5 py-3 font-medium">Client</th>
                <th className="px-5 py-3 font-medium">Tipe</th>
                <th className="px-5 py-3 font-medium">Lokasi</th>
                <th className="px-5 py-3 font-medium">Mulai</th>
                <th className="px-5 py-3 font-medium">Progress</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Nilai Kontrak</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-5 py-6 text-center text-slate-400">
                    Tidak ada Work Order yang cocok.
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
                      {wo.type === 'PROYEK' ? 'Proyek' : 'Man Power'}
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
                  <td className="whitespace-nowrap px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <Link
                        to={`/pekerjaan/${wo.id}`}
                        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        title="Lihat Rincian"
                      >
                        <FileSearch size={14} /> Rincian
                      </Link>
                      {canEdit && (
                        <button onClick={() => setDeleteTarget(wo)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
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
        title="Tambah Work Order"
        width="lg"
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
            <div>
              <TextField
                label="Kode Work Order"
                required
                value={form.code}
                onChange={(e) => { setCodeTouched(true); setForm({ ...form, code: e.target.value }); }}
              />
              <p className="mt-1 text-xs text-slate-400">Auto-generate ngikutin tipe, bisa diubah manual.</p>
            </div>
            <SelectField label="Client" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
              <option value="">Pilih client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
          </div>
          <TextField label="Judul Pekerjaan" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SelectField
              label="Tipe"
              value={form.type}
              onChange={(e) => {
                const newType = e.target.value as WorkOrderType;
                setForm({ ...form, type: newType });
                if (!codeTouched) fetchSuggestedCode(newType);
              }}
            >
              <option value="PROYEK">Proyek</option>
              <option value="MAINTENANCE">Man Power</option>
            </SelectField>
            <SelectField label="Lokasi" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value as 'WORKSHOP' | 'ON_SITE' })}>
              <option value="WORKSHOP">Workshop</option>
              <option value="ON_SITE">On-Site</option>
            </SelectField>
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as WorkOrderStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </SelectField>
          </div>
          <TextField label="Detail Lokasi (opsional)" value={form.siteDetail} onChange={(e) => setForm({ ...form, siteDetail: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TextField label="Tanggal Mulai" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            <TextField label="Target Selesai" type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
            <TextField label="Progress (%)" type="number" min={0} max={100} value={form.progressPct} onChange={(e) => setForm({ ...form, progressPct: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Nilai Kontrak (Rp)" type="number" value={form.contractValue} onChange={(e) => setForm({ ...form, contractValue: e.target.value })} />
            <ClientPicField label={clientPicLabel(form.type)} clientId={form.clientId} value={form.clientPicName} onChange={(v) => setForm({ ...form, clientPicName: v })} />
          </div>
          {form.type === 'PROYEK' && (
            <TextField label="PIC SJW" value={form.sjwPicName} onChange={(e) => setForm({ ...form, sjwPicName: e.target.value })} />
          )}
          <TextareaField label="Deskripsi" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Work Order"
        message={`Yakin hapus work order "${deleteTarget?.code} - ${deleteTarget?.title}"? Part yang masih reserved bakal dilepas balik ke stock, dan invoice terkait bisa gagal kalau masih terhubung.${deleteError ? `\n\n${deleteError}` : ''}`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteTarget(null); setDeleteError(null); }}
      />
    </div>
  );
}
