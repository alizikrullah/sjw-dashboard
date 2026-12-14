# SJW Dashboard - Backend API
#
# Base directory di Coolify WAJIB diarahkan ke /backend. Repo ini monorepo
# (backend + frontend berdiri sendiri, tidak ada package.json di akar repo),
# jadi build dari akar repo tidak akan menemukan apa pun untuk dipasang.

FROM node:20-slim

# node:20-slim (Debian) ga include OpenSSL - Prisma query engine butuh ini
# buat deteksi versi libssl yang bener. Tanpa ini Prisma jalan pake fallback
# "openssl-1.1.x" nebak-nebak (ada warning tiap start, berpotensi salah versi
# di base image lain). Dipasang sebelum apa pun biar nempel di cache layer.
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Manifest disalin lebih dulu, terpisah dari kode. Selama package.json dan
# lockfile tidak berubah, lapisan npm ci diambil dari cache dan deploy
# berikutnya melewati seluruh pemasangan dependency.
COPY package*.json ./

# npm ci, bukan npm install: versi dikunci persis seperti lockfile.
#
# --include=dev WAJIB. Coolify menyuntikkan NODE_ENV=production sebagai
# variabel BUILD-TIME, jauh sebelum baris ENV di bawah dijalankan. Tanpa
# flag ini npm melewati devDependencies - typescript & prisma CLI tidak
# ikut terpasang, build gagal "tsc: not found" / "prisma: not found".
RUN npm ci --include=dev

COPY . .

# Generate Prisma Client SEBELUM tsc build. Kode TypeScript meng-import tipe
# dari @prisma/client yang baru benar-benar ada setelah langkah generate ini;
# build akan gagal duluan kalau urutannya dibalik.
RUN npx prisma generate

RUN npm run build

# Baru disetel SESUDAH build & generate, sama seperti pola backend lain -
# ini mengaktifkan jalur production di runtime tanpa mengganggu langkah build.
ENV NODE_ENV=production

# Port sesungguhnya dibaca dari env PORT (default 4000 di .env.example).
EXPOSE 4000

# migrate deploy dulu baru start server, dirangkai lewat shell form karena
# dua perintah berurutan. `exec` di depan node WAJIB ada - tanpanya node
# jadi child process dari sh (bukan PID 1), dan SIGTERM dari Coolify saat
# redeploy tidak nyampe ke node sama sekali sehingga graceful shutdown di
# server.ts tidak pernah jalan (request yang sedang diproses bisa terputus).
#
# prisma migrate deploy aman dijalankan berulang setiap start/redeploy -
# cuma menerapkan migration yang belum diterapkan, no-op kalau sudah rata.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/server.js"]
# Auto-deploy via GitHub webhook aktif sejak 13 Des 2026 (lihat: coolify.grivilabs.my.id)
