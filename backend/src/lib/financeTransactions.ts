import { prisma } from './prisma';
import { computePayrollRows } from './payroll';

export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export type Transaction = {
  id: string;
  date: Date;
  type: 'PEMASUKAN' | 'PENGELUARAN';
  description: string;
  counterparty: string;
  reference: string | null;
  amount: number;
  ppnAmount: number;
  status: string | null;
  source: 'INVOICE' | 'GAJI' | 'INVENTORY';
  sourceId: string | null;
  linkTo: string | null;
};

// Satu tabel gabungan Pemasukan (Invoice) + Pengeluaran (Gaji, dari jam kerja
// absen) -- dipakai bareng sama endpoint /transactions (semua periode) dan
// endpoint export laporan (difilter per bulan).
export async function getTransactions(month?: number, year?: number): Promise<Transaction[]> {
  const periodFilter =
    month && year
      ? {
          issueDate: {
            gte: new Date(Date.UTC(year, month - 1, 1)),
            lt: new Date(Date.UTC(year, month, 1)),
          },
        }
      : {};

  const invoices = await prisma.invoice.findMany({
    where: periodFilter,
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
    ppnAmount: Number(inv.ppnAmount),
    status: inv.status,
    source: 'INVOICE',
    sourceId: inv.id,
    // Invoice historis (sebelum modul WO ada) ga ketaut ke WO manapun -> ga ada
    // halaman yang relevan buat di-link, biarin teks biasa.
    linkTo: inv.workOrderId ? `/pekerjaan/${inv.workOrderId}` : null,
  }));

  // Tentuin bulan mana aja yang perlu dicek buat baris Gaji -- kalau request
  // nentuin bulan spesifik (laporan per bulan), cuma itu doang; kalau ngga
  // (tampilan /transactions semua periode), cari semua bulan yang punya absen Hadir.
  let monthsToCheck: { month: number; year: number }[];
  if (month && year) {
    monthsToCheck = [{ month, year }];
  } else {
    const hadirDates = await prisma.attendance.findMany({ where: { status: 'HADIR' }, select: { date: true } });
    const monthKeys = new Set<string>();
    for (const a of hadirDates) monthKeys.add(`${a.date.getUTCFullYear()}-${a.date.getUTCMonth() + 1}`);
    monthsToCheck = Array.from(monthKeys).map((key) => {
      const [y, m] = key.split('-').map(Number);
      return { month: m, year: y };
    });
  }

  const now = new Date();
  const expenseRows: Transaction[] = [];
  for (const { month: m, year: y } of monthsToCheck) {
    const rows = await computePayrollRows(m, y);
    const totalSalary = rows.reduce((sum, r) => sum + r.totalSalary, 0);
    if (totalSalary <= 0) continue;
    const isCurrentMonth = now.getUTCFullYear() === y && now.getUTCMonth() + 1 === m;
    // Bulan berjalan dianggap akumulasi sampe hari ini, bulan yang udah lewat
    // dianggap "ditutup" di tanggal akhir bulannya.
    const date = isCurrentMonth ? now : new Date(Date.UTC(y, m, 0));
    expenseRows.push({
      id: `gaji-${y}-${m}`,
      date,
      type: 'PENGELUARAN',
      description: `Gaji Karyawan - ${BULAN[m - 1]} ${y}`,
      counterparty: '-',
      reference: null,
      amount: totalSalary,
      ppnAmount: 0,
      status: null,
      source: 'GAJI',
      sourceId: null,
      linkTo: `/sdm?tab=gaji&month=${m}&year=${y}`,
    });
  }

  // Pembelian stok (MASUK) yang ada harganya -- KELUAR/pengambilan ga pernah
  // disini, itu cuma catetan pemakaian, duitnya udah kepake pas beli.
  const purchaseMovements = await prisma.inventoryMovement.findMany({
    where: {
      type: 'MASUK',
      totalCost: { not: null },
      ...(month && year
        ? { date: { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) } }
        : {}),
    },
    include: { inventoryItem: { select: { id: true, name: true } } },
  });
  for (const mv of purchaseMovements) {
    expenseRows.push({
      id: `inventory-${mv.id}`,
      date: mv.date,
      type: 'PENGELUARAN',
      description: `Pembelian: ${mv.inventoryItem.name}`,
      counterparty: mv.personName,
      reference: `${Number(mv.quantity)} unit`,
      amount: Number(mv.totalCost),
      ppnAmount: 0,
      status: null,
      source: 'INVENTORY',
      sourceId: mv.id,
      linkTo: `/inventaris?tab=riwayat&itemId=${mv.inventoryItem.id}`,
    });
  }

  return [...incomeRows, ...expenseRows].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
