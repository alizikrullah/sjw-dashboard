import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, User } from 'lucide-react';
import { useCrud } from '@/hooks/useCrud';
import { ApiClientError } from '@/lib/api';
import type { ClientCompany, ClientContact } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/FormField';

type FormState = { name: string; position: string; phone: string; email: string };
const EMPTY_FORM: FormState = { name: '', position: '', phone: '', email: '' };

function toForm(c: ClientContact): FormState {
  return { name: c.name, position: c.position ?? '', phone: c.phone ?? '', email: c.email ?? '' };
}

interface Props {
  client: ClientCompany;
  canEdit: boolean;
  onClose: () => void;
}

// Direktori PIC per klien -- referensi "siapa aja yang biasa dihubungi",
// BUKAN pengganti input PIC Client manual di form Work Order (itu tetep
// manual per WO karena PIC operasional bisa beda tiap pekerjaan). Nama
// internal (ClientContact, tabel client_contacts) sengaja ga diikutin
// ganti ke "Pic" -- itu cuma detail kode, ga kepake user, ganti nama tabel
// butuh migration lagi buat manfaat yang nol secara fungsional.
export function ClientContactsModal({ client, canEdit, onClose }: Props) {
  // basePath SENGAJA ga pake query string (?clientId=...) -- useCrud nempel
  // "/id" lurus ke basePath pas update/remove, kalau ada "?" di tengah bikin
  // URL kebentuk salah (/api/x?clientId=a/id, bukan /api/x/id?clientId=a).
  // Makanya fetch semua PIC, filter per client di frontend aja -- jumlah
  // PIC keseluruhan jauh dari banyak buat ini jadi masalah performa.
  const { items: allContacts, loading, create, update, remove } = useCrud<ClientContact>('/api/client-contacts');
  const contacts = useMemo(() => allContacts.filter((c) => c.clientId === client.id), [allContacts, client.id]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientContact | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientContact | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(c: ClientContact) {
    setEditing(c);
    setForm(toForm(c));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = { ...form, position: form.position || null, phone: form.phone || null, email: form.email || null };
      if (editing) await update(editing.id, body);
      else await create({ ...body, clientId: client.id });
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan PIC');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus PIC');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={`Kelola PIC - ${client.name}`}
        subtitle="Direktori siapa aja yang biasa dihubungi di perusahaan ini"
        width="md"
        footer={
          <Button variant="ghost" onClick={onClose}>
            Tutup
          </Button>
        }
      >
        <div className="space-y-3">
          {formError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{formError}</p>}

          {canEdit && !formOpen && (
            <Button variant="ghost" onClick={openCreate}>
              <Plus size={14} /> Tambah PIC
            </Button>
          )}

          {formOpen && (
            <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-slate-200 p-3">
              <TextField label="Nama" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <TextField label="Jabatan" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label="Telepon" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                  Batal
                </Button>
                <Button type="submit" loading={saving}>
                  Simpan
                </Button>
              </div>
            </form>
          )}

          {loading && <p className="text-xs text-slate-400">Memuat...</p>}
          {!loading && contacts.length === 0 && !formOpen && <p className="text-xs text-slate-400">Belum ada PIC tersimpan.</p>}

          <div className="divide-y divide-slate-100">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="flex items-start gap-2">
                  <User size={14} className="mt-0.5 shrink-0 text-slate-400" />
                  <div>
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {[c.position, c.phone, c.email].filter(Boolean).join(' · ') || '-'}
                    </p>
                  </div>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1">
                    <button onClick={() => openEdit(c)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                      <Pencil size={13} />
                    </button>
                    <button onClick={() => setDeleteTarget(c)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus PIC"
        message={`Yakin hapus PIC "${deleteTarget?.name}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
