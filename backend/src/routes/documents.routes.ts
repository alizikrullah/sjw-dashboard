import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';
import { computeDocumentStatus } from '../lib/documentStatus';

const router = Router();

// status SENGAJA ga ada di sini -- dihitung otomatis dari expiryDate (lihat
// lib/documentStatus.ts), bukan field yang diisi manual. Dulu manual, rawan
// lupa diupdate dan bikin Dashboard Compliance Score diam-diam salah.
const documentSchema = z.object({
  title: z.string().min(1),
  category: z.enum(['SERTIFIKAT_ISO', 'SBU', 'KONTRAK', 'LAINNYA']),
  issuedBy: z.string().optional().nullable(),
  issueDate: z.coerce.date().optional().nullable(),
  expiryDate: z.coerce.date().optional().nullable(),
  fileUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

// Timpa status mentah dari DB dengan status hasil hitung LIVE -- biar akurat
// walau ga ada write apapun (transisi VALID -> PERLU_PERPANJANGAN kan murni
// soal waktu jalan, bukan event yang nge-trigger write).
function withComputedStatus<T extends { expiryDate: Date | null }>(doc: T) {
  return { ...doc, status: computeDocumentStatus(doc.expiryDate) };
}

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
    res.json({ data: documents.map(withComputedStatus) });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const document = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (!document) throw new ApiError(404, 'Dokumen tidak ditemukan');
    res.json({ data: withComputedStatus(document) });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = documentSchema.parse(req.body);
    const document = await prisma.companyDocument.create({
      data: { ...body, status: computeDocumentStatus(body.expiryDate ?? null) },
    });
    res.status(201).json({ data: document });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = documentSchema.partial().parse(req.body);
    // expiryDate bisa aja ga dikirim di PATCH ini (cuma update title dll) --
    // ambil nilai yang bakal aktif SETELAH update buat hitung status.
    const current = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (!current) throw new ApiError(404, 'Dokumen tidak ditemukan');
    const effectiveExpiry = body.expiryDate !== undefined ? body.expiryDate : current.expiryDate;
    const document = await prisma.companyDocument.update({
      where: { id: req.params.id },
      data: { ...body, status: computeDocumentStatus(effectiveExpiry) },
    });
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
