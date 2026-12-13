import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/asyncHandler';
import { requireAuth, type AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { ApiError } from '../middleware/errorHandler';

const router = Router();

function parseDateOnly(value: string): Date {
  // Parse 'YYYY-MM-DD' sbg UTC midnight biar konsisten disimpen (kolom @db.Date,
  // ga ada komponen waktu) -- hindari geser hari gara-gara timezone lokal server.
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function monthRange(month: number, year: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { start, end };
}

// Rate flat sejagad per jam kerja, placeholder sesuai arahan Ali (asumsi gaji
// harian Rp 200.000 dibagi ~8 jam kerja = Rp 25.000/jam) -- belum per-posisi/
// per-karyawan, gampang diubah di satu titik ini kalau nanti mau lebih canggih.
const RATE_PER_HOUR = 25000;

function hoursBetween(jamMulai: string | null, jamSelesai: string | null): number {
  if (!jamMulai || !jamSelesai) return 0;
  const [h1, m1] = jamMulai.split(':').map(Number);
  const [h2, m2] = jamSelesai.split(':').map(Number);
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return 0;
  const diffMinutes = h2 * 60 + m2 - (h1 * 60 + m1);
  return diffMinutes > 0 ? diffMinutes / 60 : 0;
}

async function findEmployeeForUser(userId: string) {
  const employee = await prisma.employee.findUnique({ where: { userId } });
  if (!employee) throw new ApiError(404, 'Akun ini belum terhubung ke data karyawan. Minta admin SDM link-in dulu.');
  return employee;
}

const attendanceSchema = z.object({
  date: z.string().optional(), // default hari ini kalau ga dikirim
  status: z.enum(['HADIR', 'IZIN', 'SAKIT']),
  picName: z.string().optional().nullable(),
  jamMulai: z.string().optional().nullable(),
  jamSelesai: z.string().optional().nullable(),
  pekerjaan: z.string().optional().nullable(),
});

// ---------- Self-service (karyawan isi/liat absen sendiri) ----------
// Sengaja TIDAK pake requirePermission(module) -- akses dicek lewat
// Employee.userId yang nunjuk ke akun yang lagi login, bukan permission modul
// (role Karyawan emang NONE di semua modul, by design).

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const employee = await findEmployeeForUser(req.user!.sub);
    const now = new Date();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const year = Number(req.query.year) || now.getUTCFullYear();
    const { start, end } = monthRange(month, year);

    const records = await prisma.attendance.findMany({
      where: { employeeId: employee.id, date: { gte: start, lt: end } },
      orderBy: { date: 'desc' },
    });

    const todayStr = now.toISOString().slice(0, 10);
    const today = records.find((r) => r.date.toISOString().slice(0, 10) === todayStr) ?? null;

    const summary = { hadir: 0, izin: 0, sakit: 0 };
    for (const r of records) {
      if (r.status === 'HADIR') summary.hadir++;
      else if (r.status === 'IZIN') summary.izin++;
      else if (r.status === 'SAKIT') summary.sakit++;
    }

    res.json({
      data: {
        employee: { id: employee.id, name: employee.name, position: employee.position },
        today,
        records,
        summary,
      },
    });
  }),
);

router.post(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const employee = await findEmployeeForUser(req.user!.sub);
    const body = attendanceSchema.parse(req.body);
    const date = parseDateOnly(body.date ?? new Date().toISOString().slice(0, 10));

    const data =
      body.status === 'HADIR'
        ? { status: body.status, picName: body.picName ?? null, jamMulai: body.jamMulai ?? null, jamSelesai: body.jamSelesai ?? null, pekerjaan: body.pekerjaan ?? null }
        : { status: body.status, picName: null, jamMulai: null, jamSelesai: null, pekerjaan: null };

    const record = await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId: employee.id, date } },
      update: data,
      create: { employeeId: employee.id, date, ...data },
    });
    res.json({ data: record });
  }),
);

// ---------- Admin/Owner/Staff-SDM (liat semua karyawan) ----------

router.get(
  '/',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const year = Number(req.query.year) || now.getUTCFullYear();
    const { start, end } = monthRange(month, year);

    const [employees, attendances] = await Promise.all([
      prisma.employee.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, position: true } }),
      prisma.attendance.findMany({
        where: { date: { gte: start, lt: end } },
        select: { employeeId: true, date: true, status: true },
      }),
    ]);

    res.json({ data: { month, year, employees, attendances } });
  }),
);

router.get(
  '/by-pic',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (req, res) => {
    const dateStr = (req.query.date as string) || new Date().toISOString().slice(0, 10);
    const date = parseDateOnly(dateStr);
    const nextDate = new Date(date);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const rows = await prisma.attendance.findMany({
      where: { date: { gte: date, lt: nextDate }, status: 'HADIR', picName: { not: null } },
      include: { employee: { select: { name: true } } },
      orderBy: { employee: { name: 'asc' } },
    });

    const groups = new Map<string, { employeeName: string; jamMulai: string | null; jamSelesai: string | null; pekerjaan: string | null }[]>();
    for (const r of rows) {
      const key = r.picName!;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ employeeName: r.employee.name, jamMulai: r.jamMulai, jamSelesai: r.jamSelesai, pekerjaan: r.pekerjaan });
    }

    const data = Array.from(groups.entries())
      .map(([picName, entries]) => ({ picName, entries }))
      .sort((a, b) => a.picName.localeCompare(b.picName));

    res.json({ data: { date: dateStr, groups: data } });
  }),
);

async function computePayrollRows(month: number, year: number) {
  const { start, end } = monthRange(month, year);
  const [employees, attendances] = await Promise.all([
    prisma.employee.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, position: true } }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lt: end }, status: 'HADIR' },
      select: { employeeId: true, jamMulai: true, jamSelesai: true },
    }),
  ]);

  const hoursByEmployee = new Map<string, number>();
  for (const a of attendances) {
    const hours = hoursBetween(a.jamMulai, a.jamSelesai);
    hoursByEmployee.set(a.employeeId, (hoursByEmployee.get(a.employeeId) ?? 0) + hours);
  }

  return employees
    .map((e) => {
      const totalHours = Math.round((hoursByEmployee.get(e.id) ?? 0) * 100) / 100;
      return { employeeId: e.id, employeeName: e.name, position: e.position, totalHours, totalSalary: Math.round(totalHours * RATE_PER_HOUR) };
    })
    .filter((r) => r.totalHours > 0);
}

router.get(
  '/payroll',
  requireAuth,
  requirePermission('SDM', 'VIEW'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const year = Number(req.query.year) || now.getUTCFullYear();
    const rows = await computePayrollRows(month, year);
    res.json({ data: { month, year, ratePerHour: RATE_PER_HOUR, rows } });
  }),
);

// Dipakai Keuangan buat nampilin Pengeluaran -- cuma total, BUKAN rincian per
// karyawan (itu tetap domain SDM). Gate KEUANGAN:VIEW sengaja beda dari
// /payroll (SDM:VIEW) karena Staff-Finance ga tentu punya akses modul SDM
// tapi tetep perlu liat total gaji buat gambaran keuangan yang utuh.
router.get(
  '/payroll-summary',
  requireAuth,
  requirePermission('KEUANGAN', 'VIEW'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const year = Number(req.query.year) || now.getUTCFullYear();
    const rows = await computePayrollRows(month, year);
    const totalSalary = rows.reduce((sum, r) => sum + r.totalSalary, 0);
    const totalHours = rows.reduce((sum, r) => sum + r.totalHours, 0);
    res.json({ data: { month, year, employeeCount: rows.length, totalHours, totalSalary } });
  }),
);

export default router;
