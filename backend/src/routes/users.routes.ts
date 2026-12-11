import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requireSuperRole } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

// Semua route di sini cuma buat Owner/Developer (isSuperRole).
router.use(requireAuth, requireSuperRole);

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  roleId: z.string().min(1),
});

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  roleId: z.string().min(1).optional(),
});

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        role: { select: { id: true, key: true, label: true, isSuperRole: true } },
      },
    });
    res.json({ data: users });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = createUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: { name: body.name, email: body.email, passwordHash, roleId: body.roleId },
      select: { id: true, name: true, email: true, role: { select: { id: true, key: true, label: true } } },
    });
    res.status(201).json({ data: user });
  }),
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = updateUserSchema.parse(req.body);
    const { password, ...rest } = body;
    const data: Record<string, unknown> = { ...rest };
    if (password) data.passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, name: true, email: true, role: { select: { id: true, key: true, label: true } } },
    });
    res.json({ data: user });
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const count = await prisma.user.count();
    if (count <= 1) throw new ApiError(400, 'Ga bisa hapus user terakhir');
    await prisma.user.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

export default router;
