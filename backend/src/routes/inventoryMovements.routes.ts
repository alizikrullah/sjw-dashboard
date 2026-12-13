import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

const movementSchema = z.object({
  inventoryItemId: z.string().min(1),
  type: z.enum(['MASUK', 'KELUAR']),
  quantity: z.number().positive(),
  date: z.string().min(1),
  personName: z.string().min(1),
  pricePerUnit: z.number().nonnegative().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.get(
  '/',
  requireAuth,
  requirePermission('INVENTARIS', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { inventoryItemId, type } = req.query as Record<string, string | undefined>;
    const movements = await prisma.inventoryMovement.findMany({
      where: {
        ...(inventoryItemId ? { inventoryItemId } : {}),
        ...(type ? { type: type as never } : {}),
      },
      include: { inventoryItem: { select: { id: true, name: true, unit: true } } },
      orderBy: { date: 'desc' },
    });
    res.json({ data: movements });
  }),
);

// Dipake form "Tambah Riwayat" -- hitung & simpan quantityBefore/After +
// update stok item dalam SATU transaksi biar selalu konsisten (ga ada race
// antara catetan riwayat sama angka stok aktual).
router.post(
  '/',
  requireAuth,
  requirePermission('INVENTARIS', 'FULL'),
  asyncHandler(async (req, res) => {
    const body = movementSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id: body.inventoryItemId } });
      if (!item) throw new ApiError(404, 'Item inventaris tidak ditemukan');

      const quantityBefore = Number(item.quantity);
      const delta = body.type === 'MASUK' ? body.quantity : -body.quantity;
      const quantityAfter = quantityBefore + delta;
      if (quantityAfter < 0) {
        throw new ApiError(400, `Stok tidak cukup. Stok saat ini ${quantityBefore} ${item.unit}, mau dikeluarkan ${body.quantity} ${item.unit}.`);
      }

      // Harga cuma relevan buat MASUK (itu yang jadi dasar sync Pengeluaran
      // Keuangan). KELUAR selalu null harganya -- duitnya udah kepake pas beli.
      const pricePerUnit = body.type === 'MASUK' ? body.pricePerUnit ?? null : null;
      const totalCost = pricePerUnit != null ? pricePerUnit * body.quantity : null;

      const movement = await tx.inventoryMovement.create({
        data: {
          inventoryItemId: body.inventoryItemId,
          type: body.type,
          quantity: body.quantity,
          quantityBefore,
          quantityAfter,
          date: new Date(body.date),
          personName: body.personName,
          pricePerUnit,
          totalCost,
          notes: body.notes || null,
        },
        include: { inventoryItem: { select: { id: true, name: true, unit: true } } },
      });

      await tx.inventoryItem.update({ where: { id: body.inventoryItemId }, data: { quantity: quantityAfter } });

      return movement;
    });

    res.status(201).json({ data: result });
  }),
);

export default router;
