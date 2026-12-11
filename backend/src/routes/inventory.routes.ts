import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const inventorySchema = z.object({
  name: z.string().min(1),
  category: z.enum(['BAHAN_BAKU', 'SPAREPART_WIP', 'MESIN_ALAT', 'APD']),
  quantity: z.number(),
  unit: z.string().min(1),
  location: z.string().optional().nullable(),
  status: z.enum(['TERSEDIA', 'MENIPIS', 'DIPAKAI', 'MAINTENANCE']).optional(),
  minThreshold: z.number().optional().nullable(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('INVENTARIS', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { category, status } = req.query as Record<string, string | undefined>;
    const items = await prisma.inventoryItem.findMany({
      where: {
        ...(category ? { category: category as never } : {}),
        ...(status ? { status: status as never } : {}),
      },
      orderBy: { name: 'asc' },
    });
    res.json({ data: items });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('INVENTARIS', 'VIEW'),
  asyncHandler(async (req, res) => {
    const item = await prisma.inventoryItem.findUnique({
      where: { id: req.params.id },
      include: { usages: { include: { workOrder: { select: { id: true, code: true, title: true } } } } },
    });
    if (!item) throw new ApiError(404, 'Item inventaris tidak ditemukan');
    res.json({ data: item });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('INVENTARIS', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = inventorySchema.parse(req.body);
    const item = await prisma.inventoryItem.create({ data: body });
    res.status(201).json({ data: item });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('INVENTARIS', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = inventorySchema.partial().parse(req.body);
    const item = await prisma.inventoryItem.update({ where: { id: req.params.id }, data: body });
    res.json({ data: item });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('INVENTARIS', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.inventoryItem.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
