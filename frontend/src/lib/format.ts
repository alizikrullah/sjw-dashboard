export function formatCurrency(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
    num,
  );
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(value),
  );
}

export function formatNumber(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID').format(Number(value ?? 0));
}

/**
 * Tanggal "hari ini" versi LOCAL calendar date (bukan `new Date().toISOString().slice(0,10)`,
 * yang bisa mundur 1 hari pas dini hari di timezone yang lebih maju dari UTC, misal WIB +7
 * jam 00:00-06:59 -- toISOString() ngubah ke UTC dulu, nyebrang ke tanggal kemarin).
 */
export function todayLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
