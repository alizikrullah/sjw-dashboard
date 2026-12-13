import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { computePayrollRows } from '../lib/payroll';

const router = Router();

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

type Transaction = {
  id: string;
  date: Date;
  type: 'PEMASUKAN' | 'PENGELUARAN';
  description: string;
  counterparty: string;
  reference: string | null;
  amount: number;
  status: string | null;
  source: 'INVOICE' | 'GAJI';
  sourceId: string | null;
  linkTo: string | null;
};

// Satu tabel gabungan Pemasukan (Invoice) + Pengeluaran (Gaji, dari jam kerja
// absen) -- Keuangan butuh liat arus kas lengkap, bukan cuma invoice doang.
// Invoice tetep sumber data aslinya di /api/invoices (CRUD penuh tetap disana),
// endpoint ini cuma gabungin buat tampilan ringkasan transaksi.
router.get(
  '/transactions',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const invoices = await prisma.invoice.findMany({
      include: {
        client: { select: { name: true } },
        workOrder: { select: { code: true } },
      },
    });

    const incomeRows: Transaction[] = invoices.map((inv) => ({
      id: `invoice-${inv.id}`,
      date: inv.issueDate,
      type: 'PEMASUKAN',
      description: `Invoice ${inv.number}`,
      counterparty: inv.client?.name ?? '-',
      reference: inv.workOrder?.code ?? null,
      amount: Number(inv.amount) + Number(inv.ppnAmount),
      status: inv.status,
      source: 'INVOICE',
      sourceId: inv.id,
      // Invoice historis (sebelum modul WO ada) ga ketaut ke WO manapun -> ga ada
      // halaman yang relevan buat di-link, biarin teks biasa.
      linkTo: inv.workOrderId ? `/pekerjaan/${inv.workOrderId}` : null,
    }));

    // Cari semua bulan yang punya absen Hadir -- tiap bulan jadi 1 baris
    // pengeluaran gaji (bukan per-karyawan, itu tetap domain SDM > Gaji Karyawan).
    const hadirDates = await prisma.attendance.findMany({
      where: { status: 'HADIR' },
      select: { date: true },
    });
    const monthKeys = new Set<string>();
    for (const a of hadirDates) monthKeys.add(`${a.date.getUTCFullYear()}-${a.date.getUTCMonth() + 1}`);

    const now = new Date();
    const expenseRows: Transaction[] = [];
    for (const key of monthKeys) {
      const [yearStr, monthStr] = key.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const rows = await computePayrollRows(month, year);
      const totalSalary = rows.reduce((sum, r) => sum + r.totalSalary, 0);
      if (totalSalary <= 0) continue;
      const isCurrentMonth = now.getUTCFullYear() === year && now.getUTCMonth() + 1 === month;
      // Bulan berjalan dianggap akumulasi sampe hari ini, bulan yang udah lewat
      // dianggap "ditutup" di tanggal akhir bulannya.
      const date = isCurrentMonth ? now : new Date(Date.UTC(year, month, 0));
      expenseRows.push({
        id: `gaji-${year}-${month}`,
        date,
        type: 'PENGELUARAN',
        description: `Gaji Karyawan - ${BULAN[month - 1]} ${year}`,
        counterparty: '-',
        reference: null,
        amount: totalSalary,
        status: null,
        source: 'GAJI',
        sourceId: null,
        linkTo: `/sdm?tab=gaji&month=${month}&year=${year}`,
      });
    }

    const transactions = [...incomeRows, ...expenseRows].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    res.json({ data: transactions });
  }),
);

export default router;
