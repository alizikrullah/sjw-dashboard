import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';
import { calculatePpn } from '../lib/tax';

const router = Router();

const invoiceSchema = z.object({
  number: z.string().min(1),
  clientId: z.string().min(1),
  workOrderId: z.string().optional().nullable(),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  amount: z.number(),
  status: z.enum(['DRAFT', 'TERKIRIM', 'LUNAS', 'JATUH_TEMPO']).optional(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { status, clientId } = req.query as Record<string, string | undefined>;
    const invoices = await prisma.invoice.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(clientId ? { clientId } : {}),
      },
      include: {
        client: { select: { id: true, name: true } },
        workOrder: { select: { id: true, code: true, title: true } },
      },
      orderBy: { issueDate: 'desc' },
    });
    res.json({ data: invoices });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findUnique({
      where: { id: req.params.id },
      include: { client: true, workOrder: true },
    });
    if (!invoice) throw new ApiError(404, 'Invoice tidak ditemukan');
    res.json({ data: invoice });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('KEUANGAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = invoiceSchema.parse(req.body);
    const invoice = await prisma.invoice.create({ data: { ...body, ppnAmount: calculatePpn(body.amount) } });
    res.status(201).json({ data: invoice });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('KEUANGAN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = invoiceSchema.partial().parse(req.body);
    const data = { ...body, ...(body.amount !== undefined ? { ppnAmount: calculatePpn(body.amount) } : {}) };
    const invoice = await prisma.invoice.update({ where: { id: req.params.id }, data });
    res.json({ data: invoice });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('KEUANGAN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.invoice.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
