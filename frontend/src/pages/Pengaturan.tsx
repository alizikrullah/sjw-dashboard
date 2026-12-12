import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Plus, Pencil, Trash2, KeyRound } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useCrud } from '@/hooks/useCrud';
import type { RoleWithPermissions, UserAccount, ModuleKey } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField } from '@/components/ui/FormField';

const MODULE_LABEL: Record<ModuleKey, string> = {
  PEKERJAAN: 'Pekerjaan',
  KEUANGAN: 'Keuangan',
  SDM: 'SDM',
  INVENTARIS: 'Inventaris',
  DOKUMEN: 'Dokumen',
  KLIEN: 'Klien',
};
const MODULE_ORDER: ModuleKey[] = ['PEKERJAAN', 'KEUANGAN', 'SDM', 'INVENTARIS', 'DOKUMEN', 'KLIEN'];

type FormState = {
  name: string;
  email: string;
  password: string;
  roleId: string;
};

const EMPTY_FORM: FormState = { name: '', email: '', password: '', roleId: '' };

export default function PengaturanPage() {
  const { items: users, loading, create, update, remove } = useCrud<UserAccount>('/api/users');
  const [roles, setRoles] = useState<RoleWithPermissions[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.get<RoleWithPermissions[]>('/api/roles').then(setRoles).catch(() => {});
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, roleId: roles[0]?.id ?? '' });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(u: UserAccount) {
    setEditing(u);
    setForm({ name: u.name, email: u.email, password: '', roleId: u.role.id });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        const body: Record<string, unknown> = { name: form.name, email: form.email, roleId: form.roleId };
        if (form.password) body.password = form.password;
        await update(editing.id, body);
      } else {
        await create(form);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan user');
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
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus user');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Manajemen User"
          subtitle="Akun yang bisa login ke dashboard ini"
          icon={<ShieldCheck size={16} />}
        />
        <div className="flex justify-end px-5 pb-3">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah User
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{u.email}</td>
                  <td className="px-5 py-3">
                    <Badge variant={u.role.isSuperRole ? 'info' : 'neutral'}>{u.role.label}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(u)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setDeleteTarget(u)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Matrix Role & Akses" subtitle="Siapa bisa akses modul apa (dikelola lewat database, bukan hardcode)" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Role</th>
                {MODULE_ORDER.map((m) => (
                  <th key={m} className="px-5 py-3 text-center font-medium">
                    {MODULE_LABEL[m]}
                  </th>
                ))}
                <th className="px-5 py-3 text-center font-medium">Pengaturan</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => {
                const levelByModule = new Map(role.permissions.map((p) => [p.module, p.level]));
                return (
                  <tr key={role.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-5 py-3 font-medium text-slate-900">{role.label}</td>
                    {MODULE_ORDER.map((m) => {
                      const level = role.isSuperRole ? 'FULL' : levelByModule.get(m) ?? 'NONE';
                      return (
                        <td key={m} className="px-5 py-3 text-center">
                          <LevelBadge level={level} />
                        </td>
                      );
                    })}
                    <td className="px-5 py-3 text-center">
                      {role.isSuperRole ? <LevelBadge level="FULL" /> : <span className="text-xs text-slate-300">-</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit User' : 'Tambah User'}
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
          <TextField label="Nama" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <SelectField label="Role" required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label={editing ? 'Password Baru (kosongkan kalau ga ganti)' : 'Password'}
            type="password"
            required={!editing}
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus User"
        message={`Yakin hapus akun "${deleteTarget?.name}" (${deleteTarget?.email})? User ini ga akan bisa login lagi.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function LevelBadge({ level }: { level: string }) {
  if (level === 'FULL') return <KeyRound size={14} className="mx-auto text-blue-600" aria-label="Full akses" />;
  if (level === 'VIEW') return <span className="mx-auto block h-2 w-2 rounded-full bg-amber-400" aria-label="Lihat saja" />;
  return <span className="mx-auto block h-1 w-3 rounded-full bg-slate-200" aria-label="Tidak ada akses" />;
}
