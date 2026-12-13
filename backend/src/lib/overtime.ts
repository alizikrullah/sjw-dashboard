// Translasi 1:1 dari formula excel "simulasi OT.xlsx" (Asahimas/SJW), udah
// diverifikasi cocok 100% sama data asli (lihat chat history). Niru persis
// aturan lembur Indonesia PP 35/2021:
//   Hari kerja biasa : jam lembur ke-1 x1.5, jam ke-2 dst x2
//   Hari libur/weekend (isRestDay) : jam ke-1 s.d. 7 x2, jam ke-8 x3, jam
//                                     ke-9 dst x4
// Ada juga pengurangan kecil tiap kelipatan ±4 jam kerja (kebiasaan
// operasional Asahimas/SJW buat itung istirahat di tengah lembur panjang,
// BUKAN dari aturan resmi) -- dipertahanin sesuai file aslinya biar angka
// konsisten sama yang udah biasa dipake Asahimas.

export interface OvertimeConversion {
  totalHours: number;
  convertedHours: number;
}

function toDecimalHour(time: string): number {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h + m / 60;
}

export function computeOvertimeConversion(jamMulai: string, jamSelesai: string, isRestDay: boolean): OvertimeConversion {
  const start = toDecimalHour(jamMulai);
  const end = toDecimalHour(jamSelesai);
  let g = end - start;
  if (g === 0) return { totalHours: 0, convertedHours: 0 };
  if (g < 0) g += 24; // lembur lewat tengah malam

  let h = 0; // jam ke-1 (hari kerja biasa doang), x1.5
  let i = 0; // jam ke-2 dst (hari kerja) ATAU jam ke-1 s.d. 7 (hari libur), x2
  let j = 0; // jam ke-8 (hari libur doang), x3
  let k = 0; // jam ke-9 dst (hari libur doang), x4

  if (!isRestDay) {
    h = 1;
    const deduction = g < 4 ? 1 : g < 8 ? 1.5 : g < 12 ? 2 : 2.5;
    i = Math.max(0, g - deduction);
  } else {
    i = g < 4 ? g : g < 8 ? g - 0.5 : 7;
    j = g > 8 ? 1 : 0;
    if (g >= 9) {
      if (g < 12) k = g - 9;
      else if (g === 12) k = g - 9.5;
      else if (g < 16) k = g - 9.5;
      else if (g === 16) k = g - 10;
      else if (g <= 20) k = g - 10.5;
      else if (g < 24) k = g - 10.5;
    }
  }

  const convertedHours = h * 1.5 + i * 2 + j * 3 + k * 4;
  return {
    totalHours: Math.round(g * 100) / 100,
    convertedHours: Math.round(convertedHours * 100) / 100,
  };
}
