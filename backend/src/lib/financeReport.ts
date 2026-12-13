import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import type { Transaction } from './financeTransactions';
import { BULAN } from './financeTransactions';

const COMPANY_NAME = 'PT Sumber Jayatama Wiguna';
const COMPANY_ADDR = 'Karawang, Jawa Barat';

function fmtDate(d: Date): string {
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtRupiah(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

const TYPE_LABEL: Record<Transaction['type'], string> = { PEMASUKAN: 'Pemasukan', PENGELUARAN: 'Pengeluaran' };
const STATUS_LABEL: Record<string, string> = { DRAFT: 'Draft', TERKIRIM: 'Terkirim', LUNAS: 'Lunas', JATUH_TEMPO: 'Jatuh Tempo' };

interface Summary {
  totalPemasukan: number;
  totalPengeluaran: number;
  labaBersih: number;
  totalPpn: number;
}

function summarize(transactions: Transaction[]): Summary {
  const totalPemasukan = transactions.filter((t) => t.type === 'PEMASUKAN').reduce((s, t) => s + t.amount, 0);
  const totalPengeluaran = transactions.filter((t) => t.type === 'PENGELUARAN').reduce((s, t) => s + t.amount, 0);
  const totalPpn = transactions.reduce((s, t) => s + t.ppnAmount, 0);
  return { totalPemasukan, totalPengeluaran, labaBersih: totalPemasukan - totalPengeluaran, totalPpn };
}

// ---------- PDF ----------

export async function buildFinanceReportPdf(transactions: Transaction[], month: number, year: number): Promise<Buffer> {
  const summary = summarize(transactions);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).font('Helvetica-Bold').text(COMPANY_NAME, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(COMPANY_ADDR, { align: 'center' });
    doc.moveDown(1.2);
    doc.fontSize(14).font('Helvetica-Bold').text('LAPORAN KEUANGAN', { align: 'center' });
    doc.fontSize(11).font('Helvetica').text(`${BULAN[month - 1]} ${year}`, { align: 'center' });
    doc.moveDown(1.2);

    // Ringkasan
    doc.fontSize(10).font('Helvetica');
    const summaryRows: [string, string][] = [
      ['Total Pemasukan', fmtRupiah(summary.totalPemasukan)],
      ['Total Pengeluaran', fmtRupiah(summary.totalPengeluaran)],
      ['Laba / Rugi Bersih', fmtRupiah(summary.labaBersih)],
      ['Total PPN Keluaran', fmtRupiah(summary.totalPpn)],
    ];
    const boxTop = doc.y;
    doc.rect(50, boxTop, doc.page.width - 100, summaryRows.length * 18 + 16).stroke('#cbd5e1');
    doc.y = boxTop + 10;
    for (const [label, value] of summaryRows) {
      const rowY = doc.y;
      doc.font('Helvetica').text(label, 62, rowY);
      doc.font('Helvetica-Bold').text(value, 62, rowY, { width: doc.page.width - 124, align: 'right' });
      doc.y = rowY + 18;
    }
    doc.moveDown(1.5);

    // Tabel transaksi
    const cols = [
      { label: 'Tanggal', x: 50, width: 56 },
      { label: 'Keterangan', x: 110, width: 136 },
      { label: 'Pihak', x: 250, width: 102 },
      { label: 'Tipe', x: 356, width: 58 },
      { label: 'Nominal', x: 418, width: 74, align: 'right' as const },
      { label: 'Status', x: 496, width: 49 },
    ];
    const bottomMargin = doc.page.height - 60;
    const ROW_PADDING = 6;

    function drawHeader() {
      doc.font('Helvetica-Bold').fontSize(9);
      const y = doc.y;
      for (const c of cols) doc.text(c.label, c.x, y, { width: c.width, align: c.align ?? 'left' });
      doc.y = y + 14;
      doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).stroke('#94a3b8');
      doc.y += 6;
      doc.font('Helvetica').fontSize(8.5);
    }

    drawHeader();
    if (transactions.length === 0) {
      doc.text('Tidak ada transaksi di periode ini.', 50, doc.y);
    }
    for (const t of transactions) {
      const cells = [
        fmtDate(t.date),
        t.description,
        t.counterparty,
        TYPE_LABEL[t.type],
        fmtRupiah(t.amount),
        t.status ? (STATUS_LABEL[t.status] ?? t.status) : '-',
      ];
      // Tinggi baris dinamis -- nama client/keterangan panjang bisa wrap ke 2
      // baris, row berikutnya ga boleh numpuk di atasnya.
      const rowHeight = Math.max(...cells.map((text, i) => doc.heightOfString(text, { width: cols[i].width })), 12);

      if (doc.y + rowHeight > bottomMargin) {
        doc.addPage();
        doc.y = 50;
        drawHeader();
      }
      const y = doc.y;
      cells.forEach((text, i) => {
        doc.text(text, cols[i].x, y, { width: cols[i].width, align: cols[i].align ?? 'left' });
      });
      doc.y = y + rowHeight + ROW_PADDING;
    }

    doc.moveDown(1.5);
    doc.fontSize(8).font('Helvetica').fillColor('#64748b').text(`Dibuat otomatis ${fmtDate(new Date())}`, { align: 'right' });

    doc.end();
  });
}

// ---------- Excel ----------

export async function buildFinanceReportExcel(transactions: Transaction[], month: number, year: number): Promise<Buffer> {
  const summary = summarize(transactions);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = COMPANY_NAME;
  workbook.created = new Date();

  const ringkasan = workbook.addWorksheet('Ringkasan');
  ringkasan.columns = [{ width: 28 }, { width: 22 }];
  ringkasan.addRow([COMPANY_NAME]).font = { bold: true, size: 14 };
  ringkasan.addRow([`Laporan Keuangan - ${BULAN[month - 1]} ${year}`]).font = { italic: true };
  ringkasan.addRow([]);
  const summaryEntries: [string, number][] = [
    ['Total Pemasukan', summary.totalPemasukan],
    ['Total Pengeluaran', summary.totalPengeluaran],
    ['Laba / Rugi Bersih', summary.labaBersih],
    ['Total PPN Keluaran', summary.totalPpn],
  ];
  for (const [label, value] of summaryEntries) {
    const row = ringkasan.addRow([label, value]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).numFmt = '"Rp" #,##0';
  }

  const sheet = workbook.addWorksheet('Transaksi');
  sheet.columns = [
    { header: 'Tanggal', key: 'date', width: 14 },
    { header: 'Keterangan', key: 'description', width: 32 },
    { header: 'Pihak', key: 'counterparty', width: 26 },
    { header: 'Tipe', key: 'type', width: 14 },
    { header: 'Nominal', key: 'amount', width: 18 },
    { header: 'PPN', key: 'ppnAmount', width: 16 },
    { header: 'Status', key: 'status', width: 14 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  for (const t of transactions) {
    sheet.addRow({
      date: fmtDate(t.date),
      description: t.description,
      counterparty: t.counterparty,
      type: TYPE_LABEL[t.type],
      amount: t.amount,
      ppnAmount: t.ppnAmount || null,
      status: t.status ? (STATUS_LABEL[t.status] ?? t.status) : '-',
    });
  }
  sheet.getColumn('amount').numFmt = '"Rp" #,##0';
  sheet.getColumn('ppnAmount').numFmt = '"Rp" #,##0';

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
