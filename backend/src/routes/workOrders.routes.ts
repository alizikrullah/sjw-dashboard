import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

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
  status: z.enum(['BELUM_MULAI', 'BERJALAN', 'SELESAI', 'TERTUNDA']).optional(),
  contractValue: z.number().optional().nullable(),
  picName: z.string().optional().nullable(),
});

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
        materialUsages: { include: { inventoryItem: true } },
        invoices: true,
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
  asyncHandler(async (req, res) => {
    const body = workOrderSchema.parse(req.body);
    const workOrder = await prisma.workOrder.create({ data: body });
    res.status(201).json({ data: workOrder });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = workOrderSchema.partial().parse(req.body);
    const workOrder = await prisma.workOrder.update({ where: { id: req.params.id }, data: body });
    res.json({ data: workOrder });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('PEKERJAAN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.workOrder.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
