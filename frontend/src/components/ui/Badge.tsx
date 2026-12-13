import type { ReactNode } from 'react';
import clsx from 'clsx';

const VARIANT_CLASSES: Record<string, string> = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  danger: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  info: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

const STATUS_VARIANT: Record<string, keyof typeof VARIANT_CLASSES> = {
  BERJALAN: 'info',
  PENAGIHAN: 'warning',
  SELESAI: 'success',
  TERTUNDA: 'danger',
  BELUM_MULAI: 'neutral',
  LUNAS: 'success',
  TERKIRIM: 'info',
  JATUH_TEMPO: 'danger',
  DRAFT: 'neutral',
  TERSEDIA: 'success',
  MENIPIS: 'warning',
  DIPAKAI: 'info',
  MAINTENANCE: 'warning',
  VALID: 'success',
  PERLU_PERPANJANGAN: 'warning',
  EXPIRED: 'danger',
  ACTIVE: 'success',
  INACTIVE: 'neutral',
  HADIR: 'success',
  IZIN: 'info',
  SAKIT: 'warning',
  MASUK: 'success',
  KELUAR: 'info',
};

const LABEL: Record<string, string> = {
  BERJALAN: 'Berjalan',
  PENAGIHAN: 'Penagihan',
  SELESAI: 'Selesai',
  TERTUNDA: 'Tertunda',
  BELUM_MULAI: 'Belum Mulai',
  LUNAS: 'Lunas',
  TERKIRIM: 'Terkirim',
  JATUH_TEMPO: 'Jatuh Tempo',
  DRAFT: 'Draft',
  TERSEDIA: 'Tersedia',
  MENIPIS: 'Menipis',
  DIPAKAI: 'Dipakai',
  MAINTENANCE: 'Maintenance',
  VALID: 'Valid',
  PERLU_PERPANJANGAN: 'Perlu Perpanjangan',
  EXPIRED: 'Expired',
  ACTIVE: 'Aktif',
  INACTIVE: 'Nonaktif',
  PROYEK: 'Proyek',
  WORKSHOP: 'Workshop',
  ON_SITE: 'On-Site',
  HADIR: 'Hadir',
  IZIN: 'Izin',
  SAKIT: 'Sakit',
  MASUK: 'Masuk',
  KELUAR: 'Keluar',
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_VARIANT[status] ?? 'neutral';
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        VARIANT_CLASSES[variant],
      )}
    >
      {LABEL[status] ?? status}
    </span>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: ReactNode;
  variant?: keyof typeof VARIANT_CLASSES;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        VARIANT_CLASSES[variant],
      )}
    >
      {children}
    </span>
  );
}
