import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Plus, FileDown, CheckSquare, Square, Package } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { WorkOrder, WorkOrderStatus, WorkOrderType, ClientCompany, InventoryItem } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { ClientPicField } from '@/components/ui/ClientPicField';
import { formatCurrency, formatDate } from '@/lib/format';

const STATUS_OPTIONS: WorkOrderStatus[] = ['BELUM_MULAI', 'BERJALAN', 'PENAGIHAN', 'SELESAI', 'TERTUNDA'];

type EditForm = {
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

function toEditForm(wo: WorkOrder): EditForm {
  return {
    code: wo.code,
    title: wo.title,
    type: wo.type,
    clientId: wo.clientId,
    location: wo.location,
    siteDetail: wo.siteDetail ?? '',
    description: wo.description ?? '',
    startDate: wo.startDate?.slice(0, 10) ?? '',
    targetDate: wo.targetDate?.slice(0, 10) ?? '',
    progressPct: wo.progressPct,
    status: wo.status,
    contractValue: wo.contractValue != null ? String(wo.contractValue) : '',
    clientPicName: wo.clientPicName ?? '',
    sjwPicName: wo.sjwPicName ?? '',
  };
}

// PROYEK: ada PIC SJW (pengelolaan internal) + client-nya "Penanggung Jawab".
// Man Power (MAINTENANCE): ga ada PIC SJW, client-nya yang disebut "PIC"
// (operasional, langsung nerima tenaga kerja yang disalurkan).
function clientPicLabel(type: WorkOrderType): string {
  return type === 'PROYEK' ? 'Penanggung Jawab' : 'PIC';
}

function qty(v: number | string): string {
  return Number(v).toLocaleString('id-ID');
}

async function downloadExport(id: string, code: string, format: 'docx' | 'pdf') {
  const token = window.localStorage.getItem('sjw_token');
  const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
  const res = await fetch(`${apiUrl}/api/work-orders/${id}/export/${format}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Gagal export dokumen');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SuratWO-${code}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function WorkOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can } = useAuth();
  const canEdit = can('PEKERJAAN', 'FULL');

  const [wo, setWo] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'docx' | 'pdf' | null>(null);

  function refresh() {
    if (!id) return;
    setLoading(true);
    api
      .get<WorkOrder>(`/api/work-orders/${id}`)
      .then(setWo)
      .catch((e) => setLoadError(e instanceof ApiClientError ? e.message : 'Gagal memuat work order'))
      .finally(() => setLoading(false));
  }
  useEffect(refresh, [id]);

  // ---------- Edit info WO ----------
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [clients, setClients] = useState<ClientCompany[]>([]);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (canEdit) api.get<ClientCompany[]>('/api/clients').then(setClients).catch(() => {});
  }, [canEdit]);

  function openEdit() {
    if (!wo) return;
    setEditForm(toEditForm(wo));
    setEditError(null);
    setEditOpen(true);
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editForm || !id) return;
    setSaving(true);
    setEditError(null);
    try {
      const body = {
        ...editForm,
        siteDetail: editForm.siteDetail || null,
        description: editForm.description || null,
        targetDate: editForm.targetDate || null,
        contractValue: editForm.contractValue ? Number(editForm.contractValue) : null,
        clientPicName: editForm.clientPicName || null,
        sjwPicName: editForm.type === 'PROYEK' ? editForm.sjwPicName || null : null,
        progressPct: Number(editForm.progressPct),
      };
      await api.patch(`/api/work-orders/${id}`, body);
      setEditOpen(false);
      refresh();
    } catch (err) {
      setEditError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan perubahan');
    } finally {
      setSaving(false);
    }
  }

  // ---------- Hapus WO ----------
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    if (!id) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.del(`/api/work-orders/${id}`);
      navigate('/pekerjaan');
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Gagal menghapus work order');
    } finally {
      setDeleting(false);
    }
  }

  // ---------- List pekerjaan (task) ----------
  const [newTask, setNewTask] = useState('');
  const [taskSaving, setTaskSaving] = useState(false);

  async function addTask(e: FormEvent) {
    e.preventDefault();
    if (!id || !newTask.trim()) return;
    setTaskSaving(true);
    try {
      await api.post(`/api/work-orders/${id}/tasks`, { description: newTask.trim(), sortOrder: wo?.tasks?.length ?? 0 });
      setNewTask('');
      refresh();
    } catch {
      // nothing destructive, biarin user coba lagi
    } finally {
      setTaskSaving(false);
    }
  }

  async function toggleTask(taskId: string, done: boolean) {
    if (!id) return;
    await api.patch(`/api/work-orders/${id}/tasks/${taskId}`, { done: !done });
    refresh();
  }

  async function deleteTask(taskId: string) {
    if (!id) return;
    await api.del(`/api/work-orders/${id}/tasks/${taskId}`);
    refresh();
  }

  // ---------- List part ----------
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [partMode, setPartMode] = useState<'katalog' | 'baru'>('katalog');
  const [partInventoryId, setPartInventoryId] = useState('');
  const [partCustomName, setPartCustomName] = useState('');
  const [partUnit, setPartUnit] = useState('');
  const [partQty, setPartQty] = useState('');
  const [partSaving, setPartSaving] = useState(false);
  const [partError, setPartError] = useState<string | null>(null);

  useEffect(() => {
    if (canEdit) api.get<InventoryItem[]>('/api/inventory').then(setInventory).catch(() => {});
  }, [canEdit]);

  async function addPart(e: FormEvent) {
    e.preventDefault();
    if (!id || !partQty) return;
    setPartSaving(true);
    setPartError(null);
    try {
      const body =
        partMode === 'katalog'
          ? { inventoryItemId: partInventoryId, quantityNeeded: Number(partQty), unit: inventory.find((i) => i.id === partInventoryId)?.unit }
          : { customName: partCustomName, quantityNeeded: Number(partQty), unit: partUnit || null };
      await api.post(`/api/work-orders/${id}/parts`, body);
      setPartInventoryId('');
      setPartCustomName('');
      setPartUnit('');
      setPartQty('');
      refresh();
    } catch (err) {
      setPartError(err instanceof ApiClientError ? err.message : 'Gagal menambah part');
    } finally {
      setPartSaving(false);
    }
  }

  async function deletePart(partId: string) {
    if (!id) return;
    await api.del(`/api/work-orders/${id}/parts/${partId}`);
    refresh();
  }

  if (loading) {
    return <div className="px-2 py-10 text-center text-sm text-slate-400">Memuat...</div>;
  }
  if (loadError || !wo) {
    return (
      <div className="space-y-3">
        <Link to="/pekerjaan" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-600">
          <ArrowLeft size={16} /> Kembali ke daftar Work Order
        </Link>
        <Card className="p-6 text-center text-sm text-rose-600">{loadError ?? 'Work order tidak ditemukan'}</Card>
      </div>
    );
  }

  const tasks = wo.tasks ?? [];
  const parts = wo.parts ?? [];
  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="space-y-4">
      <Link to="/pekerjaan" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-600">
        <ArrowLeft size={16} /> Kembali ke daftar Work Order
      </Link>

      {/* Header: kode, judul, status, actions */}
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-400">{wo.code}</span>
            <StatusBadge status={wo.status} />
          </div>
          <h1 className="mt-1 truncate text-lg font-semibold text-slate-900">{wo.title}</h1>
          <p className="text-sm text-slate-500">{wo.client?.name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={exporting !== null}
            onClick={async () => {
              setExporting('docx');
              try {
                await downloadExport(wo.id, wo.code, 'docx');
              } finally {
                setExporting(null);
              }
            }}
          >
            <FileDown size={16} /> {exporting === 'docx' ? 'Mengunduh...' : 'Surat WO (Word)'}
          </Button>
          <Button
            variant="ghost"
            disabled={exporting !== null}
            onClick={async () => {
              setExporting('pdf');
              try {
                await downloadExport(wo.id, wo.code, 'pdf');
              } finally {
                setExporting(null);
              }
            }}
          >
            <FileDown size={16} /> {exporting === 'pdf' ? 'Mengunduh...' : 'Surat WO (PDF)'}
          </Button>
          {canEdit && (
            <>
              <Button onClick={openEdit}>
                <Pencil size={16} /> Edit
              </Button>
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 size={16} />
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* Info grid */}
      <Card className="grid grid-cols-1 gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <InfoItem label="Tipe" value={wo.type === 'PROYEK' ? 'Proyek' : 'Man Power'} />
        <InfoItem label="Lokasi" value={(wo.location === 'WORKSHOP' ? 'Workshop' : 'On-Site') + (wo.siteDetail ? ` - ${wo.siteDetail}` : '')} />
        <InfoItem label={clientPicLabel(wo.type)} value={wo.clientPicName || '-'} />
        {wo.type === 'PROYEK' && <InfoItem label="PIC SJW" value={wo.sjwPicName || '-'} />}
        <InfoItem label="Tanggal Mulai" value={formatDate(wo.startDate)} />
        <InfoItem label="Target Selesai" value={wo.targetDate ? formatDate(wo.targetDate) : '-'} />
        <InfoItem label="Nilai Kontrak" value={formatCurrency(wo.contractValue)} />
        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-xs font-medium text-slate-500">Progress</p>
          <div className="mt-1 max-w-xs"><ProgressBar value={wo.progressPct} /></div>
        </div>
        {wo.description && (
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="text-xs font-medium text-slate-500">Deskripsi</p>
            <p className="mt-1 text-slate-700">{wo.description}</p>
          </div>
        )}
      </Card>

      <div className={`grid grid-cols-1 gap-4 ${wo.type === 'PROYEK' || parts.length > 0 ? 'lg:grid-cols-2' : ''}`}>
        {/* List pekerjaan (task checklist) */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Rincian Pekerjaan</h2>
            <span className="text-xs text-slate-400">{doneCount}/{tasks.length} selesai</span>
          </div>
          <div className="space-y-1.5">
            {tasks.length === 0 && <p className="text-sm text-slate-400">Belum ada rincian pekerjaan.</p>}
            {tasks.map((t) => (
              <div key={t.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <button onClick={() => canEdit && toggleTask(t.id, t.done)} disabled={!canEdit} className="shrink-0 text-slate-400 hover:text-blue-600 disabled:cursor-default">
                  {t.done ? <CheckSquare size={18} className="text-blue-600" /> : <Square size={18} />}
                </button>
                <span className={`flex-1 text-sm ${t.done ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{t.description}</span>
                {canEdit && (
                  <button onClick={() => deleteTask(t.id)} className="shrink-0 rounded p-1 text-slate-300 hover:bg-slate-100 hover:text-rose-600">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && (
            <form onSubmit={addTask} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
              <input
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="Tambah rincian pekerjaan..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500"
              />
              <Button type="submit" variant="ghost" loading={taskSaving} disabled={!newTask.trim()}>
                <Plus size={16} />
              </Button>
            </form>
          )}
        </Card>

        {/* List part dibutuhkan -- form tambah disembunyiin buat Man Power
            (biasanya ga perlu, material udah dari client), TAPI list tetep
            ditampilin kalau kebetulan ada data lama nempel di WO itu. */}
        {(wo.type === 'PROYEK' || parts.length > 0) && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Material / Part Dibutuhkan</h2>
          <div className="space-y-1.5">
            {parts.length === 0 && <p className="text-sm text-slate-400">Belum ada material.</p>}
            {parts.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <Package size={16} className="shrink-0 text-slate-400" />
                <span className="flex-1 truncate text-sm text-slate-700">{p.inventoryItem?.name ?? p.customName}</span>
                <span className="shrink-0 font-mono text-xs text-slate-500">{qty(p.quantityNeeded)} {p.unit}</span>
                {p.consumed ? (
                  <Badge variant="success">Terpakai</Badge>
                ) : (
                  <Badge variant="neutral">Reserved</Badge>
                )}
                {canEdit && !p.consumed && (
                  <button onClick={() => deletePart(p.id)} className="shrink-0 rounded p-1 text-slate-300 hover:bg-slate-100 hover:text-rose-600">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && wo.type === 'PROYEK' && (
            <form onSubmit={addPart} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {partError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{partError}</p>}
              <div className="flex gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={partMode === 'katalog'} onChange={() => setPartMode('katalog')} /> Dari katalog Inventaris
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={partMode === 'baru'} onChange={() => setPartMode('baru')} /> Belum ada di katalog
                </label>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                {partMode === 'katalog' ? (
                  <select
                    value={partInventoryId}
                    onChange={(e) => setPartInventoryId(e.target.value)}
                    required
                    className="w-full flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  >
                    <option value="">Pilih item...</option>
                    {inventory.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} (tersedia {Number(i.quantity) - Number(i.quantityReserved ?? 0)} {i.unit})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={partCustomName}
                    onChange={(e) => setPartCustomName(e.target.value)}
                    placeholder="Nama part..."
                    required
                    className="w-full flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500"
                  />
                )}
                <input
                  value={partQty}
                  onChange={(e) => setPartQty(e.target.value)}
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Qty"
                  required
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 sm:w-24"
                />
                {partMode === 'baru' && (
                  <input
                    value={partUnit}
                    onChange={(e) => setPartUnit(e.target.value)}
                    placeholder="Satuan"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 sm:w-24"
                  />
                )}
                <Button type="submit" variant="ghost" loading={partSaving}>
                  <Plus size={16} />
                </Button>
              </div>
            </form>
          )}
        </Card>
        )}
      </div>

      {/* Edit modal */}
      {editForm && (
        <Modal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          title="Edit Work Order"
          width="lg"
          footer={
            <>
              <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button onClick={handleEditSubmit} loading={saving}>
                Simpan
              </Button>
            </>
          }
        >
          <form onSubmit={handleEditSubmit} className="space-y-3">
            {editError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{editError}</p>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="Kode Work Order" required value={editForm.code} onChange={(e) => setEditForm({ ...editForm, code: e.target.value })} />
              <SelectField label="Client" required value={editForm.clientId} onChange={(e) => setEditForm({ ...editForm, clientId: e.target.value })}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextField label="Judul Pekerjaan" required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <SelectField label="Tipe" value={editForm.type} onChange={(e) => setEditForm({ ...editForm, type: e.target.value as WorkOrderType })}>
                <option value="PROYEK">Proyek</option>
                <option value="MAINTENANCE">Man Power</option>
              </SelectField>
              <SelectField label="Lokasi" value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value as 'WORKSHOP' | 'ON_SITE' })}>
                <option value="WORKSHOP">Workshop</option>
                <option value="ON_SITE">On-Site</option>
              </SelectField>
              <SelectField label="Status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value as WorkOrderStatus })}>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextField label="Detail Lokasi (opsional)" value={editForm.siteDetail} onChange={(e) => setEditForm({ ...editForm, siteDetail: e.target.value })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <TextField label="Tanggal Mulai" type="date" required value={editForm.startDate} onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })} />
              <TextField label="Target Selesai" type="date" value={editForm.targetDate} onChange={(e) => setEditForm({ ...editForm, targetDate: e.target.value })} />
              <TextField label="Progress (%)" type="number" min={0} max={100} value={editForm.progressPct} onChange={(e) => setEditForm({ ...editForm, progressPct: Number(e.target.value) })} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="Nilai Kontrak (Rp)" type="number" value={editForm.contractValue} onChange={(e) => setEditForm({ ...editForm, contractValue: e.target.value })} />
              <ClientPicField label={clientPicLabel(editForm.type)} clientId={editForm.clientId} value={editForm.clientPicName} onChange={(v) => setEditForm({ ...editForm, clientPicName: v })} />
            </div>
            {editForm.type === 'PROYEK' && (
              <TextField label="PIC SJW" value={editForm.sjwPicName} onChange={(e) => setEditForm({ ...editForm, sjwPicName: e.target.value })} />
            )}
            <TextareaField label="Deskripsi" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Hapus Work Order"
        message={`Yakin hapus "${wo.code} - ${wo.title}"? Part yang masih reserved bakal dilepas balik ke stock.${deleteError ? `\n\n${deleteError}` : ''}`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteError(null); }}
      />
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-slate-900">{value}</p>
    </div>
  );
}
