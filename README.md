# SJW Dashboard

All-in-one dashboard demo — dibuat buat pitch ke calon client **PT Sumber Jayatama Wiguna (SJW)**, perusahaan jasa manufaktur/machining & maintenance industri (bikin sparepart/tooling + preventive maintenance mesin), client antara lain PT Asahimas Flat Glass Tbk.

Lihat `docs/PLAN.md` buat rencana & progress lengkap.

## Stack
- **Frontend**: Vite + React + TypeScript + Tailwind CSS v4 + React Router — `frontend/`
- **Backend**: Node.js + Express + JWT auth + Prisma ORM — `backend/`
- **Database**: PostgreSQL (self-hosted, provisioned via Coolify)
- **Directus**: DB browser + file storage (opsional, bukan API aplikasi)

## Jalanin lokal

### 1. Backend
```bash
cd backend
cp .env.example .env   # isi DATABASE_URL, JWT_SECRET sesuai env kamu
npm install
npx prisma generate
npx prisma migrate deploy   # atau db push kalau database kosong total
npx tsx prisma/seed.ts      # isi dummy data
npm run dev                 # http://localhost:4000
```

### 2. Frontend
```bash
cd frontend
cp .env.local.example .env.local   # isi VITE_API_URL kalau beda
npm install
npm run dev                 # http://localhost:3000
```

### Login demo
```
email: admin@sjw-dashboard.local
password: Admin123!
```
(Dummy, dummy data — ganti/hapus sebelum ini jadi produk beneran.)

## Catatan arsitektur penting
- Database di-share sama Directus (sama-sama di schema `public`). Kalau mau nambah tabel baru lewat Prisma, **jangan pakai `prisma db push` atau `migrate dev` langsung** di database yang udah ada Directus-nya — keduanya defaultnya mau DROP tabel yang "ga dikenal". Generate migration SQL dulu dari schema (`prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`), apply manual, baru `prisma migrate resolve --applied <nama>`. Detail ada di `docs/PLAN.md`.
- Semua data saat ini dummy/seed, belum ada data client beneran.
- Frontend sempat dibangun pake Next.js, lalu dimigrasi total ke Vite + React Router — alasannya app ini full client-rendered (ga butuh SSR/SEO Next.js), dan Vite jauh lebih simpel buat deploy static ke Cloudflare.

## Deploy
- Frontend → Cloudflare (Ali handle sendiri) — build `npm run build` di `frontend/`, hasil di `frontend/dist/` tinggal upload
- Backend + Database → server internal, provisioning lewat Edith (Coolify)
- Detail lengkap nyusul di `docs/PLAN.md` Phase 4.
