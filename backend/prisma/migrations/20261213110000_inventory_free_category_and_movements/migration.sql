-- Kategori inventaris dari enum tetap jadi free-text -- barang gudang riil
-- (Ball Bearing, Baut, Fitting Pneumatik, dst) kategorinya kebanyakan & terus
-- nambah, ga praktis dipaksa ke enum tetap yang butuh migration tiap nambah
-- jenis baru. Isi value lama (BAHAN_BAKU dkk) dikonversi ke label manusiawi.
ALTER TABLE "inventory_items" ALTER COLUMN "category" TYPE TEXT USING ("category"::TEXT);
ALTER TABLE "inventory_items" ADD COLUMN "brand" TEXT;

UPDATE "inventory_items" SET "category" = 'Bahan Baku' WHERE "category" = 'BAHAN_BAKU';
UPDATE "inventory_items" SET "category" = 'Sparepart (WIP)' WHERE "category" = 'SPAREPART_WIP';
UPDATE "inventory_items" SET "category" = 'Mesin & Alat' WHERE "category" = 'MESIN_ALAT';
UPDATE "inventory_items" SET "category" = 'APD / Safety' WHERE "category" = 'APD';

DROP TYPE "InventoryCategory";

-- Riwayat pergerakan stok (terpisah dari WorkOrderPart yang nangani pemakaian
-- part buat WO formal). MASUK = restock/pembelian (ada harga -> sync ke
-- Keuangan sbg Pengeluaran). KELUAR = pengambilan/pemakaian ad-hoc (ga ada
-- harga, cuma log siapa-ambil-apa-kapan, ga nyentuh Keuangan).
CREATE TYPE "InventoryMovementType" AS ENUM ('MASUK', 'KELUAR');

CREATE TABLE "inventory_movements" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "quantityBefore" DECIMAL(12,2) NOT NULL,
    "quantityAfter" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "personName" TEXT NOT NULL,
    "pricePerUnit" DECIMAL(14,2),
    "totalCost" DECIMAL(14,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
