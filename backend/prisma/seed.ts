import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { calculatePpn } from '../src/lib/tax';

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  console.log('Seeding SJW Dashboard dummy data...');

  // ---------- Bersihin data demo lama biar seed ini bisa dijalanin ulang (idempotent) ----------
  // Urutan hapus ngikutin foreign key (anak dulu baru induk).
  await prisma.workOrderPart.deleteMany({});
  await prisma.workOrderTask.deleteMany({});
  await prisma.workOrderAssignment.deleteMany({});
  await prisma.invoice.deleteMany({});
  await prisma.companyDocument.deleteMany({});
  await prisma.workOrder.deleteMany({});
  await prisma.inventoryMovement.deleteMany({});
  await prisma.inventoryItem.deleteMany({});
  await prisma.attendance.deleteMany({});
  await prisma.employee.deleteMany({});
  await prisma.client.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.rolePermission.deleteMany({});
  await prisma.role.deleteMany({});

  // ---------- Roles & permission matrix ----------
  // Owner & Developer: akses sama persis (isSuperRole, bypass semua cek permission),
  // beda cuma di label/tampilan. Admin: full akses 6 modul bisnis tapi ga bisa buka
  // Pengaturan. Staff-* cuma akses modul yang relevan ke kerjaannya.
  const roleDefs = [
    { key: 'OWNER', label: 'Owner', isSuperRole: true, perms: {} },
    { key: 'DEVELOPER', label: 'Developer', isSuperRole: true, perms: {} },
    {
      key: 'ADMIN',
      label: 'Admin',
      isSuperRole: false,
      perms: { PEKERJAAN: 'FULL', KEUANGAN: 'FULL', SDM: 'FULL', INVENTARIS: 'FULL', DOKUMEN: 'FULL', KLIEN: 'FULL' },
    },
    {
      key: 'STAFF_SDM',
      label: 'Staff SDM',
      isSuperRole: false,
      perms: { PEKERJAAN: 'VIEW', SDM: 'FULL' },
    },
    {
      key: 'STAFF_FINANCE',
      label: 'Staff Finance',
      isSuperRole: false,
      perms: { PEKERJAAN: 'VIEW', KEUANGAN: 'FULL', INVENTARIS: 'VIEW', KLIEN: 'VIEW' },
    },
    // Karyawan: akun individual tiap pekerja lapangan, BUKAN modul-based kayak role
    // lain. Semua modul NONE (perms kosong) -- akses mereka cuma via endpoint
    // self-service /api/attendance/me/* yang dicek lewat Employee.userId, bukan
    // lewat requirePermission(module).
    { key: 'KARYAWAN', label: 'Karyawan', isSuperRole: false, perms: {} },
  ] as const;

  const ALL_MODULES = ['PEKERJAAN', 'KEUANGAN', 'SDM', 'INVENTARIS', 'DOKUMEN', 'KLIEN'] as const;
  const roleByKey: Record<string, { id: string }> = {};

  for (const def of roleDefs) {
    const role = await prisma.role.create({
      data: { key: def.key, label: def.label, isSuperRole: def.isSuperRole },
    });
    roleByKey[def.key] = role;

    const perms = def.perms as Partial<Record<(typeof ALL_MODULES)[number], 'VIEW' | 'FULL'>>;
    const level = (module: (typeof ALL_MODULES)[number]) => (def.isSuperRole ? 'FULL' : (perms[module] ?? 'NONE'));

    await prisma.rolePermission.createMany({
      data: ALL_MODULES.map((module) => ({ roleId: role.id, module, level: level(module) })),
    });
  }

  // ---------- Users (akun beneran per orang, bukan 1 admin generik lagi) ----------
  const passwordHash = await bcrypt.hash('Admin123!', 10);
  const userDefs = [
    { name: 'Aliyu', email: 'aliyu@sjw.com', roleKey: 'DEVELOPER' },
    { name: 'Nur Said', email: 'nursaid@sjw.com', roleKey: 'OWNER' },
    { name: 'Ridwan', email: 'ridwan@sjw.com', roleKey: 'ADMIN' },
    { name: 'Ade R', email: 'ade.r@sjw.com', roleKey: 'STAFF_SDM' },
    { name: 'Akbar', email: 'akbar@sjw.com', roleKey: 'STAFF_FINANCE' },
    // Akun test buat karyawan lapangan (self-service absen) -- beda dari Ade R
    // (Staff SDM, ngurus modul SDM) biar ga ketuker fungsinya.
    { name: 'Ade Rahmatullah', email: 'ade.rahmatullah@sjw.com', roleKey: 'KARYAWAN' },
  ];
  for (const u of userDefs) {
    await prisma.user.create({
      data: { name: u.name, email: u.email, passwordHash, roleId: roleByKey[u.roleKey].id },
    });
  }
  // Ridwan (Admin) yang ngurus pembuatan WO sehari-hari -- dipake sbg "dibuat oleh"
  // buat semua WO demo di bawah (user beneran bikin WO baru lewat form, otomatis
  // ke-assign ke diri sendiri; ini cuma buat data seed/demo yang udah ada).
  const ridwan = await prisma.user.findUniqueOrThrow({ where: { email: 'ridwan@sjw.com' } });
  const adeRahmatullahUser = await prisma.user.findUniqueOrThrow({ where: { email: 'ade.rahmatullah@sjw.com' } });

  // ---------- Clients ----------
  // Cuma 1 client real buat demo ini: PT Asahimas Flat Glass Tbk (satu-satunya client yang
  // udah dikonfirmasi beneran dari riset publik). Jangan nambah PT fiktif lain lagi.
  const asahimas = await prisma.client.create({
    data: {
      name: 'PT Asahimas Flat Glass Tbk',
      industry: 'Manufaktur Kaca',
      address: 'Karawang, Jawa Barat',
      contactName: 'Tim Procurement Asahimas',
      contactPhone: '0267-xxxxxxx',
      contactEmail: 'procurement@asahimas.example',
      status: 'ACTIVE',
      notes: 'Client flagship SJW, kontrak maintenance rutin + beberapa proyek sparepart custom.',
    },
  });

  // ---------- Employees ----------
  const [deni, budi, agus, rudi, joko, siti, hendra, ade] = await Promise.all([
    prisma.employee.create({
      data: { name: 'Deni Setiawan', position: 'Welder (SMAW)', department: 'Fabrikasi', skills: 'Las SMAW, Fabrikasi logam', k3Certified: true, k3ExpiryDate: daysFromNow(300), phone: '08xx-0001' },
    }),
    prisma.employee.create({
      data: { name: 'Budi Santoso', position: 'Machinist', department: 'Fabrikasi', skills: 'Bubut, Milling, CNC', k3Certified: true, k3ExpiryDate: daysFromNow(250), phone: '08xx-0002' },
    }),
    prisma.employee.create({
      data: { name: 'Agus Wijaya', position: 'Mechanical Drafter', department: 'Engineering', skills: 'AutoCAD, SolidWorks, gambar teknik', k3Certified: true, k3ExpiryDate: daysFromNow(200), phone: '08xx-0003' },
    }),
    prisma.employee.create({
      data: { name: 'Rudi Hartono', position: 'Electrical Inspector', department: 'Maintenance', skills: 'Inspeksi elektrikal, panel listrik', k3Certified: true, k3ExpiryDate: daysFromNow(180), phone: '08xx-0004' },
    }),
    prisma.employee.create({
      data: { name: 'Joko Prasetyo', position: 'Mechanical Technician', department: 'Maintenance', skills: 'Preventive maintenance mesin produksi', k3Certified: true, k3ExpiryDate: daysFromNow(25), phone: '08xx-0005' },
    }),
    prisma.employee.create({
      data: { name: 'Siti Nurhaliza', position: 'Admin & Finance Staff', department: 'Finance', skills: 'Administrasi, invoicing', k3Certified: false, phone: '08xx-0006' },
    }),
    prisma.employee.create({
      data: { name: 'Hendra Gunawan', position: 'Supervisor Lapangan', department: 'Operasional', skills: 'Koordinasi tim on-site, QC', k3Certified: true, k3ExpiryDate: daysFromNow(220), phone: '08xx-0007' },
    }),
    prisma.employee.create({
      data: { name: 'Ade Rahmatullah', position: 'Teknisi Lapangan', department: 'Operasional', skills: 'Cleaning & maintenance area produksi', k3Certified: true, k3ExpiryDate: daysFromNow(260), phone: '08xx-0008', userId: adeRahmatullahUser.id },
    }),
  ]);

  // ---------- Work Orders ----------
  // Semua work order sekarang di bawah 1 client (Asahimas) sesuai arahan Ali.
  const wo1 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-001',
      title: 'Pembuatan Sparepart Yakigata - Line Produksi 3',
      type: 'PROYEK',
      clientId: asahimas.id,
      location: 'ON_SITE',
      siteDetail: 'Line Produksi 3, Plant Karawang',
      description: 'Fabrikasi & pemasangan ulang mold yakigata sesuai spesifikasi teknis client.',
      startDate: daysAgo(20),
      targetDate: daysFromNow(10),
      progressPct: 65,
      status: 'BERJALAN',
      contractValue: 85000000,
      clientPicName: 'Dedi Kurniawan',
      createdById: ridwan.id,
    },
  });
  const wo2 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-002',
      title: 'Preventive Maintenance Mesin Furnace',
      type: 'MAINTENANCE',
      clientId: asahimas.id,
      location: 'ON_SITE',
      siteDetail: 'Furnace Area, Plant Karawang',
      description: 'Kontrak maintenance rutin bulanan mesin furnace.',
      startDate: daysAgo(90),
      nextDueDate: daysFromNow(15),
      progressPct: 100,
      status: 'BERJALAN',
      contractValue: 25000000,
      clientPicName: 'Bambang Supriyadi',
      createdById: ridwan.id,
    },
  });
  const wo3 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-003',
      title: 'Fabrikasi Tooling Cetakan',
      type: 'PROYEK',
      clientId: asahimas.id,
      location: 'WORKSHOP',
      description: 'Pembuatan tooling cetakan custom di workshop SJW.',
      startDate: daysAgo(60),
      targetDate: daysAgo(5),
      progressPct: 100,
      status: 'SELESAI',
      contractValue: 45000000,
      clientPicName: 'Eko Haryanto',
      createdById: ridwan.id,
    },
  });
  const wo4 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-004',
      title: 'PM Mesin Produksi Line 1 & 2',
      type: 'MAINTENANCE',
      clientId: asahimas.id,
      location: 'ON_SITE',
      siteDetail: 'Line 1 & 2, Plant Karawang',
      startDate: daysAgo(120),
      nextDueDate: daysFromNow(8),
      progressPct: 100,
      status: 'BERJALAN',
      contractValue: 18000000,
      clientPicName: 'Rahmat Hidayat',
      createdById: ridwan.id,
    },
  });
  const wo5 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-005',
      title: 'Pembuatan Sparepart Custom Gearbox',
      type: 'PROYEK',
      clientId: asahimas.id,
      location: 'WORKSHOP',
      description: 'Sparepart gearbox custom, tertunda karena menunggu material impor.',
      startDate: daysAgo(15),
      targetDate: daysFromNow(20),
      progressPct: 30,
      status: 'TERTUNDA',
      contractValue: 32000000,
      clientPicName: 'Siti Rahmawati',
      createdById: ridwan.id,
    },
  });
  const wo6 = await prisma.workOrder.create({
    data: {
      code: 'WO-2026-006',
      title: 'Maintenance Rutin Kompresor',
      type: 'MAINTENANCE',
      clientId: asahimas.id,
      location: 'ON_SITE',
      startDate: daysFromNow(5),
      nextDueDate: daysFromNow(35),
      progressPct: 0,
      status: 'BELUM_MULAI',
      contractValue: 12000000,
      clientPicName: 'Wahyu Saputra',
      createdById: ridwan.id,
    },
  });

  await prisma.workOrderAssignment.createMany({
    data: [
      { workOrderId: wo1.id, employeeId: deni.id, roleOnJob: 'Welder' },
      { workOrderId: wo1.id, employeeId: budi.id, roleOnJob: 'Machinist' },
      { workOrderId: wo1.id, employeeId: hendra.id, roleOnJob: 'Supervisor' },
      { workOrderId: wo2.id, employeeId: joko.id, roleOnJob: 'Teknisi PM' },
      { workOrderId: wo3.id, employeeId: budi.id, roleOnJob: 'Machinist' },
      { workOrderId: wo3.id, employeeId: agus.id, roleOnJob: 'Drafter' },
      { workOrderId: wo4.id, employeeId: rudi.id, roleOnJob: 'Electrical Inspector' },
      { workOrderId: wo5.id, employeeId: agus.id, roleOnJob: 'Drafter' },
      { workOrderId: wo6.id, employeeId: joko.id, roleOnJob: 'Teknisi PM' },
    ],
  });

  // ---------- Inventory ----------
  const platBesi = await prisma.inventoryItem.create({
    data: { name: 'Plat Besi SS400 10mm', category: 'Bahan Baku', quantity: 150, unit: 'lembar', location: 'Gudang Workshop', status: 'TERSEDIA', minThreshold: 20 },
  });
  const besiAs = await prisma.inventoryItem.create({
    data: { name: 'Besi As Bubut ST60', category: 'Bahan Baku', quantity: 8, quantityReserved: 12, unit: 'batang', location: 'Gudang Workshop', status: 'MENIPIS', minThreshold: 10 },
  });
  await prisma.inventoryItem.create({
    data: { name: 'Elektroda Las SMAW RB26', category: 'Bahan Baku', quantity: 40, unit: 'kg', location: 'Gudang Workshop', status: 'TERSEDIA', minThreshold: 15 },
  });
  const yakigataMold = await prisma.inventoryItem.create({
    data: { name: 'Sparepart Yakigata Mold (WIP)', category: 'Sparepart (WIP)', quantity: 3, unit: 'unit', location: 'Workshop - Line Fabrikasi', status: 'DIPAKAI' },
  });
  const gearboxWip = await prisma.inventoryItem.create({
    data: { name: 'Gearbox Custom (WIP)', category: 'Sparepart (WIP)', quantity: 1, quantityReserved: 1, unit: 'unit', location: 'Workshop - Line Fabrikasi', status: 'DIPAKAI' },
  });
  await prisma.inventoryItem.create({
    data: { name: 'Mesin Bubut Konvensional', category: 'Mesin & Alat', quantity: 2, unit: 'unit', location: 'Workshop', status: 'TERSEDIA' },
  });
  await prisma.inventoryItem.create({
    data: { name: 'Mesin Milling CNC', category: 'Mesin & Alat', quantity: 1, unit: 'unit', location: 'Workshop', status: 'MAINTENANCE' },
  });
  await prisma.inventoryItem.create({
    data: { name: 'Mesin Las SMAW + Genset', category: 'Mesin & Alat', quantity: 4, unit: 'unit', location: 'Workshop / Site', status: 'DIPAKAI' },
  });
  const helmSafety = await prisma.inventoryItem.create({
    data: { name: 'Helm Safety & APD Set', category: 'APD / Safety', quantity: 25, quantityReserved: 5, unit: 'set', location: 'Gudang APD', status: 'TERSEDIA', minThreshold: 10 },
  });
  await prisma.inventoryItem.create({
    data: { name: 'Safety Harness', category: 'APD / Safety', quantity: 6, unit: 'unit', location: 'Gudang APD', status: 'TERSEDIA', minThreshold: 5 },
  });

  // Item kecil (sparepart konsumsi) dari data riil gudang SJW -- dipake buat
  // nunjukin kategori & brand bisa macem-macem, bukan 4 kategori generik doang.
  const bearingNtn6203 = await prisma.inventoryItem.create({
    data: { name: 'Bearing NTN 6203 LLU', category: 'Ball Bearing', brand: 'NTN', quantity: 52, unit: 'pcs', location: 'Gudang - Box 3', status: 'TERSEDIA', minThreshold: 10 },
  });
  const bautHitamM8x50 = await prisma.inventoryItem.create({
    data: { name: 'Baut Hexagonal Hitam M8 x 50', category: 'Baut', quantity: 74, unit: 'pcs', location: 'Gudang - Rak Baut', status: 'TERSEDIA', minThreshold: 20 },
  });
  const fittingSmc6mm = await prisma.inventoryItem.create({
    data: { name: 'Push In to Male 6mm x 1/4"', category: 'Fitting Pneumatik', brand: 'SMC', quantity: 34, unit: 'pcs', location: 'Gudang - Rak Pneumatik', status: 'TERSEDIA', minThreshold: 10 },
  });
  const selenoidSmc = await prisma.inventoryItem.create({
    data: { name: 'Selenoid Valve SMC VF3130-4G1-02', category: 'Pneumatik', brand: 'SMC', quantity: 1, unit: 'pcs', location: 'Gudang - Rak Pneumatik', status: 'MENIPIS', minThreshold: 2 },
  });
  const matabor6mm = await prisma.inventoryItem.create({
    data: { name: 'HSS Dia 6.0 mm', category: 'Mata Bor', brand: 'Nachi', quantity: 5, unit: 'pcs', location: 'Gudang - Rak Alat Potong', status: 'TERSEDIA', minThreshold: 3 },
  });


  // ---------- List part per WO (reserved vs consumed) ----------
  // wo1 & wo3 (udah berjalan/selesai) -> part udah consumed, stock fisik di atas
  // udah net dari pemakaian ini (bukan dikurangi lagi di sini).
  await prisma.workOrderPart.createMany({
    data: [
      { workOrderId: wo1.id, inventoryItemId: platBesi.id, quantityNeeded: 30, unit: 'lembar', consumed: true },
      { workOrderId: wo1.id, inventoryItemId: yakigataMold.id, quantityNeeded: 1, unit: 'unit', consumed: true },
      // wo5 tertunda nunggu material impor -> reserved, belum consumed. besiAs
      // butuh 12 tapi stock cuma 8 (shortfall 4, bakal muncul di list belanja).
      { workOrderId: wo5.id, inventoryItemId: besiAs.id, quantityNeeded: 12, unit: 'batang', consumed: false },
      { workOrderId: wo5.id, inventoryItemId: gearboxWip.id, quantityNeeded: 1, unit: 'unit', consumed: false },
      // wo6 belum mulai -> reserved stock cukup (no shortfall) + 1 part custom
      // yang belum ada di katalog inventaris (ikut muncul di list belanja).
      { workOrderId: wo6.id, inventoryItemId: helmSafety.id, quantityNeeded: 5, unit: 'set', consumed: false },
      { workOrderId: wo6.id, customName: 'Filter Oli Kompresor (belum ada di katalog)', quantityNeeded: 2, unit: 'pcs', consumed: false },
    ],
  });

  // ---------- Riwayat pergerakan stok (contoh Pembelian & Pengambilan) ----------
  // MASUK = restock, ada harga, bakal keitung sbg Pengeluaran di Keuangan.
  await prisma.inventoryMovement.createMany({
    data: [
      {
        inventoryItemId: bearingNtn6203.id,
        type: 'MASUK',
        quantity: 20,
        quantityBefore: 36,
        quantityAfter: 56,
        date: new Date('2026-12-05'),
        personName: 'Toko Bearing Jaya Abadi',
        pricePerUnit: 18000,
        totalCost: 360000,
        notes: 'Restock rutin bulanan',
      },
      {
        inventoryItemId: bautHitamM8x50.id,
        type: 'MASUK',
        quantity: 50,
        quantityBefore: 24,
        quantityAfter: 74,
        date: new Date('2026-12-02'),
        personName: 'Toko Baut Sumber Rezeki',
        pricePerUnit: 800,
        totalCost: 40000,
        notes: null,
      },
      {
        inventoryItemId: fittingSmc6mm.id,
        type: 'MASUK',
        quantity: 10,
        quantityBefore: 24,
        quantityAfter: 34,
        date: new Date('2026-11-28'),
        personName: 'CV Pneumatik Sentosa',
        pricePerUnit: 15000,
        totalCost: 150000,
        notes: null,
      },
      // KELUAR = pengambilan/pemakaian, ga ada harga, ga nyentuh Keuangan.
      {
        inventoryItemId: bearingNtn6203.id,
        type: 'KELUAR',
        quantity: 4,
        quantityBefore: 56,
        quantityAfter: 52,
        date: new Date('2026-12-10'),
        personName: 'Pak Ridwan',
        pricePerUnit: null,
        totalCost: null,
        notes: 'Dipake buat PM mesin Asahimas',
      },
      {
        inventoryItemId: matabor6mm.id,
        type: 'KELUAR',
        quantity: 2,
        quantityBefore: 7,
        quantityAfter: 5,
        date: new Date('2026-12-08'),
        personName: 'Pak Agus',
        pricePerUnit: null,
        totalCost: null,
        notes: null,
      },
      {
        inventoryItemId: selenoidSmc.id,
        type: 'KELUAR',
        quantity: 1,
        quantityBefore: 2,
        quantityAfter: 1,
        date: new Date('2026-12-01'),
        personName: 'Pak Didik',
        pricePerUnit: null,
        totalCost: null,
        notes: '1 rusak, sisa tinggal 1',
      },
    ],
  });

  // ---------- List pekerjaan (task checklist) per WO ----------
  await prisma.workOrderTask.createMany({
    data: [
      { workOrderId: wo1.id, description: 'Fabrikasi rangka dudukan', done: true, sortOrder: 0 },
      { workOrderId: wo1.id, description: 'Las & finishing permukaan', done: true, sortOrder: 1 },
      { workOrderId: wo1.id, description: 'Pasang sparepart Yakigata mold', done: false, sortOrder: 2 },
      { workOrderId: wo1.id, description: 'QC & serah terima ke client', done: false, sortOrder: 3 },
      { workOrderId: wo2.id, description: 'Pembersihan ruang bakar furnace', done: true, sortOrder: 0 },
      { workOrderId: wo2.id, description: 'Cek & kalibrasi sensor suhu', done: true, sortOrder: 1 },
      { workOrderId: wo2.id, description: 'Laporan hasil PM ke client', done: true, sortOrder: 2 },
      { workOrderId: wo6.id, description: 'Cek tekanan oli kompresor', done: false, sortOrder: 0 },
      { workOrderId: wo6.id, description: 'Ganti filter udara', done: false, sortOrder: 1 },
      { workOrderId: wo6.id, description: 'Cek kebocoran selang & fitting', done: false, sortOrder: 2 },
    ],
  });

  // ---------- Absensi (10 hari kerja terakhir, Senin-Jumat) ----------
  // Siti (admin/finance, kerja kantoran) dikecualikan -- absensi+pekerjaan-per-PIC
  // ini konteksnya pekerja lapangan yang ditugasin harian oleh PIC client.
  const fieldEmployees = [deni, budi, agus, rudi, joko, hendra, ade];
  const picPool = ['Pak Agus', 'Pak Akhmad', 'Pak Heru', 'Pak Didik', 'Pak Ferry'];
  const workPool = [
    'Cleaning area produksi & cek kebersihan mesin',
    'Lubrikasi conveyor & cek kekencangan baut',
    'Cek & ganti filter panel listrik',
    'Preventive maintenance motor & bearing',
    'Perbaikan minor jalur pipa & fitting',
    'Pengecekan sensor & kalibrasi alat ukur',
    'Fabrikasi bracket & dudukan komponen',
    'Cat ulang area kerja & perbaikan ringan',
  ];

  function lastWeekdays(n: number): Date[] {
    const days: Date[] = [];
    const d = new Date();
    while (days.length < n) {
      d.setDate(d.getDate() - 1);
      const day = d.getDay(); // 0 = Minggu, 6 = Sabtu
      if (day !== 0 && day !== 6) days.push(new Date(d));
    }
    return days.reverse();
  }

  const workDays = lastWeekdays(10);
  const attendanceRows: {
    employeeId: string;
    date: Date;
    status: 'HADIR' | 'IZIN' | 'SAKIT';
    picName?: string;
    jamMulai?: string;
    jamSelesai?: string;
    pekerjaan?: string;
  }[] = [];
  fieldEmployees.forEach((emp, ei) => {
    workDays.forEach((date, di) => {
      // Pola deterministik (bukan Math.random) biar seed idempotent/reproducible.
      const seed = (ei * 7 + di * 3) % 17;
      const status = seed === 5 ? 'IZIN' : seed === 11 ? 'SAKIT' : 'HADIR';
      const row: (typeof attendanceRows)[number] = { employeeId: emp.id, date, status };
      if (status === 'HADIR') {
        row.picName = picPool[(ei + di) % picPool.length];
        row.jamMulai = '08:00';
        row.jamSelesai = di % 6 === 0 ? '19:00' : '17:00';
        row.pekerjaan = workPool[(ei * 3 + di) % workPool.length];
      }
      attendanceRows.push(row);
    });
  });
  await prisma.attendance.createMany({ data: attendanceRows });

  // ---------- Invoices (termasuk histori buat revenue trend chart) ----------
  // Semua invoice sekarang di bawah client Asahimas juga.
  const invoiceSeed = [
    { number: 'INV-2026-001', clientId: asahimas.id, workOrderId: wo1.id, issueDate: daysAgo(20), dueDate: daysAgo(5), amount: 42500000, status: 'LUNAS' as const },
    { number: 'INV-2026-002', clientId: asahimas.id, workOrderId: wo2.id, issueDate: daysAgo(3), dueDate: daysFromNow(27), amount: 25000000, status: 'TERKIRIM' as const },
    { number: 'INV-2026-003', clientId: asahimas.id, workOrderId: wo3.id, issueDate: daysAgo(10), dueDate: daysAgo(0), amount: 45000000, status: 'LUNAS' as const },
    { number: 'INV-2026-004', clientId: asahimas.id, workOrderId: wo4.id, issueDate: daysAgo(35), dueDate: daysAgo(5), amount: 18000000, status: 'JATUH_TEMPO' as const },
    { number: 'INV-2026-005', clientId: asahimas.id, workOrderId: wo5.id, issueDate: daysAgo(14), dueDate: daysFromNow(16), amount: 9600000, status: 'TERKIRIM' as const },
    // histori bulan lalu buat revenue trend
    { number: 'INV-2026-H06', clientId: asahimas.id, issueDate: daysAgo(55), dueDate: daysAgo(40), amount: 25000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H07', clientId: asahimas.id, issueDate: daysAgo(58), dueDate: daysAgo(43), amount: 18000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H08', clientId: asahimas.id, issueDate: daysAgo(85), dueDate: daysAgo(70), amount: 25000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H09', clientId: asahimas.id, issueDate: daysAgo(95), dueDate: daysAgo(80), amount: 38000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H10', clientId: asahimas.id, issueDate: daysAgo(118), dueDate: daysAgo(103), amount: 25000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H11', clientId: asahimas.id, issueDate: daysAgo(130), dueDate: daysAgo(115), amount: 21000000, status: 'LUNAS' as const },
    { number: 'INV-2026-H12', clientId: asahimas.id, issueDate: daysAgo(148), dueDate: daysAgo(133), amount: 18000000, status: 'LUNAS' as const },
  ];
  await prisma.invoice.createMany({
    data: invoiceSeed.map((inv) => ({ ...inv, ppnAmount: calculatePpn(inv.amount) })),
  });

  // ---------- Company Documents (sertifikasi asli SJW dari riset publik) ----------
  await prisma.companyDocument.createMany({
    data: [
      { title: 'ISO 9001:2015 - Quality Management Systems', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'ISO 14001:2015 - Sistem Manajemen Lingkungan', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'ISO 45001:2018 - Sistem Manajemen K3', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'ISO 22000 - Sistem Manajemen Keamanan Pangan (FSMS)', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'ISO 27001 - Information Security Management', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'ISO 37001 - Sistem Manajemen Anti-Penyuapan', category: 'SERTIFIKAT_ISO', issuedBy: 'Badan Sertifikasi', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'SMK3 PP 50/2012', category: 'LAINNYA', issuedBy: 'Kemnaker', issueDate: daysAgo(400), expiryDate: daysFromNow(330), status: 'VALID' },
      { title: 'SBU BG002 - Konstruksi Gedung Perkantoran', category: 'SBU', issuedBy: 'LPJK / GAPEKNAS', issueDate: daysAgo(500), expiryDate: daysFromNow(60), status: 'PERLU_PERPANJANGAN' },
      { title: 'SBU BG003 - Konstruksi Gedung Industri', category: 'SBU', issuedBy: 'LPJK / GAPEKNAS', issueDate: daysAgo(480), expiryDate: daysFromNow(400), status: 'VALID' },
    ],
  });

  // ref biar ESLint ga komplain unused var kalau ada
  void siti;

  console.log('Seed selesai.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
