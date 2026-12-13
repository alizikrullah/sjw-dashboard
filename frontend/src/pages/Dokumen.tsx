import { useMemo, useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { FileCheck2, Plus, Pencil, Trash2, Upload, Paperclip, ExternalLink } from 'lucide-react';
import { ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { CompanyDocument, DocumentCategory } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { formatDate } from '@/lib/format';

const CATEGORY_LABEL: Record<DocumentCategory, string> = {
  SERTIFIKAT_ISO: 'Sertifikat ISO',
  SBU: 'SBU',
  KONTRAK: 'Kontrak',
  LAINNYA: 'Lainnya',
};

type FormState = {
  title: string;
  category: DocumentCategory;
  issuedBy: string;
  issueDate: string;
  expiryDate: string;
  fileUrl: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  title: '',
  category: 'SERTIFIKAT_ISO',
  issuedBy: '',
  issueDate: '',
  expiryDate: '',
  fileUrl: '',
  notes: '',
};

function toForm(d: CompanyDocument): FormState {
  return {
    title: d.title,
    category: d.category,
    issuedBy: d.issuedBy ?? '',
    issueDate: d.issueDate?.slice(0, 10) ?? '',
    expiryDate: d.expiryDate?.slice(0, 10) ?? '',
    fileUrl: d.fileUrl ?? '',
    notes: d.notes ?? '',
  };
}

function fileViewUrl(documentId: string): string {
  const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
  return `${apiUrl}/api/documents/${documentId}/file`;
}

// Multipart upload butuh FormData + ga boleh set Content-Type manual (browser
// yang nentuin boundary-nya sendiri) -- beda dari pola api.post() yang selalu
// JSON, jadi dipisah fungsi sendiri.
async function postFile<T>(path: string, file: File): Promise<T> {
  const token = window.localStorage.getItem('sjw_token');
  const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${apiUrl}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError(res.status, json?.error?.message ?? 'Upload gagal');
  return json.data as T;
}

export default function DokumenPage() {
  const { can } = useAuth();
  const canEdit = can('DOKUMEN', 'FULL');
  const { items: documents, loading, create, update, remove, refresh } = useCrud<CompanyDocument>('/api/documents');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDocument | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CompanyDocument | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  // File yang keupload pas mode CREATE (dokumen belum ada ID-nya) -- ke-link
  // ke dokumen beneran begitu Simpan ditekan. Mode EDIT ga butuh ini, langsung
  // persist ke editing.directusFileId abis upload (lihat handleFilePicked).
  const [pendingFileId, setPendingFileId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => {
    const map = new Map<DocumentCategory, CompanyDocument[]>();
    for (const doc of documents) {
      map.set(doc.category, [...(map.get(doc.category) ?? []), doc]);
    }
    return map;
  }, [documents]);

  const needAttention = documents.filter((d) => d.status !== 'VALID').length;

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setPendingFileId(null);
    setFormOpen(true);
  }

  function openEdit(doc: CompanyDocument) {
    setEditing(doc);
    setForm(toForm(doc));
    setFormError(null);
    setPendingFileId(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...form,
        issuedBy: form.issuedBy || null,
        issueDate: form.issueDate || null,
        expiryDate: form.expiryDate || null,
        fileUrl: form.fileUrl || null,
        notes: form.notes || null,
      };
      if (editing) {
        await update(editing.id, body);
      } else {
        await create({ ...body, directusFileId: pendingFileId });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan dokumen');
    } finally {
      setSaving(false);
    }
  }

  async function handleFilePicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // biar bisa pilih file yg sama lagi kalau mau re-upload
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      if (editing) {
        // Mode edit -- dokumen udah ada, langsung persist + file lama
        // di-cleanup di backend (endpoint /:id/upload).
        const updated = await postFile<CompanyDocument>(`/api/documents/${editing.id}/upload`, file);
        setEditing(updated);
        await refresh();
      } else {
        // Mode create -- belum ada dokumen buat di-link, upload berdiri
        // sendiri dulu, ID-nya ditampung sampe Simpan ditekan.
        const { directusFileId } = await postFile<{ directusFileId: string }>('/api/documents/upload', file);
        setPendingFileId(directusFileId);
      }
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal upload file');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus dokumen');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const currentFileId = editing ? editing.directusFileId : pendingFileId;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Ringkasan Dokumen & Sertifikasi" icon={<FileCheck2 size={16} />} />
        <StatChipRow>
          <StatChip label="Total Dokumen & Sertifikasi" value={String(documents.length)} />
          <StatChip label="Perlu Perhatian" value={String(needAttention)} tone={needAttention > 0 ? 'warning' : 'default'} />
        </StatChipRow>
      </Card>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah Dokumen
          </Button>
        </div>
      )}

      {loading && <div className="text-sm text-slate-400">Memuat...</div>}

      {Array.from(grouped.entries()).map(([category, docs]) => (
        <Card key={category}>
          <CardHeader title={CATEGORY_LABEL[category]} subtitle={`${docs.length} dokumen`} />
          <div className="divide-y divide-slate-100 px-5">
            {docs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{doc.title}</p>
                  <p className="font-mono text-xs text-slate-400">
                    {doc.issuedBy ?? '-'} · berlaku s.d. {formatDate(doc.expiryDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {doc.directusFileId && (
                    <a href={fileViewUrl(doc.id)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-blue-600 hover:underline" title="Lihat file">
                      <Paperclip size={12} /> File
                    </a>
                  )}
                  {!doc.directusFileId && doc.fileUrl && (
                    <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-blue-600 hover:underline" title="Buka link">
                      <ExternalLink size={12} /> Link
                    </a>
                  )}
                  <StatusBadge status={doc.status} />
                  {canEdit && (
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(doc)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setDeleteTarget(doc)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ))}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Dokumen' : 'Tambah Dokumen'}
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
          <TextField label="Judul Dokumen" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <SelectField label="Kategori" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })}>
            {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </SelectField>
          <TextField label="Diterbitkan Oleh" value={form.issuedBy} onChange={(e) => setForm({ ...form, issuedBy: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Tanggal Terbit" type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            <TextField label="Tanggal Expired" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
          </div>
          <p className="-mt-1 text-xs text-slate-400">Status (Valid / Perlu Perpanjangan / Expired) dihitung otomatis dari Tanggal Expired, ga perlu diisi manual.</p>

          <div className="rounded-lg border border-slate-200 p-3">
            <p className="mb-2 text-xs font-medium text-slate-600">File Dokumen</p>
            {currentFileId ? (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <Paperclip size={12} /> File udah keupload
                </span>
                {editing && (
                  <a href={fileViewUrl(editing.id)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                    Lihat
                  </a>
                )}
              </div>
            ) : (
              <p className="mb-2 text-xs text-slate-400">Belum ada file keupload.</p>
            )}
            <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFilePicked} />
            <Button type="button" variant="ghost" onClick={() => fileInputRef.current?.click()} loading={uploading}>
              <Upload size={14} /> {currentFileId ? 'Ganti File' : 'Upload File'}
            </Button>
          </div>

          <TextField label="Atau Link File Eksternal (opsional)" placeholder="https://drive.google.com/..." value={form.fileUrl} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} />
          <TextareaField label="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Dokumen"
        message={`Yakin hapus dokumen "${deleteTarget?.title}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
