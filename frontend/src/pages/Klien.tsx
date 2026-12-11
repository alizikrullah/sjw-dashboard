import { useEffect, useState } from 'react';
import { Building2, ClipboardList, Receipt, Phone, Mail } from 'lucide-react';
import { api } from '@/lib/api';
import type { ClientCompany } from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export default function KlienPage() {
  const [clients, setClients] = useState<ClientCompany[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<ClientCompany[]>('/api/clients')
      .then(setClients)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-400">Memuat...</div>;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {clients.map((client) => (
        <Card key={client.id} className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Building2 size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{client.name}</p>
                <p className="text-xs text-slate-500">{client.industry ?? '-'}</p>
              </div>
            </div>
            <Badge variant={client.status === 'ACTIVE' ? 'success' : 'neutral'}>
              {client.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
            </Badge>
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-slate-500">
            {client.contactPhone && (
              <div className="flex items-center gap-2">
                <Phone size={12} /> {client.contactPhone}
              </div>
            )}
            {client.contactEmail && (
              <div className="flex items-center gap-2">
                <Mail size={12} /> {client.contactEmail}
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 font-mono">
              <ClipboardList size={14} />
              {client._count?.workOrders ?? 0} pekerjaan
            </div>
            <div className="flex items-center gap-1.5 font-mono">
              <Receipt size={14} />
              {client._count?.invoices ?? 0} invoice
            </div>
          </div>

          {client.notes && <p className="mt-3 text-xs text-slate-400">{client.notes}</p>}
        </Card>
      ))}
    </div>
  );
}
