-- Lembur, terpisah dari Attendance. Lihat komentar model Overtime di
-- schema.prisma buat detail formula konversi jam.
CREATE TABLE "overtimes" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "isRestDay" BOOLEAN NOT NULL DEFAULT false,
    "jamMulai" TEXT NOT NULL,
    "jamSelesai" TEXT NOT NULL,
    "convertedHours" DECIMAL(6,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "overtimes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "overtimes_employeeId_date_key" ON "overtimes"("employeeId", "date");

ALTER TABLE "overtimes" ADD CONSTRAINT "overtimes_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
