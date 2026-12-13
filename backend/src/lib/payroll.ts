import { prisma } from './prisma';

export function monthRange(month: number, year: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { start, end };
}

// Rate flat sejagad per jam kerja, placeholder sesuai arahan Ali (asumsi gaji
// harian Rp 200.000 dibagi ~8 jam kerja = Rp 25.000/jam) -- belum per-posisi/
// per-karyawan, gampang diubah di satu titik ini kalau nanti mau lebih canggih.
// Dipake juga buat lembur (jam konversi x rate yang sama).
export const RATE_PER_HOUR = 25000;

export function hoursBetween(jamMulai: string | null, jamSelesai: string | null): number {
  if (!jamMulai || !jamSelesai) return 0;
  const [h1, m1] = jamMulai.split(':').map(Number);
  const [h2, m2] = jamSelesai.split(':').map(Number);
  if ([h1, m1, h2, m2].some((n) => Number.isNaN(n))) return 0;
  const diffMinutes = h2 * 60 + m2 - (h1 * 60 + m1);
  return diffMinutes > 0 ? diffMinutes / 60 : 0;
}

export interface PayrollRow {
  employeeId: string;
  employeeName: string;
  position: string;
  totalHours: number;
  regularSalary: number;
  overtimeHours: number;
  overtimeSalary: number;
  totalSalary: number;
}

export async function computePayrollRows(month: number, year: number): Promise<PayrollRow[]> {
  const { start, end } = monthRange(month, year);
  const [employees, attendances, overtimes] = await Promise.all([
    prisma.employee.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, position: true } }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lt: end }, status: 'HADIR' },
      select: { employeeId: true, jamMulai: true, jamSelesai: true },
    }),
    prisma.overtime.findMany({
      where: { date: { gte: start, lt: end } },
      select: { employeeId: true, convertedHours: true, amount: true },
    }),
  ]);

  const hoursByEmployee = new Map<string, number>();
  for (const a of attendances) {
    const hours = hoursBetween(a.jamMulai, a.jamSelesai);
    hoursByEmployee.set(a.employeeId, (hoursByEmployee.get(a.employeeId) ?? 0) + hours);
  }

  const overtimeByEmployee = new Map<string, { hours: number; amount: number }>();
  for (const o of overtimes) {
    const prev = overtimeByEmployee.get(o.employeeId) ?? { hours: 0, amount: 0 };
    overtimeByEmployee.set(o.employeeId, {
      hours: prev.hours + Number(o.convertedHours),
      amount: prev.amount + Number(o.amount),
    });
  }

  return employees
    .map((e) => {
      const totalHours = Math.round((hoursByEmployee.get(e.id) ?? 0) * 100) / 100;
      const regularSalary = Math.round(totalHours * RATE_PER_HOUR);
      const ot = overtimeByEmployee.get(e.id) ?? { hours: 0, amount: 0 };
      const overtimeHours = Math.round(ot.hours * 100) / 100;
      const overtimeSalary = Math.round(ot.amount);
      return {
        employeeId: e.id,
        employeeName: e.name,
        position: e.position,
        totalHours,
        regularSalary,
        overtimeHours,
        overtimeSalary,
        totalSalary: regularSalary + overtimeSalary,
      };
    })
    .filter((r) => r.totalHours > 0 || r.overtimeHours > 0);
}
