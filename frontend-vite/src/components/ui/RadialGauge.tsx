/**
 * Gauge radial (lingkaran progress) — terinspirasi pola "Health Score" dari
 * referensi desain Ali. Dipakai buat metrik yang genuinely pas ditampilin sebagai
 * skor/persentase, misal Skor Kepatuhan Dokumen & Sertifikasi (ISO/SBU) — bukan
 * cuma dekorasi, tapi representasi data yang berarti.
 */
export function RadialGauge({
  value,
  label,
  color = '#2563eb',
  size = 148,
}: {
  value: number;
  label: string;
  color?: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const center = size / 2;

  return (
    <div className="flex flex-col items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={center} cy={center} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={strokeWidth} />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="-mt-[5.5rem] flex flex-col items-center">
        <span className="font-mono text-3xl font-semibold text-slate-900">{clamped}%</span>
      </div>
      <span className="mt-14 inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
        {label}
      </span>
    </div>
  );
}
