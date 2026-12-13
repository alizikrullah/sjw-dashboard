-- Tambah kolom ppnAmount di invoices -- pajak PPN dihitung & dibekukan saat
-- invoice dibuat (lihat komentar di schema.prisma), bukan field yang dihitung
-- ulang on-the-fly.
ALTER TABLE "invoices" ADD COLUMN "ppnAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
