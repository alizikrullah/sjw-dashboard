import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const clientSchema = z.object({
  name: z.string().min(1),
  industry: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  contactName: z.string().optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  contactEmail: z.string().email().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  notes: z.string().optional().nullable(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('KLIEN', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const clients = await prisma.client.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { workOrders: true, invoices: true } } },
    });
    res.json({ data: clients });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('KLIEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const client = await prisma.client.findUnique({
      where: { id: req.params.id },
      include: { workOrders: true, invoices: true },
    });
    if (!client) throw new ApiError(404, 'Client tidak ditemukan');
    res.json({ data: client });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = clientSchema.parse(req.body);
    const client = await prisma.client.create({ data: body });
    res.status(201).json({ data: client });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = clientSchema.partial().parse(req.body);
    const client = await prisma.client.update({ where: { id: req.params.id }, data: body });
    res.json({ data: client });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.client.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
