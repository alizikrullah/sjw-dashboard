import { useState, type FormEvent } from 'react';
import { Building2, ClipboardList, Receipt, Phone, Mail, Plus, Pencil, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import { ApiClientError } from '@/lib/api';
import type { ClientCompany, ClientStatus } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField, TextareaField } from '@/components/ui/FormField';
import { ClientContactsModal } from '@/components/klien/ClientContactsModal';

type FormState = {
  name: string;
  industry: string;
  address: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  status: ClientStatus;
  notes: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  industry: '',
  address: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  status: 'ACTIVE',
  notes: '',
};

function toForm(c: ClientCompany): FormState {
  return {
    name: c.name,
    industry: c.industry ?? '',
    address: c.address ?? '',
    contactName: c.contactName ?? '',
    contactPhone: c.contactPhone ?? '',
    contactEmail: c.contactEmail ?? '',
    status: c.status,
    notes: c.notes ?? '',
  };
}

export default function KlienPage() {
  const { can } = useAuth();
  const canEdit = can('KLIEN', 'FULL');
  const { items: clients, loading, create, update, remove } = useCrud<ClientCompany>('/api/clients');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientCompany | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientCompany | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [contactsFor, setContactsFor] = useState<ClientCompany | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(c: ClientCompany) {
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
      const body = { ...form, industry: form.industry || null, address: form.address || null, contactName: form.contactName || null, contactPhone: form.contactPhone || null, contactEmail: form.contactEmail || null, notes: form.notes || null };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan client');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus client');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-400">Memuat...</div>;

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah Client
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {clients.map((client) => (
          <Card key={client.id} className="p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Building2 size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{client.name}</p>
                  <p className="text-xs text-slate-500">{client.industry ?? '-'}</p>
                </div>
              </div>
              <Badge variant={client.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {client.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
              </Badge>
            </div>

            <div className="mt-4 space-y-1.5 text-xs text-slate-500">
              {client.contactPhone && (
                <div className="flex items-center gap-2">
                  <Phone size={12} /> {client.contactPhone}
                </div>
              )}
              {client.contactEmail && (
                <div className="flex items-center gap-2">
                  <Mail size={12} /> {client.contactEmail}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-mono">
                <ClipboardList size={14} />
                {client._count?.workOrders ?? 0} pekerjaan
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <Receipt size={14} />
                {client._count?.invoices ?? 0} invoice
              </div>
            </div>

            {client.notes && <p className="mt-3 text-xs text-slate-400">{client.notes}</p>}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                onClick={() => setContactsFor(client)}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-600"
              >
                <Users size={13} /> Kelola Kontak
              </button>
              {canEdit && (
                <div className="flex gap-2">
                  <button
                    onClick={() => openEdit(client)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(client)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    title="Hapus"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Client' : 'Tambah Client'}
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
          <TextField label="Nama Perusahaan" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Industri" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}>
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Nonaktif</option>
            </SelectField>
          </div>
          <TextField label="Alamat" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Nama Kontak" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
            <TextField label="Telepon" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
          </div>
          <TextField label="Email" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
          <TextareaField label="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Client"
        message={`Yakin hapus "${deleteTarget?.name}"? Pekerjaan & invoice terkait bisa ikut gagal kalau masih terhubung.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {contactsFor && <ClientContactsModal client={contactsFor} canEdit={canEdit} onClose={() => setContactsFor(null)} />}
    </div>
  );
}
