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
  category: z.string().min(1),
  brand: z.string().optional().nullable(),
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

// Item yang reserved-nya ngelebihin stock fisik (kurang buat semua WO yang
// butuh) + part freeform yang belum ada di katalog inventaris sama sekali.
// Diletakin SEBELUM /:id biar ga ketangkep jadi param id.
router.get(
  '/shopping-list',
  requireAuth,
  requirePermission('INVENTARIS', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const items = await prisma.inventoryItem.findMany({
      where: { workOrderParts: { some: {} } },
    });
    const shortfallItems = items
      .filter((i) => Number(i.quantityReserved) > Number(i.quantity))
      .map((i) => ({
        type: 'katalog' as const,
        inventoryItemId: i.id,
        name: i.name,
        unit: i.unit,
        shortfall: Number(i.quantityReserved) - Number(i.quantity),
      }));

    const customParts = await prisma.workOrderPart.findMany({
      where: { inventoryItemId: null, consumed: false },
      include: { workOrder: { select: { id: true, code: true, title: true } } },
    });
    const customItems = customParts.map((p) => ({
      type: 'baru' as const,
      workOrderPartId: p.id,
      name: p.customName ?? '(tanpa nama)',
      unit: p.unit,
      shortfall: Number(p.quantityNeeded),
      workOrder: p.workOrder,
    }));

    res.json({ data: [...shortfallItems, ...customItems] });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('INVENTARIS', 'VIEW'),
  asyncHandler(async (req, res) => {
    const item = await prisma.inventoryItem.findUnique({
      where: { id: req.params.id },
      include: { workOrderParts: { include: { workOrder: { select: { id: true, code: true, title: true } } } } },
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
