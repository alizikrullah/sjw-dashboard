import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requireSuperRole } from '../middleware/permission';

const router = Router();

// Cuma Owner/Developer yang boleh liat/atur role & permission matrix-nya.
router.use(requireAuth, requireSuperRole);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const roles = await prisma.role.findMany({
      orderBy: { label: 'asc' },
      include: { permissions: true, _count: { select: { users: true } } },
    });
    res.json({ data: roles });
  }),
);

export default router;
