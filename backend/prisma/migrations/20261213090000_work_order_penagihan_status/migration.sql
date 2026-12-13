-- Tambah status baru "PENAGIHAN" (billing/invoicing stage) di antara
-- BERJALAN dan SELESAI -- WO yang udah dikerjain tapi lagi proses tagihan
-- ke client, sebelum beneran "Selesai" penuh.
ALTER TYPE "WorkOrderStatus" ADD VALUE IF NOT EXISTS 'PENAGIHAN' BEFORE 'SELESAI';
