import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const documentSchema = z.object({
  title: z.string().min(1),
  category: z.enum(['SERTIFIKAT_ISO', 'SBU', 'KONTRAK', 'LAINNYA']),
  issuedBy: z.string().optional().nullable(),
  issueDate: z.coerce.date().optional().nullable(),
  expiryDate: z.coerce.date().optional().nullable(),
  status: z.enum(['VALID', 'PERLU_PERPANJANGAN', 'EXPIRED']).optional(),
  fileUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('DOKUMEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { category } = req.query as Record<string, string | undefined>;
    const documents = await prisma.companyDocument.findMany({
      where: category ? { category: category as never } : {},
      orderBy: { title: 'asc' },
    });
    res.json({ data: documents });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const document = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (!document) throw new ApiError(404, 'Dokumen tidak ditemukan');
    res.json({ data: document });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = documentSchema.parse(req.body);
    const document = await prisma.companyDocument.create({ data: body });
    res.status(201).json({ data: document });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = documentSchema.partial().parse(req.body);
    const document = await prisma.companyDocument.update({ where: { id: req.params.id }, data: body });
    res.json({ data: document });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.companyDocument.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
