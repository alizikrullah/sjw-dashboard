import { useMemo } from 'react';
import clsx from 'clsx';

// Palet dipilih dari Tailwind yang udah dipake di app (blue=brand, +beberapa
// aksen baru) biar avatar tiap user kerasa beda tapi tetep senada, bukan
// warna random tiap render -- dihash dari nama biar konsisten tiap login.
const PALETTE = ['#2563eb', '#7c3aed', '#0d9488', '#d97706', '#e11d48', '#4338ca'];

function colorFromName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const SIZE_CLASS = { sm: 'h-8 w-8 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-12 w-12 text-base' };

export function Avatar({ name, size = 'md', className }: { name?: string | null; size?: keyof typeof SIZE_CLASS; className?: string }) {
  const safeName = name?.trim() || 'User';
  const bg = useMemo(() => colorFromName(safeName), [safeName]);
  const initials = useMemo(() => initialsFromName(safeName), [safeName]);

  return (
    <div
      className={clsx('flex shrink-0 items-center justify-center rounded-full font-semibold text-white', SIZE_CLASS[size], className)}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
