import { useMemo, useState, type FormEvent } from 'react';
import { FileCheck2, Plus, Pencil, Trash2 } from 'lucide-react';
import { ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { CompanyDocument, DocumentCategory, DocumentStatus } from '@/lib/types';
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

const STATUS_OPTIONS: DocumentStatus[] = ['VALID', 'PERLU_PERPANJANGAN', 'EXPIRED'];

type FormState = {
  title: string;
  category: DocumentCategory;
  issuedBy: string;
  issueDate: string;
  expiryDate: string;
  status: DocumentStatus;
  fileUrl: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  title: '',
  category: 'SERTIFIKAT_ISO',
  issuedBy: '',
  issueDate: '',
  expiryDate: '',
  status: 'VALID',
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
    status: d.status,
    fileUrl: d.fileUrl ?? '',
    notes: d.notes ?? '',
  };
}

export default function DokumenPage() {
  const { can } = useAuth();
  const canEdit = can('DOKUMEN', 'FULL');
  const { items: documents, loading, create, update, remove } = useCrud<CompanyDocument>('/api/documents');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDocument | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CompanyDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    setFormOpen(true);
  }

  function openEdit(doc: CompanyDocument) {
    setEditing(doc);
    setForm(toForm(doc));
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
        issuedBy: form.issuedBy || null,
        issueDate: form.issueDate || null,
        expiryDate: form.expiryDate || null,
        fileUrl: form.fileUrl || null,
        notes: form.notes || null,
      };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan dokumen');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus dokumen');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField label="Kategori" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })}>
              {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectField>
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DocumentStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </SelectField>
          </div>
          <TextField label="Diterbitkan Oleh" value={form.issuedBy} onChange={(e) => setForm({ ...form, issuedBy: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Tanggal Terbit" type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            <TextField label="Tanggal Expired" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
          </div>
          <TextField label="Link File (opsional)" value={form.fileUrl} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} />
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
