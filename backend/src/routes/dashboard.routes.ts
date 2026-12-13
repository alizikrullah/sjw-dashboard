import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth, type AuthRequest } from '../middleware/auth';

const router = Router();

router.get(
  '/summary',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const perms = req.user!.permissions;
    const canSee = (m: keyof typeof perms) => req.user!.isSuperRole || perms[m] !== 'NONE';

    const [activeWorkOrders, allWorkOrders, invoices, activeEmployees, inventoryLow, documents, allDocuments] =
      await Promise.all([
        prisma.workOrder.count({ where: { status: 'BERJALAN' } }),
        prisma.workOrder.findMany({ select: { status: true, type: true, contractValue: true } }),
        prisma.invoice.findMany({ select: { amount: true, ppnAmount: true, status: true, issueDate: true } }),
        prisma.employee.count({ where: { active: true } }),
        prisma.inventoryItem.count({ where: { status: 'MENIPIS' } }),
        prisma.companyDocument.findMany({
          where: { status: { in: ['PERLU_PERPANJANGAN', 'EXPIRED'] } },
          select: { id: true, title: true, status: true, expiryDate: true },
        }),
        prisma.companyDocument.findMany({ select: { status: true } }),
      ]);

    const activeContractValue = allWorkOrders
      .filter((w) => w.status === 'BERJALAN')
      .reduce((sum, w) => sum + Number(w.contractValue ?? 0), 0);

    const outstandingInvoiceTotal = invoices
      .filter((i) => i.status !== 'LUNAS')
      .reduce((sum, i) => sum + Number(i.amount) + Number(i.ppnAmount), 0);

    const statusBreakdown = allWorkOrders.reduce<Record<string, number>>((acc, w) => {
      acc[w.status] = (acc[w.status] ?? 0) + 1;
      return acc;
    }, {});

    const typeBreakdown = allWorkOrders.reduce<Record<string, number>>((acc, w) => {
      acc[w.type] = (acc[w.type] ?? 0) + 1;
      return acc;
    }, {});

    // Revenue bulanan dari invoice LUNAS, 6 bulan terakhir
    const monthly: Record<string, number> = {};
    for (const inv of invoices) {
      if (inv.status !== 'LUNAS') continue;
      const key = inv.issueDate.toISOString().slice(0, 7); // YYYY-MM
      monthly[key] = (monthly[key] ?? 0) + Number(inv.amount) + Number(inv.ppnAmount);
    }
    const revenueTrend = Object.entries(monthly)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, total]) => ({ month, total }));

    // Skor kepatuhan dokumen & sertifikasi (% dokumen berstatus VALID dari semua dokumen)
    const documentComplianceScore =
      allDocuments.length === 0
        ? 100
        : Math.round((allDocuments.filter((d) => d.status === 'VALID').length / allDocuments.length) * 100);

    // Widget di-gate sesuai modul sumbernya -- role yang ga punya akses modul itu
    // ga dikirimin datanya sama sekali (bukan cuma disembunyiin di UI).
    res.json({
      data: {
        ...(canSee('PEKERJAAN')
          ? {
              activeWorkOrders,
              statusBreakdown,
              typeBreakdown,
            }
          : {}),
        ...(canSee('KEUANGAN')
          ? {
              activeContractValue,
              outstandingInvoiceTotal,
              revenueTrend,
            }
          : {}),
        ...(canSee('SDM') ? { activeEmployees } : {}),
        ...(canSee('INVENTARIS') ? { inventoryLowCount: inventoryLow } : {}),
        ...(canSee('DOKUMEN')
          ? {
              documentsNeedAttention: documents,
              documentComplianceScore,
            }
          : {}),
      },
    });
  }),
);

export default router;
