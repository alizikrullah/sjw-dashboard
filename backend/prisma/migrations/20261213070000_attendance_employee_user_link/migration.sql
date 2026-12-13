-- Link Employee ke User (1 karyawan = 1 akun login, buat self-service absensi)
ALTER TABLE "employees" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "employees_userId_key" ON "employees"("userId");
ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Absensi harian per karyawan: status Hadir/Izin/Sakit, kalau Hadir diisi
-- PIC + jam kerja + deskripsi pekerjaan (dipake buat 2 laporan: grid absensi
-- bulanan DAN daftar pekerjaan per PIC, sumber data yang sama).
CREATE TYPE "AttendanceStatus" AS ENUM ('HADIR', 'IZIN', 'SAKIT');

CREATE TABLE "attendances" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "picName" TEXT,
    "jamMulai" TEXT,
    "jamSelesai" TEXT,
    "pekerjaan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendances_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "attendances_employeeId_date_key" ON "attendances"("employeeId", "date");
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
