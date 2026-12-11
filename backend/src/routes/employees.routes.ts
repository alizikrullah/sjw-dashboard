import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const employeeSchema = z.object({
  name: z.string().min(1),
  position: z.string().min(1),
  department: z.string().optional().nullable(),
  skills: z.string().optional().nullable(),
  k3Certified: z.boolean().optional(),
  k3ExpiryDate: z.coerce.date().optional().nullable(),
  phone: z.string().optional().nullable(),
  active: z.boolean().optional(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const employees = await prisma.employee.findMany({
      orderBy: { name: 'asc' },
      include: { assignments: { include: { workOrder: { select: { id: true, code: true, title: true } } } } },
    });
    res.json({ data: employees });
  }),
);

router.get(
  '/:id',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (req, res) => {
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
      include: { assignments: { include: { workOrder: true } } },
    });
    if (!employee) throw new ApiError(404, 'Karyawan tidak ditemukan');
    res.json({ data: employee });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = employeeSchema.parse(req.body);
    const employee = await prisma.employee.create({ data: body });
    res.status(201).json({ data: employee });
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = employeeSchema.partial().parse(req.body);
    const employee = await prisma.employee.update({ where: { id: req.params.id }, data: body });
    res.json({ data: employee });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    await prisma.employee.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
