import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, HeadingLevel } from 'docx';
import PDFDocument from 'pdfkit';
import type { Prisma } from '@prisma/client';

type WorkOrderFull = Prisma.WorkOrderGetPayload<{
  include: { client: true; tasks: true; parts: { include: { inventoryItem: true } }; createdBy: { select: { id: true; name: true } } };
}>;

const COMPANY_NAME = 'PT Sumber Jayatama Wiguna';
const COMPANY_ADDR = 'Karawang, Jawa Barat';
const BLANK_SIGNATURE = '........................';

// Standar surat resmi Indonesia (riset: 1-1.5 spasi, bukan rapat/single-tanpa-leading).
// docx: spacing.line 240=1 spasi, jadi 336 ~ 1.4 spasi. spacing.after dalam twip (1pt=20twip).
const BODY_SPACING = { line: 336, after: 100 };
const SECTION_GAP_BEFORE = { before: 280, after: 120 };
// PDF (pdfkit): ga ada "line spacing" global, jadi tiap baris di-moveDown manual
// senilai 0.5x tinggi baris biar kerasa 1.4-1.5 spasi (bukan 0 kayak sebelumnya).
const PDF_ROW_GAP = 0.5;
const PDF_SECTION_GAP = 1.2;

function fmtDate(d: Date | null | undefined): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function typeLabel(t: string): string {
  return t === 'PROYEK' ? 'Proyek' : 'Man Power';
}

// PROYEK: ada pengelolaan dari SJW (PIC SJW terisi) + client-nya cuma
// "Penanggung Jawab" (bukan PIC operasional). Man Power/Maintenance: ga ada
// PIC SJW, client-nya yang disebut "PIC" (operasional, nerima tenaga kerja).
function clientPicLabel(t: string): string {
  return t === 'PROYEK' ? 'Penanggung Jawab' : 'PIC';
}

function locationLabel(l: string): string {
  return l === 'WORKSHOP' ? 'Workshop' : 'On-Site';
}

const STATUS_LABEL: Record<string, string> = {
  BELUM_MULAI: 'Belum Mulai',
  BERJALAN: 'Berjalan',
  PENAGIHAN: 'Penagihan',
  SELESAI: 'Selesai',
  TERTUNDA: 'Tertunda',
};

function statusLabel(s: string): string {
  return STATUS_LABEL[s] ?? s;
}

function partName(p: WorkOrderFull['parts'][number]): string {
  return p.inventoryItem?.name ?? p.customName ?? '-';
}

// 3 pihak beda di kolom tanda tangan: dibuat (internal SJW, otomatis dari user
// pembuat WO), disetujui (internal SJW, Owner -- approval sebelum WO jalan),
// diterima (PIC pihak client yang nerima/ack pekerjaan).
function signatureNames(wo: WorkOrderFull, approverName: string | null) {
  return {
    dibuat: wo.createdBy?.name ?? null,
    disetujui: approverName,
    diterima: wo.clientPicName ?? null,
  };
}

// ---------- DOCX ----------

function infoCell(label: string, value: string) {
  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
    margins: { top: 60, bottom: 60, left: 0, right: 0 },
    children: [
      new Paragraph({
        spacing: BODY_SPACING,
        children: label ? [new TextRun({ text: `${label}: `, bold: true }), new TextRun(value)] : [],
      }),
    ],
  });
}

function bodyPara(text: string) {
  return new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(text)] });
}

function sectionHeading(text: string) {
  return new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: SECTION_GAP_BEFORE, children: [new TextRun(text)] });
}

function signatureCell(role: string, name: string | null) {
  return new TableCell({
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(role)] }),
      new Paragraph({ spacing: { before: 480 } }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(`( ${name ?? BLANK_SIGNATURE} )`)] }),
    ],
  });
}

export async function buildWorkOrderDocx(wo: WorkOrderFull, approverName: string | null): Promise<Buffer> {
  const sig = signatureNames(wo, approverName);
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: COMPANY_NAME, bold: true, size: 32 })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: COMPANY_ADDR, size: 20 })] }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 80 },
            children: [new TextRun({ text: 'SURAT PERINTAH KERJA (WORK ORDER)', bold: true })],
          }),
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: wo.code, bold: true })] }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [infoCell('Judul Pekerjaan', wo.title), infoCell('Client', wo.client.name)] }),
              new TableRow({ children: [infoCell('Tipe', typeLabel(wo.type)), infoCell('Lokasi', locationLabel(wo.location) + (wo.siteDetail ? ` - ${wo.siteDetail}` : ''))] }),
              new TableRow({ children: [infoCell('Tanggal Mulai', fmtDate(wo.startDate)), infoCell('Target Selesai', fmtDate(wo.targetDate))] }),
              new TableRow({ children: [infoCell(clientPicLabel(wo.type), wo.clientPicName ?? '-'), infoCell('Status', statusLabel(wo.status))] }),
              ...(wo.type === 'PROYEK' ? [new TableRow({ children: [infoCell('PIC SJW', wo.sjwPicName ?? '-'), infoCell('Diterbitkan', fmtDate(new Date()))] })] : [new TableRow({ children: [infoCell('Diterbitkan', fmtDate(new Date())), infoCell('Dibuat oleh', sig.dibuat ?? '-')] })]),
              ...(wo.type === 'PROYEK' ? [new TableRow({ children: [infoCell('Dibuat oleh', sig.dibuat ?? '-'), infoCell('', '')] })] : []),
            ],
          }),

          ...(wo.description ? [sectionHeading('Deskripsi'), bodyPara(wo.description)] : []),

          sectionHeading('Rincian Pekerjaan'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ children: [new TextRun({ text: 'No', bold: true })] })] }),
                  new TableCell({ width: { size: 90, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ children: [new TextRun({ text: 'Uraian Pekerjaan', bold: true })] })] }),
                ],
              }),
              ...(wo.tasks.length > 0
                ? wo.tasks.map(
                    (t, i) =>
                      new TableRow({
                        children: [
                          new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(String(i + 1))] })] }),
                          new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(t.description)] })] }),
                        ],
                      }),
                  )
                : [new TableRow({ children: [new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph('-')] }), new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph('Belum ada rincian pekerjaan')] })] })]),
            ],
          }),

          ...(wo.type === 'PROYEK' || wo.parts.length > 0
            ? [
                sectionHeading('Material / Part Dibutuhkan'),
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    new TableRow({
                      children: [
                        new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ children: [new TextRun({ text: 'No', bold: true })] })] }),
                        new TableCell({ width: { size: 60, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ children: [new TextRun({ text: 'Nama Part/Material', bold: true })] })] }),
                        new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ children: [new TextRun({ text: 'Jumlah', bold: true })] })] }),
                      ],
                    }),
                    ...(wo.parts.length > 0
                      ? wo.parts.map(
                          (p, i) =>
                            new TableRow({
                              children: [
                                new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(String(i + 1))] })] }),
                                new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(partName(p))] })] }),
                                new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph({ spacing: BODY_SPACING, children: [new TextRun(`${p.quantityNeeded} ${p.unit ?? ''}`.trim())] })] }),
                              ],
                            }),
                        )
                      : [new TableRow({ children: [new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph('-')] }), new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph('Belum ada material')] }), new TableCell({ margins: { top: 60, bottom: 60, left: 60, right: 60 }, children: [new Paragraph('-')] })] })]),
                  ],
                }),
              ]
            : []),

          new Paragraph({ spacing: { before: 480 }, text: '' }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
            rows: [
              new TableRow({
                children: [
                  signatureCell('Dibuat oleh,', sig.dibuat),
                  signatureCell('Disetujui oleh,', sig.disetujui),
                  signatureCell('Diterima oleh,', sig.diterima),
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

export async function buildWorkOrderPdf(wo: WorkOrderFull, approverName: string | null): Promise<Buffer> {
  const sig = signatureNames(wo, approverName);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).font('Helvetica-Bold').text(COMPANY_NAME, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(COMPANY_ADDR, { align: 'center' });
    doc.moveDown(PDF_SECTION_GAP);
    doc.fontSize(14).font('Helvetica-Bold').text('SURAT PERINTAH KERJA (WORK ORDER)', { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(11).text(wo.code, { align: 'center' });
    doc.moveDown(PDF_SECTION_GAP);

    doc.fontSize(10).font('Helvetica');
    const infoRows: [string, string][] = [
      ['Judul Pekerjaan', wo.title],
      ['Client', wo.client.name],
      ['Tipe', typeLabel(wo.type)],
      ['Lokasi', locationLabel(wo.location) + (wo.siteDetail ? ` - ${wo.siteDetail}` : '')],
      ['Tanggal Mulai', fmtDate(wo.startDate)],
      ['Target Selesai', fmtDate(wo.targetDate)],
      [clientPicLabel(wo.type), wo.clientPicName ?? '-'],
      ...(wo.type === 'PROYEK' ? ([['PIC SJW', wo.sjwPicName ?? '-']] as [string, string][]) : []),
      ['Status', statusLabel(wo.status)],
      ['Diterbitkan', fmtDate(new Date())],
      ['Dibuat oleh', sig.dibuat ?? '-'],
    ];
    for (const [label, value] of infoRows) {
      doc.text(`${label} : ${value}`, { lineGap: 4 });
      doc.moveDown(PDF_ROW_GAP);
    }
    doc.moveDown(PDF_SECTION_GAP - PDF_ROW_GAP);

    if (wo.description) {
      doc.font('Helvetica-Bold').fontSize(12).text('Deskripsi');
      doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(10).text(wo.description, { lineGap: 4 });
      doc.moveDown(PDF_SECTION_GAP);
    }

    doc.font('Helvetica-Bold').fontSize(12).text('Rincian Pekerjaan');
    doc.moveDown(0.4);
    doc.fontSize(10).font('Helvetica');
    if (wo.tasks.length > 0) {
      wo.tasks.forEach((t) => {
        doc.text(`${t.sortOrder + 1}. ${t.description}`, { lineGap: 4 });
        doc.moveDown(PDF_ROW_GAP);
      });
    } else {
      doc.text('Belum ada rincian pekerjaan.');
      doc.moveDown(PDF_ROW_GAP);
    }
    doc.moveDown(PDF_SECTION_GAP - PDF_ROW_GAP);

    if (wo.type === 'PROYEK' || wo.parts.length > 0) {
      doc.font('Helvetica-Bold').fontSize(12).text('Material / Part Dibutuhkan');
      doc.moveDown(0.4);
      doc.fontSize(10).font('Helvetica');
      if (wo.parts.length > 0) {
        wo.parts.forEach((p, i) => {
          doc.text(`${i + 1}. ${partName(p)} - ${p.quantityNeeded} ${p.unit ?? ''}`.trim(), { lineGap: 4 });
          doc.moveDown(PDF_ROW_GAP);
        });
      } else {
        doc.text('Belum ada material.');
        doc.moveDown(PDF_ROW_GAP);
      }
    }

    doc.moveDown(PDF_SECTION_GAP + 1);
    const colWidth = (doc.page.width - 100) / 3;
    const y = doc.y;
    doc.fontSize(10);
    doc.text('Dibuat oleh,', 50, y, { width: colWidth, align: 'center' });
    doc.text('Disetujui oleh,', 50 + colWidth, y, { width: colWidth, align: 'center' });
    doc.text('Diterima oleh,', 50 + colWidth * 2, y, { width: colWidth, align: 'center' });
    const y2 = y + 55;
    doc.text(`( ${sig.dibuat ?? BLANK_SIGNATURE} )`, 50, y2, { width: colWidth, align: 'center' });
    doc.text(`( ${sig.disetujui ?? BLANK_SIGNATURE} )`, 50 + colWidth, y2, { width: colWidth, align: 'center' });
    doc.text(`( ${sig.diterima ?? BLANK_SIGNATURE} )`, 50 + colWidth * 2, y2, { width: colWidth, align: 'center' });

    doc.end();
  });
}
