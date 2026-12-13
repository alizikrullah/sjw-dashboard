import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const contactSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(1),
  position: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
});

// Dipake sama permission module KLIEN -- kontak ini bagian dari data klien,
// bukan modul terpisah.
router.get(
  '/',
  requireAuth,
  requirePermission('KLIEN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const clientId = typeof req.query.clientId === 'string' ? req.query.clientId : undefined;
    const contacts = await prisma.clientContact.findMany({
      where: clientId ? { clientId } : undefined,
      orderBy: { name: 'asc' },
    });
    res.json({ data: contacts });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = contactSchema.parse(req.body);
    const contact = await prisma.clientContact.create({ data: body });
    res.status(201).json({ data: contact });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = contactSchema.omit({ clientId: true }).partial().parse(req.body);
    const contact = await prisma.clientContact.update({ where: { id: req.params.id }, data: body });
    res.json({ data: contact });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('KLIEN', 'FULL'),
  asyncHandler(async (req, res) => {
    const found = await prisma.clientContact.findUnique({ where: { id: req.params.id } });
    if (!found) throw new ApiError(404, 'Kontak tidak ditemukan');
    await prisma.clientContact.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
