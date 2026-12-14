import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { SelectField, TextField } from '@/components/ui/FormField';
import type { ClientContact } from '@/lib/types';

const CUSTOM_VALUE = '__lainnya__';

interface ClientPicFieldProps {
  label: string;
  clientId: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

// Dropdown PIC/Penanggung Jawab client, isinya diambil dari "Kelola PIC"
// punya client yang lagi dipilih di form WO. Belum pilih client -> dropdown
// disabled (biar ga bingung milih PIC yang ternyata punya client lain).
// Client belum punya PIC terdaftar, atau mau nama di luar daftar -> ada
// opsi "+ Lainnya (ketik manual)" yang munculin input teks biasa.
export function ClientPicField({ label, clientId, value, onChange, required }: ClientPicFieldProps) {
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [manualMode, setManualMode] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const prevClientId = useRef(clientId);

  useEffect(() => {
    api.get<ClientContact[]>('/api/client-contacts').then(setContacts).catch(() => {});
  }, []);

  // Ganti client -> PIC yang kepilih sebelumnya belum tentu valid lagi, reset.
  // Dicek beda dulu biar ga ke-reset pas form baru pertama kali mount (mis.
  // waktu buka modal Edit yang udah ada clientId & PIC terisi dari awal).
  useEffect(() => {
    if (prevClientId.current !== clientId) {
      prevClientId.current = clientId;
      onChangeRef.current('');
      setManualMode(false);
    }
  }, [clientId]);

  const options = useMemo(() => contacts.filter((c) => c.clientId === clientId), [contacts, clientId]);
  const matchesOption = value === '' || options.some((c) => c.name === value);
  const isManual = manualMode || (!matchesOption && value !== '');

  if (!clientId) {
    return (
      <SelectField label={label} required={required} value="" disabled onChange={() => {}}>
        <option value="">Pilih client dulu...</option>
      </SelectField>
    );
  }

  if (isManual) {
    return (
      <div>
        <TextField label={label} required={required} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Ketik nama manual..." />
        {options.length > 0 && (
          <button
            type="button"
            onClick={() => { setManualMode(false); onChange(''); }}
            className="mt-1 text-xs text-blue-600 hover:underline"
          >
            Pilih dari daftar PIC client ini
          </button>
        )}
      </div>
    );
  }

  return (
    <SelectField
      label={label}
      required={required}
      value={value}
      onChange={(e) => {
        if (e.target.value === CUSTOM_VALUE) {
          setManualMode(true);
          onChange('');
        } else {
          onChange(e.target.value);
        }
      }}
    >
      <option value="">Pilih {label}...</option>
      {options.map((c) => (
        <option key={c.id} value={c.name}>
          {c.name}
          {c.position ? ` - ${c.position}` : ''}
        </option>
      ))}
      <option value={CUSTOM_VALUE}>+ Lainnya (ketik manual)</option>
    </SelectField>
  );
}
