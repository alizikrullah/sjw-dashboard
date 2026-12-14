import { useId } from 'react';

/**
 * Gauge radial (lingkaran progress), terinspirasi pola "Health Score" dari
 * referensi desain Ali. Dipakai buat metrik yang genuinely pas ditampilin sebagai
 * skor/persentase, misal Skor Kepatuhan Dokumen & Sertifikasi (ISO/SBU). Bukan
 * cuma dekorasi, tapi representasi data yang berarti.
 *
 * Stroke gradient (bukan 1 warna flat) -- biar kerasa lebih hidup kayak
 * referensi, tapi tetep 1 keluarga warna (bukan rainbow acak).
 */
export function RadialGauge({
  value,
  label,
  colors = ['#2563eb', '#7c3aed', '#059669'],
  size = 148,
}: {
  value: number;
  label: string;
  colors?: [string, string, string];
  size?: number;
}) {
  const gradientId = useId();
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const center = size / 2;

  return (
    <div className="flex flex-col items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors[0]} />
            <stop offset="50%" stopColor={colors[1]} />
            <stop offset="100%" stopColor={colors[2]} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={strokeWidth} />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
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
