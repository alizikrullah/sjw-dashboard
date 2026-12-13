// Tarif PPN Indonesia saat ini. Invoice yang udah dibuat MENYIMPAN ppnAmount
// hasil hitungan, bukan ngitung ulang on-the-fly dari rate ini -- jadi kalau
// tarif berubah di masa depan, invoice lama tetep nunjukkin angka pajak asli
// saat diterbitkan (akurat secara historis/legal).
export const PPN_RATE = 0.11;

export function calculatePpn(dpp: number): number {
  return Math.round(dpp * PPN_RATE);
}
