import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, HeadingLevel } from 'docx';
import PDFDocument from 'pdfkit';
import type { Prisma } from '@prisma/client';

type WorkOrderFull = Prisma.WorkOrderGetPayload<{
  include: { client: true; tasks: true; parts: { include: { inventoryItem: true } } };
}>;

const COMPANY_NAME = 'PT Sumber Jayatama Wiguna';
const COMPANY_ADDR = 'Karawang, Jawa Barat';

function fmtDate(d: Date | null | undefined): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function typeLabel(t: string): string {
  return t === 'PROYEK' ? 'Proyek' : 'Kontrak Maintenance';
}

function locationLabel(l: string): string {
  return l === 'WORKSHOP' ? 'Workshop' : 'On-Site';
}

function partName(p: WorkOrderFull['parts'][number]): string {
  return p.inventoryItem?.name ?? p.customName ?? '-';
}

// ---------- DOCX ----------

function infoCell(label: string, value: string) {
  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
    children: [new Paragraph({ children: [new TextRun({ text: `${label}: `, bold: true }), new TextRun(value)] })],
  });
}

export async function buildWorkOrderDocx(wo: WorkOrderFull): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: COMPANY_NAME, bold: true, size: 32 })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: COMPANY_ADDR, size: 20 })] }),
          new Paragraph({ text: '' }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: 'SURAT PERINTAH KERJA (WORK ORDER)', bold: true })],
          }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: wo.code, bold: true })] }),
          new Paragraph({ text: '' }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [infoCell('Judul Pekerjaan', wo.title), infoCell('Client', wo.client.name)] }),
              new TableRow({ children: [infoCell('Tipe', typeLabel(wo.type)), infoCell('Lokasi', locationLabel(wo.location) + (wo.siteDetail ? ` - ${wo.siteDetail}` : ''))] }),
              new TableRow({ children: [infoCell('Tanggal Mulai', fmtDate(wo.startDate)), infoCell('Target Selesai', fmtDate(wo.targetDate))] }),
              new TableRow({ children: [infoCell('PIC', wo.picName ?? '-'), infoCell('Diterbitkan', fmtDate(new Date()))] }),
            ],
          }),
          new Paragraph({ text: '' }),

          ...(wo.description ? [new Paragraph({ children: [new TextRun({ text: 'Deskripsi: ', bold: true }), new TextRun(wo.description)] }), new Paragraph({ text: '' })] : []),

          new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Rincian Pekerjaan')] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'No', bold: true })] })] }),
                  new TableCell({ width: { size: 90, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'Uraian Pekerjaan', bold: true })] })] }),
                ],
              }),
              ...(wo.tasks.length > 0
                ? wo.tasks.map(
                    (t, i) =>
                      new TableRow({
                        children: [
                          new TableCell({ children: [new Paragraph(String(i + 1))] }),
                          new TableCell({ children: [new Paragraph(t.description)] }),
                        ],
                      }),
                  )
                : [new TableRow({ children: [new TableCell({ children: [new Paragraph('-')] }), new TableCell({ children: [new Paragraph('Belum ada rincian pekerjaan')] })] })]),
            ],
          }),
          new Paragraph({ text: '' }),

          new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Material / Part Dibutuhkan')] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'No', bold: true })] })] }),
                  new TableCell({ width: { size: 60, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'Nama Part/Material', bold: true })] })] }),
                  new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: 'Jumlah', bold: true })] })] }),
                ],
              }),
              ...(wo.parts.length > 0
                ? wo.parts.map(
                    (p, i) =>
                      new TableRow({
                        children: [
                          new TableCell({ children: [new Paragraph(String(i + 1))] }),
                          new TableCell({ children: [new Paragraph(partName(p))] }),
                          new TableCell({ children: [new Paragraph(`${p.quantityNeeded} ${p.unit ?? ''}`.trim())] }),
                        ],
                      }),
                  )
                : [new TableRow({ children: [new TableCell({ children: [new Paragraph('-')] }), new TableCell({ children: [new Paragraph('Belum ada material')] }), new TableCell({ children: [new Paragraph('-')] })] })]),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: '' }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('Dibuat oleh,')] })] }),
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('Disetujui oleh,')] })] }),
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('Diterima oleh (PIC),')] })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph(''), new Paragraph(''), new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('( ........................ )')] })] }),
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph(''), new Paragraph(''), new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun('( ........................ )')] })] }),
                  new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph(''), new Paragraph(''), new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(`( ${wo.picName ?? '........................'} )`)] })] }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

// ---------- PDF ----------

export async function buildWorkOrderPdf(wo: WorkOrderFull): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).font('Helvetica-Bold').text(COMPANY_NAME, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(COMPANY_ADDR, { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(14).font('Helvetica-Bold').text('SURAT PERINTAH KERJA (WORK ORDER)', { align: 'center' });
    doc.fontSize(11).text(wo.code, { align: 'center' });
    doc.moveDown(1);

    doc.fontSize(10).font('Helvetica');
    const infoRows: [string, string][] = [
      ['Judul Pekerjaan', wo.title],
      ['Client', wo.client.name],
      ['Tipe', typeLabel(wo.type)],
      ['Lokasi', locationLabel(wo.location) + (wo.siteDetail ? ` - ${wo.siteDetail}` : '')],
      ['Tanggal Mulai', fmtDate(wo.startDate)],
      ['Target Selesai', fmtDate(wo.targetDate)],
      ['PIC', wo.picName ?? '-'],
      ['Diterbitkan', fmtDate(new Date())],
    ];
    for (const [label, value] of infoRows) {
      doc.font('Helvetica-Bold').text(`${label}: `, { continued: true }).font('Helvetica').text(value);
    }
    doc.moveDown(0.5);

    if (wo.description) {
      doc.font('Helvetica-Bold').text('Deskripsi: ', { continued: true }).font('Helvetica').text(wo.description);
      doc.moveDown(0.5);
    }

    doc.moveDown(0.5).font('Helvetica-Bold').fontSize(12).text('Rincian Pekerjaan');
    doc.fontSize(10).font('Helvetica');
    if (wo.tasks.length > 0) {
      wo.tasks.forEach((t, i) => doc.text(`${i + 1}. ${t.description}`));
    } else {
      doc.text('Belum ada rincian pekerjaan.');
    }
    doc.moveDown(0.5);

    doc.font('Helvetica-Bold').fontSize(12).text('Material / Part Dibutuhkan');
    doc.fontSize(10).font('Helvetica');
    if (wo.parts.length > 0) {
      wo.parts.forEach((p, i) => doc.text(`${i + 1}. ${partName(p)} - ${p.quantityNeeded} ${p.unit ?? ''}`.trim()));
    } else {
      doc.text('Belum ada material.');
    }

    doc.moveDown(3);
    const colWidth = (doc.page.width - 100) / 3;
    const y = doc.y;
    doc.fontSize(10);
    doc.text('Dibuat oleh,', 50, y, { width: colWidth, align: 'center' });
    doc.text('Disetujui oleh,', 50 + colWidth, y, { width: colWidth, align: 'center' });
    doc.text('Diterima oleh (PIC),', 50 + colWidth * 2, y, { width: colWidth, align: 'center' });
    const y2 = y + 50;
    doc.text('( ........................ )', 50, y2, { width: colWidth, align: 'center' });
    doc.text('( ........................ )', 50 + colWidth, y2, { width: colWidth, align: 'center' });
    doc.text(`( ${wo.picName ?? '........................'} )`, 50 + colWidth * 2, y2, { width: colWidth, align: 'center' });

    doc.end();
  });
}
