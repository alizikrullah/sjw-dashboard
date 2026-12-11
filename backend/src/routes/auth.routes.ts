import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { signToken } from '../lib/jwt';
import { buildAuthUser } from '../lib/authUser';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ApiError(401, 'Email atau password salah');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new ApiError(401, 'Email atau password salah');

    const authUser = await buildAuthUser(user.id);
    if (!authUser) throw new ApiError(401, 'Email atau password salah');

    const token = signToken(authUser.jwtPayload);
    res.json({ data: { token, user: authUser.publicUser } });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const authUser = await buildAuthUser(req.user!.sub);
    if (!authUser) throw new ApiError(404, 'User tidak ditemukan');
    res.json({ data: authUser.publicUser });
  }),
);

export default router;
