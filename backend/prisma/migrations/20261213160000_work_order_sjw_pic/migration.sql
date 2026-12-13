-- Tambah PIC internal SJW, cuma relevan buat WorkOrder.type = PROYEK.
ALTER TABLE "work_orders" ADD COLUMN "sjwPicName" TEXT;
