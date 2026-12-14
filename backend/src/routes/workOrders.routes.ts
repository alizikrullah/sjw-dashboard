import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';
import { buildWorkOrderDocx, buildWorkOrderPdf } from '../lib/workOrderDocument';
import { calculatePpn } from '../lib/tax';

const router = Router();

const workOrderSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  type: z.enum(['PROYEK', 'MAINTENANCE']),
  clientId: z.string().min(1),
  location: z.enum(['WORKSHOP', 'ON_SITE']),
  siteDetail: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  startDate: z.coerce.date(),
  targetDate: z.coerce.date().optional().nullable(),
  nextDueDate: z.coerce.date().optional().nullable(),
  progressPct: z.number().min(0).max(100).optional(),
  status: z.enum(['BELUM_MULAI', 'BERJALAN', 'PENAGIHAN', 'SELESAI', 'TERTUNDA']).optional(),
  contractValue: z.number().optional().nullable(),
  clientPicName: z.string().optional().nullable(),
  sjwPicName: z.string().optional().nullable(),
});

// Status yang nandain pekerjaan beneran mulai dikerjain -> titik konsumsi stock part.
// PENAGIHAN diikutin juga buat jaga-jaga WO yang loncat langsung dari Belum Mulai
// ke Penagihan tanpa pernah eksplisit "Berjalan" dulu.
const EXECUTION_STATUSES = new Set(['BERJALAN', 'PENAGIHAN', 'SELESAI']);

// Nomor invoice format "INV-{tahun}-{urut 3 digit}", urutan dihitung dari invoice
// ber-prefix sama di tahun yang sama (skip invoice historis "INV-{tahun}-H..").
async function generateNextInvoiceNumber(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], year: number) {
  const prefix = `INV-${year}-`;
  const existing = await tx.invoice.findMany({
    where: { number: { startsWith: prefix } },
    select: { number: true },
  });
  let maxSeq = 0;
  for (const inv of existing) {
    const suffix = inv.number.slice(prefix.length);
    if (/^\d+$/.test(suffix)) maxSeq = Math.max(maxSeq, Number(suffix));
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

// Kode WO auto-generate, DIBEDAIN per tipe: Proyek "WO-PRJ-{tahun}-{urut}",
// Man Power "WO-MP-{tahun}-{urut}" -- counter independen per tipe per tahun,
// pola samain kayak generateNextInvoiceNumber di atas.
function workOrderCodePrefix(type: string): string {
  return type === 'MAINTENANCE' ? 'MP' : 'PRJ';
}

async function generateNextWorkOrderCode(type: string, year: number): Promise<string> {
  const prefix = `WO-${workOrderCodePrefix(type)}-${year}-`;
  const existing = await prisma.workOrder.findMany({
    where: { code: { startsWith: prefix } },
    select: { code: true },
  });
  let maxSeq = 0;
  for (const wo of existing) {
    const suffix = wo.code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) maxSeq = Math.max(maxSeq, Number(suffix));
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

router.get(
  '/next-code',
  requireAuth,
  requirePermission('PEKERJAAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const type = req.query.type === 'MAINTENANCE' ? 'MAINTENANCE' : 'PROYEK';
    const code = await generateNextWorkOrderCode(type, new Date().getFullYear());
    res.json({ data: { code } });
  }),
);

router.get(
  '/',
  requireAuth,
  requirePermission('PEKERJAAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { status, type, clientId } = req.query as Record<string, string | undefined>;
    const workOrders = await prisma.workOrder.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(type ? { type: type as never } : {}),
        ...(clientId ? { clientId } : {}),
      },
      include: {
        client: { select: { id: true, name: true } },
        assignments: { include: { employee: { select: { id: true, name: true, position: true } } } },
      },
      orderBy: { startDate: 'desc' },
    });
    res.json({ data: workOrders });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('PEKERJAAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const workOrder = await prisma.workOrder.findUnique({
      where: { id: req.params.id },
      include: {
        client: true,
        assignments: { include: { employee: true } },
        tasks: { orderBy: { sortOrder: 'asc' } },
        parts: { include: { inventoryItem: true }, orderBy: { createdAt: 'asc' } },
        invoices: true,
        createdBy: { select: { id: true, name: true } },
      },
    });
    if (!workOrder) throw new ApiError(404, 'Work order tidak ditemukan');
    res.json({ data: workOrder });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req: AuthRequest, res) => {
    const body = workOrderSchema.parse(req.body);
    const workOrder = await prisma.workOrder.create({ data: { ...body, createdById: req.user!.sub } });
    res.status(201).json({ data: workOrder });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = workOrderSchema.partial().parse(req.body);
    const existing = await prisma.workOrder.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new ApiError(404, 'Work order tidak ditemukan');

    const enteringExecution = !!body.status && EXECUTION_STATUSES.has(body.status) && !EXECUTION_STATUSES.has(existing.status);
    // WO baru pertama kali masuk tahap Penagihan -> auto-bikin draft invoice
    // (dana tertahan) biar Finance ga perlu inget-inget bikin manual. Masih
    // status DRAFT, Finance tetep yang isi/cek nomor+jatuh tempo final sebelum
    // dikirim -- bukan langsung jadi tagihan resmi otomatis.
    const enteringPenagihan = body.status === 'PENAGIHAN' && existing.status !== 'PENAGIHAN';

    const workOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.workOrder.update({ where: { id: req.params.id }, data: body });

      // Begitu WO pertama kali masuk status eksekusi (Berjalan/Penagihan/Selesai),
      // part yang masih reserved (belum consumed) dikonsumsi beneran: stock fisik
      // berkurang, reserved dilepas bareng -- sekali jalan per WO, idempotent
      // lewat flag consumed.
      if (enteringExecution) {
        const pendingParts = await tx.workOrderPart.findMany({
          where: { workOrderId: req.params.id, consumed: false, inventoryItemId: { not: null } },
        });
        for (const part of pendingParts) {
          await tx.inventoryItem.update({
            where: { id: part.inventoryItemId! },
            data: {
              quantity: { decrement: part.quantityNeeded },
              quantityReserved: { decrement: part.quantityNeeded },
            },
          });
        }
        await tx.workOrderPart.updateMany({
          where: { workOrderId: req.params.id, consumed: false },
          data: { consumed: true },
        });
      }

      if (enteringPenagihan) {
        const alreadyHasInvoice = await tx.invoice.count({ where: { workOrderId: req.params.id } });
        if (alreadyHasInvoice === 0) {
          const now = new Date();
          const dueDate = new Date(now);
          dueDate.setUTCDate(dueDate.getUTCDate() + 30); // default term NET-30, Finance bisa ubah
          const number = await generateNextInvoiceNumber(tx, now.getUTCFullYear());
          const dpp = Number(updated.contractValue ?? 0);
          await tx.invoice.create({
            data: {
              number,
              clientId: updated.clientId,
              workOrderId: updated.id,
              issueDate: now,
              dueDate,
              amount: dpp,
              ppnAmount: calculatePpn(dpp),
              status: 'DRAFT',
            },
          });
        }
      }

      return updated;
    });

    res.json({ data: workOrder });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(async (tx) => {
      // Lepas reservasi stock part yang belum sempet consumed sebelum WO-nya dihapus,
      // biar stock available balik normal (bukan cuma kehapus diem-diem).
      const pendingParts = await tx.workOrderPart.findMany({
        where: { workOrderId: req.params.id, consumed: false, inventoryItemId: { not: null } },
      });
      for (const part of pendingParts) {
        await tx.inventoryItem.update({
          where: { id: part.inventoryItemId! },
          data: { quantityReserved: { decrement: part.quantityNeeded } },
        });
      }
      await tx.workOrder.delete({ where: { id: req.params.id } });
    });
    res.status(204).send();
  }),
);

// ---------- List pekerjaan (task checklist) dalam satu WO ----------

const taskSchema = z.object({
  description: z.string().min(1),
  done: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

router.post(
  '/:id/tasks',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = taskSchema.parse(req.body);
    const task = await prisma.workOrderTask.create({ data: { workOrderId: req.params.id, ...body } });
    res.status(201).json({ data: task });
  }),
);

router.patch(
  '/:id/tasks/:taskId',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = taskSchema.partial().parse(req.body);
    const task = await prisma.workOrderTask.update({ where: { id: req.params.taskId }, data: body });
    res.json({ data: task });
  }),
);

router.delete(
  '/:id/tasks/:taskId',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.workOrderTask.delete({ where: { id: req.params.taskId } });
    res.status(204).send();
  }),
);

// ---------- List part dibutuhkan dalam satu WO ----------

const partSchema = z.object({
  inventoryItemId: z.string().optional().nullable(),
  customName: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  quantityNeeded: z.number().positive(),
}).refine((v) => v.inventoryItemId || v.customName, {
  message: 'Pilih item inventaris atau isi nama part manual',
});

router.post(
  '/:id/parts',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = partSchema.parse(req.body);
    const part = await prisma.$transaction(async (tx) => {
      const created = await tx.workOrderPart.create({ data: { workOrderId: req.params.id, ...body } });
      // Part link ke inventaris nyata -> reserve stock-nya (ngurangin available,
      // tapi stock fisik/quantity belum berubah sampe WO beneran dikerjain).
      if (body.inventoryItemId) {
        await tx.inventoryItem.update({
          where: { id: body.inventoryItemId },
          data: { quantityReserved: { increment: body.quantityNeeded } },
        });
      }
      return created;
    });
    res.status(201).json({ data: part });
  }),
);

router.delete(
  '/:id/parts/:partId',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(async (tx) => {
      const part = await tx.workOrderPart.findUnique({ where: { id: req.params.partId } });
      if (!part) throw new ApiError(404, 'Part tidak ditemukan');
      // Baru lepas reservasi kalau belum consumed -- yang udah consumed artinya
      // stock fisik udah beneran kepake, dihapus dari list ga bikin stock balik.
      if (!part.consumed && part.inventoryItemId) {
        await tx.inventoryItem.update({
          where: { id: part.inventoryItemId },
          data: { quantityReserved: { decrement: part.quantityNeeded } },
        });
      }
      await tx.workOrderPart.delete({ where: { id: req.params.partId } });
    });
    res.status(204).send();
  }),
);

// ---------- Export "Surat Work Order" ----------

async function fetchFullWorkOrder(id: string) {
  const wo = await prisma.workOrder.findUnique({
    where: { id },
    include: {
      client: true,
      tasks: { orderBy: { sortOrder: 'asc' } },
      parts: { include: { inventoryItem: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });
  if (!wo) throw new ApiError(404, 'Work order tidak ditemukan');
  // "Disetujui oleh" = approval internal SJW, dipegang Owner -- ambil namanya
  // dinamis dari data role (bukan hardcode string), biar ikut update kalau
  // suatu saat nama/akun Owner-nya ganti.
  const owner = await prisma.user.findFirst({ where: { role: { key: 'OWNER' } }, select: { name: true } });
  return { wo, approverName: owner?.name ?? null };
}

router.get(
  '/:id/export/docx',
  requireAuth,
  requirePermission('PEKERJAAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { wo, approverName } = await fetchFullWorkOrder(req.params.id);
    const buffer = await buildWorkOrderDocx(wo, approverName);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="SuratWO-${wo.code}.docx"`);
    res.send(buffer);
  }),
);

router.get(
  '/:id/export/pdf',
  requireAuth,
  requirePermission('PEKERJAAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { wo, approverName } = await fetchFullWorkOrder(req.params.id);
    const buffer = await buildWorkOrderPdf(wo, approverName);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="SuratWO-${wo.code}.pdf"`);
    res.send(buffer);
  }),
);

export default router;
