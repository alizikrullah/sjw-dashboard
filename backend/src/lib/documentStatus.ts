export type DocumentStatus = 'VALID' | 'PERLU_PERPANJANGAN' | 'EXPIRED';

// Ambang waktu "perlu diperpanjang" -- dokumen ISO/SBU biasanya butuh beberapa
// minggu buat proses perpanjangan, jadi dikasih warning dari 60 hari sebelum
// expired, bukan mepet pas udah expired.
export const EXPIRY_WARNING_DAYS = 60;

// Status DIHITUNG dari expiryDate, BUKAN field yang diisi manual -- biar ga
// ada kondisi "lupa update status" bikin Dashboard Compliance Score diam-diam
// salah. Dokumen tanpa expiryDate (kontrak permanen dll) dianggap valid terus.
export function computeDocumentStatus(expiryDate: Date | string | null): DocumentStatus {
  if (!expiryDate) return 'VALID';
  const expiry = new Date(expiryDate);
  const now = new Date();
  const daysUntilExpiry = (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysUntilExpiry < 0) return 'EXPIRED';
  if (daysUntilExpiry <= EXPIRY_WARNING_DAYS) return 'PERLU_PERPANJANGAN';
  return 'VALID';
}
