-- Kolom buat nyimpen ID file yang keupload ke Directus (beda dari fileUrl
-- yang tetep ada buat link manual/eksternal yang diketik user sendiri).
ALTER TABLE "company_documents" ADD COLUMN "directusFileId" TEXT;
