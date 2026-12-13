import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, TrendingDown, FileDown, FileSpreadsheet } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCrud } from '@/hooks/useCrud';
import type { ClientCompany, Invoice, InvoiceStatus, WorkOrder } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { StatChip, StatChipRow } from '@/components/ui/StatChip';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField, SelectField } from '@/components/ui/FormField';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { formatCurrency, formatDate, todayLocal } from '@/lib/format';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Tarif tampilan doang -- perhitungan asli & pembekuan nilai tetap di backend
// (lib/tax.ts), biar single source of truth.
const PPN_RATE_DISPLAY = 0.11;

const STATUS_OPTIONS: InvoiceStatus[] = ['DRAFT', 'TERKIRIM', 'LUNAS', 'JATUH_TEMPO'];

interface PayrollSummary {
  month: number;
  year: number;
  employeeCount: number;
  totalHours: number;
  totalSalary: number;
}

interface Transaction {
  id: string;
  date: string;
  type: 'PEMASUKAN' | 'PENGELUARAN';
  description: string;
  counterparty: string;
  reference: string | null;
  amount: number;
  status: string | null;
  source: 'INVOICE' | 'GAJI';
  sourceId: string | null;
  linkTo: string | null;
}

type FormState = {
  number: string;
  clientId: string;
  workOrderId: string;
  issueDate: string;
  dueDate: string;
  amount: string;
  status: InvoiceStatus;
};

const EMPTY_FORM: FormState = {
  number: '',
  clientId: '',
  workOrderId: '',
  issueDate: todayLocal(),
  dueDate: '',
  amount: '',
  status: 'DRAFT',
};

function toForm(inv: Invoice): FormState {
  return {
    number: inv.number,
    clientId: inv.clientId,
    workOrderId: inv.workOrderId ?? '',
    issueDate: inv.issueDate?.slice(0, 10) ?? '',
    dueDate: inv.dueDate?.slice(0, 10) ?? '',
    amount: String(inv.amount),
    status: inv.status,
  };
}

async function downloadReport(month: number, year: number, format: 'pdf' | 'excel') {
  const token = window.localStorage.getItem('sjw_token');
  const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
  const res = await fetch(`${apiUrl}/api/finance/report/${format}?month=${month}&year=${year}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Gagal export laporan');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-Keuangan-${BULAN[month - 1]}-${year}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function KeuanganPage() {
  const { can } = useAuth();
  const canEdit = can('KEUANGAN', 'FULL');
  const { items: invoices, create, update, remove } = useCrud<Invoice>('/api/invoices');
  const [clients, setClients] = useState<ClientCompany[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [payroll, setPayroll] = useState<PayrollSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txLoading, setTxLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const nowForReport = new Date();
  const [reportMonth, setReportMonth] = useState(nowForReport.getMonth() + 1);
  const [reportYear, setReportYear] = useState(nowForReport.getFullYear());
  const [exportingReport, setExportingReport] = useState<'pdf' | 'excel' | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  async function handleExportReport(format: 'pdf' | 'excel') {
    setExportingReport(format);
    setReportError(null);
    try {
      await downloadReport(reportMonth, reportYear, format);
    } catch {
      setReportError('Gagal export laporan, coba lagi.');
    } finally {
      setExportingReport(null);
    }
  }

  const loadTransactions = useCallback(() => {
    setTxLoading(true);
    api
      .get<Transaction[]>('/api/finance/transactions')
      .then(setTransactions)
      .catch(() => {})
      .finally(() => setTxLoading(false));
  }, []);

  useEffect(() => {
    if (canEdit) {
      api.get<ClientCompany[]>('/api/clients').then(setClients).catch(() => {});
      api.get<WorkOrder[]>('/api/work-orders').then(setWorkOrders).catch(() => {});
    }
  }, [canEdit]);

  useEffect(() => {
    api.get<PayrollSummary>('/api/attendance/payroll-summary').then(setPayroll).catch(() => {});
    loadTransactions();
  }, [loadTransactions]);

  const totals = useMemo(() => {
    const grand = (i: Invoice) => Number(i.amount) + Number(i.ppnAmount ?? 0);
    const total = invoices.reduce((s, i) => s + grand(i), 0);
    const lunas = invoices.filter((i) => i.status === 'LUNAS').reduce((s, i) => s + grand(i), 0);
    const outstanding = invoices
      .filter((i) => i.status === 'TERKIRIM' || i.status === 'DRAFT')
      .reduce((s, i) => s + grand(i), 0);
    const overdue = invoices.filter((i) => i.status === 'JATUH_TEMPO').reduce((s, i) => s + grand(i), 0);
    return { total, lunas, outstanding, overdue };
  }, [invoices]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(inv: Invoice) {
    setEditing(inv);
    setForm(toForm(inv));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = { ...form, workOrderId: form.workOrderId || null, amount: Number(form.amount) };
      if (editing) await update(editing.id, body);
      else await create(body);
      setFormOpen(false);
      loadTransactions();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menyimpan invoice');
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
      loadTransactions();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Gagal menghapus invoice');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Ringkasan Keuangan" />
        <StatChipRow>
          <StatChip label="Total Invoice Terbit" value={formatCurrency(totals.total)} />
          <StatChip label="Sudah Lunas" value={formatCurrency(totals.lunas)} />
          <StatChip label="Outstanding" value={formatCurrency(totals.outstanding)} tone="warning" />
          <StatChip label="Jatuh Tempo" value={formatCurrency(totals.overdue)} tone="danger" />
        </StatChipRow>
        {/* Komposisi invoice beneran merepresentasikan proporsi data, bukan dekorasi */}
        {totals.total > 0 && (
          <div className="px-5 pb-5">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-emerald-500" style={{ width: `${(totals.lunas / totals.total) * 100}%` }} />
              <div className="h-full bg-amber-400" style={{ width: `${(totals.outstanding / totals.total) * 100}%` }} />
              <div className="h-full bg-rose-500" style={{ width: `${(totals.overdue / totals.total) * 100}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Lunas {Math.round((totals.lunas / totals.total) * 100)}%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Outstanding {Math.round((totals.outstanding / totals.total) * 100)}%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Jatuh Tempo {Math.round((totals.overdue / totals.total) * 100)}%
              </span>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Pengeluaran" icon={<TrendingDown size={16} />} />
        <StatChipRow>
          <StatChip
            label={payroll ? `Gaji Karyawan (${BULAN[payroll.month - 1]} ${payroll.year})` : 'Gaji Karyawan'}
            value={formatCurrency(payroll?.totalSalary ?? 0)}
            tone="danger"
          />
        </StatChipRow>
        <p className="px-5 pb-4 text-xs text-slate-500">
          Dihitung otomatis dari jam kerja absen harian karyawan bulan berjalan. Rincian per karyawan ada di SDM &gt; Gaji Karyawan.
        </p>
      </Card>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus size={16} /> Tambah Invoice
          </Button>
        </div>
      )}

      <Card>
        <CardHeader title="Riwayat Transaksi" />
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-medium text-slate-500">Export Laporan</span>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <MonthSelector month={reportMonth} year={reportYear} onChange={(m, y) => { setReportMonth(m); setReportYear(y); }} />
            <div className="flex gap-2">
              <Button variant="ghost" disabled={exportingReport !== null} onClick={() => handleExportReport('pdf')}>
                <FileDown size={16} /> {exportingReport === 'pdf' ? 'Mengunduh...' : 'PDF'}
              </Button>
              <Button variant="ghost" disabled={exportingReport !== null} onClick={() => handleExportReport('excel')}>
                <FileSpreadsheet size={16} /> {exportingReport === 'excel' ? 'Mengunduh...' : 'Excel'}
              </Button>
            </div>
          </div>
        </div>
        {reportError && <p className="mx-5 mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{reportError}</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="w-[11%] px-5 py-3 font-medium">Tanggal</th>
                <th className="w-[27%] px-5 py-3 font-medium">Keterangan</th>
                <th className="w-[20%] px-5 py-3 font-medium">Pihak</th>
                <th className="w-[12%] px-5 py-3 font-medium">Tipe</th>
                <th className="w-[15%] px-5 py-3 font-medium">Nominal</th>
                <th className="w-[10%] px-5 py-3 font-medium">Status</th>
                {canEdit && <th className="w-[5%] px-5 py-3 font-medium"></th>}
              </tr>
            </thead>
            <tbody>
              {txLoading && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {!txLoading && transactions.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    Belum ada transaksi.
                  </td>
                </tr>
              )}
              {transactions.map((t) => {
                const relatedInvoice = t.source === 'INVOICE' ? invoices.find((i) => i.id === t.sourceId) : undefined;
                return (
                  <tr key={t.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{formatDate(t.date)}</td>
                    <td className="truncate px-5 py-3 font-medium text-slate-900">
                      {t.linkTo ? (
                        <Link to={t.linkTo} className="text-blue-600 hover:underline">
                          {t.description}
                        </Link>
                      ) : (
                        t.description
                      )}
                      {t.reference && <span className="ml-1.5 font-mono text-xs font-normal text-slate-400">({t.reference})</span>}
                    </td>
                    <td className="truncate px-5 py-3 text-slate-600">{t.counterparty}</td>
                    <td className="px-5 py-3">
                      <Badge variant={t.type === 'PEMASUKAN' ? 'success' : 'danger'}>
                        {t.type === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">{formatCurrency(t.amount)}</td>
                    <td className="px-5 py-3">{t.status ? <StatusBadge status={t.status} /> : <span className="text-xs text-slate-400">-</span>}</td>
                    {canEdit && (
                      <td className="whitespace-nowrap px-5 py-3">
                        {relatedInvoice && (
                          <div className="flex justify-end gap-1">
                            <button onClick={() => openEdit(relatedInvoice)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600" title="Edit">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => setDeleteTarget(relatedInvoice)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" title="Hapus">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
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
        title={editing ? 'Edit Invoice' : 'Tambah Invoice'}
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
          <TextField label="No. Invoice" required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
          <SelectField label="Client" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
            <option value="">Pilih client...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Pekerjaan Terkait (opsional)" value={form.workOrderId} onChange={(e) => setForm({ ...form, workOrderId: e.target.value })}>
            <option value="">Tidak terkait pekerjaan tertentu</option>
            {workOrders.map((wo) => (
              <option key={wo.id} value={wo.id}>
                {wo.code} - {wo.title}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Tanggal Terbit" type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            <TextField label="Jatuh Tempo" type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Nominal (Rp, sebelum PPN)" type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </SelectField>
          </div>
          {Number(form.amount) > 0 && (
            <div className="space-y-1 rounded-lg bg-slate-50 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">PPN (11%)</span>
                <span className="font-mono text-slate-700">{formatCurrency(Number(form.amount) * PPN_RATE_DISPLAY)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-1">
                <span className="font-medium text-slate-600">Total Tagihan</span>
                <span className="font-mono font-semibold text-slate-900">{formatCurrency(Number(form.amount) * (1 + PPN_RATE_DISPLAY))}</span>
              </div>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Invoice"
        message={`Yakin hapus invoice "${deleteTarget?.number}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
