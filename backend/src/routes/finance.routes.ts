import { Router } from 'express';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { getTransactions, BULAN } from '../lib/financeTransactions';
import { buildFinanceReportPdf, buildFinanceReportExcel } from '../lib/financeReport';

const router = Router();

router.get(
  '/transactions',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (_req, res) => {
    const transactions = await getTransactions();
    res.json({ data: transactions });
  }),
);

function resolvePeriod(req: { query: Record<string, unknown> }) {
  const now = new Date();
  const month = Number(req.query.month) || now.getUTCMonth() + 1;
  const year = Number(req.query.year) || now.getUTCFullYear();
  return { month, year };
}

router.get(
  '/report/pdf',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { month, year } = resolvePeriod(req);
    const transactions = await getTransactions(month, year);
    const buffer = await buildFinanceReportPdf(transactions, month, year);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Laporan-Keuangan-${BULAN[month - 1]}-${year}.pdf"`);
    res.send(buffer);
  }),
);

router.get(
  '/report/excel',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const { month, year } = resolvePeriod(req);
    const transactions = await getTransactions(month, year);
    const buffer = await buildFinanceReportExcel(transactions, month, year);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Laporan-Keuangan-${BULAN[month - 1]}-${year}.xlsx"`);
    res.send(buffer);
  }),
);

export default router;
