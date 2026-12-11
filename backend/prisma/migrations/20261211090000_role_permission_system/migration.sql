-- Migration: Role & Permission system (scalable, DB-driven)
-- Ditulis manual (bukan auto-diff dari live DB) karena DB ini di-share sama Directus
-- (70+ tabel sistem Directus) -- auto-diff dari live DB bisa salah nganggep tabel
-- Directus sebagai "extra" dan nyoba DROP. Cuma nyentuh tabel app kita sendiri.

-- 1. Enum baru buat modul & level permission
CREATE TYPE "ModuleKey" AS ENUM ('PEKERJAAN', 'KEUANGAN', 'SDM', 'INVENTARIS', 'DOKUMEN', 'KLIEN');
CREATE TYPE "PermissionLevel" AS ENUM ('NONE', 'VIEW', 'FULL');

-- 2. Tabel roles (dulu cuma enum ADMIN/STAFF, sekarang row di DB biar scalable)
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isSuperRole" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");

-- 3. Tabel role_permissions (matrix: role x modul -> level akses)
CREATE TABLE "role_permissions" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "module" "ModuleKey" NOT NULL,
    "level" "PermissionLevel" NOT NULL DEFAULT 'NONE',

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "role_permissions_roleId_module_key" ON "role_permissions"("roleId", "module");
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Users: ganti kolom enum "role" jadi relasi "roleId" -> roles.id
--    Data lama cuma 1 admin dummy, aman dikosongin -- seed.ts bikin ulang user beneran.
DELETE FROM "users";
ALTER TABLE "users" DROP COLUMN "role";
DROP TYPE "Role";
ALTER TABLE "users" ADD COLUMN "roleId" TEXT NOT NULL;
ALTER TABLE "users" ADD CONSTRAINT "users_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
