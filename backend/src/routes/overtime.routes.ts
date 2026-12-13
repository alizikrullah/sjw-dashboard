import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';
import { computeOvertimeConversion } from '../lib/overtime';
import { RATE_PER_HOUR } from '../lib/payroll';

const router = Router();

const overtimeSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().min(1), // 'YYYY-MM-DD'
  isRestDay: z.boolean().optional(),
  jamMulai: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam HH:MM'),
  jamSelesai: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam HH:MM'),
  notes: z.string().optional().nullable(),
});

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

router.get(
  '/',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const overtimes = await prisma.overtime.findMany({
      orderBy: { date: 'desc' },
      include: { employee: { select: { id: true, name: true, position: true } } },
    });
    res.json({ data: overtimes });
  }),
);

router.post(
  '/',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = overtimeSchema.parse(req.body);
    const { totalHours, convertedHours } = computeOvertimeConversion(body.jamMulai, body.jamSelesai, body.isRestDay ?? false);
    if (totalHours <= 0) throw new ApiError(400, 'Jam selesai harus setelah jam mulai (dan ga boleh 0 jam lembur)');
    try {
      const overtime = await prisma.overtime.create({
        data: {
          employeeId: body.employeeId,
          date: parseDateOnly(body.date),
          isRestDay: body.isRestDay ?? false,
          jamMulai: body.jamMulai,
          jamSelesai: body.jamSelesai,
          convertedHours,
          amount: Math.round(convertedHours * RATE_PER_HOUR),
          notes: body.notes || null,
        },
        include: { employee: { select: { id: true, name: true, position: true } } },
      });
      res.status(201).json({ data: overtime });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'P2002') {
        throw new ApiError(409, 'Karyawan ini udah ada data lembur di tanggal itu -- edit yang udah ada aja.');
      }
      throw err;
    }
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = overtimeSchema.partial().parse(req.body);
    const current = await prisma.overtime.findUnique({ where: { id: req.params.id } });
    if (!current) throw new ApiError(404, 'Data lembur tidak ditemukan');

    const jamMulai = body.jamMulai ?? current.jamMulai;
    const jamSelesai = body.jamSelesai ?? current.jamSelesai;
    const isRestDay = body.isRestDay ?? current.isRestDay;
    const { totalHours, convertedHours } = computeOvertimeConversion(jamMulai, jamSelesai, isRestDay);
    if (totalHours <= 0) throw new ApiError(400, 'Jam selesai harus setelah jam mulai (dan ga boleh 0 jam lembur)');

    const overtime = await prisma.overtime.update({
      where: { id: req.params.id },
      data: {
        employeeId: body.employeeId ?? current.employeeId,
        date: body.date ? parseDateOnly(body.date) : current.date,
        isRestDay,
        jamMulai,
        jamSelesai,
        convertedHours,
        amount: Math.round(convertedHours * RATE_PER_HOUR),
        notes: body.notes !== undefined ? body.notes || null : current.notes,
      },
      include: { employee: { select: { id: true, name: true, position: true } } },
    }).catch((err: unknown) => {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'P2002') {
        throw new ApiError(409, 'Karyawan ini udah ada data lembur di tanggal itu -- edit yang udah ada aja.');
      }
      throw err;
    });
    res.json({ data: overtime });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('SDM', 'FULL'),
  asyncHandler(async (req, res) => {
    const found = await prisma.overtime.findUnique({ where: { id: req.params.id } });
    if (!found) throw new ApiError(404, 'Data lembur tidak ditemukan');
    await prisma.overtime.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
