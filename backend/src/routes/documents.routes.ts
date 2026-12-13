import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { Readable } from 'stream';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';
import { computeDocumentStatus } from '../lib/documentStatus';
import { uploadFileToDirectus, deleteFileFromDirectus, fetchFileFromDirectus } from '../lib/directus';

const router = Router();

// Memory storage -- file sertifikat kecil (PDF/gambar beberapa MB), ga perlu
// nyentuh disk server sendiri sama sekali, langsung diteruskan ke Directus.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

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
  // Cuma dipake pas CREATE, buat nampung file yang keupload SEBELUM dokumen
  // ada (lihat POST /upload di bawah) -- PATCH sengaja ga expose ini biar
  // ganti file tetep lewat /:id/upload (yang ngurusin cleanup file lama).
  directusFileId: z.string().optional().nullable(),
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

// Proxy baca file lewat backend sendiri -- Directus admin token ga pernah
// nyampe browser, akses tetep digate requireAuth+requirePermission app ini.
router.get(
  '/:id/file',
  requireAuth,
  requirePermission('DOKUMEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const document = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (!document) throw new ApiError(404, 'Dokumen tidak ditemukan');
    if (!document.directusFileId) throw new ApiError(404, 'Dokumen ini belum ada file yang diupload');
    const { body, contentType, filename } = await fetchFileFromDirectus(document.directusFileId);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    Readable.fromWeb(body as never).pipe(res);
  }),
);

// Upload berdiri sendiri, ga ngait ke dokumen manapun -- dipake pas mode
// CREATE (dokumen belum punya ID). File ID hasilnya ditampung di state form
// frontend, baru beneran ke-link begitu dokumen disimpan (POST / di bawah).
router.post(
  '/upload',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'File tidak ditemukan di request');
    const fileId = await uploadFileToDirectus(req.file.buffer, req.file.originalname, req.file.mimetype);
    res.json({ data: { directusFileId: fileId } });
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

// Upload/ganti file dokumen yang udah ada. Kalau sebelumnya udah punya file,
// yang lama dihapus dari Directus (ganti, bukan numpuk jadi sampah).
router.post(
  '/:id/upload',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'File tidak ditemukan di request');
    const document = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (!document) throw new ApiError(404, 'Dokumen tidak ditemukan');

    const fileId = await uploadFileToDirectus(req.file.buffer, req.file.originalname, req.file.mimetype);
    if (document.directusFileId) await deleteFileFromDirectus(document.directusFileId);

    const updated = await prisma.companyDocument.update({
      where: { id: req.params.id },
      data: { directusFileId: fileId },
    });
    res.json({ data: withComputedStatus(updated) });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('DOKUMEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = documentSchema.omit({ directusFileId: true }).partial().parse(req.body);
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
    const document = await prisma.companyDocument.findUnique({ where: { id: req.params.id } });
    if (document?.directusFileId) await deleteFileFromDirectus(document.directusFileId);
    await prisma.companyDocument.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
