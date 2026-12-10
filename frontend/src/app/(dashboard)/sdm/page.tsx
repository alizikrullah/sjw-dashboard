'use client';

import { useEffect, useState } from 'react';
import { Users, ShieldCheck, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import type { Employee } from '@/lib/types';
import { StatCard } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/format';

export default function SdmPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Employee[]>('/api/employees')
      .then(setEmployees)
      .finally(() => setLoading(false));
  }, []);

  const active = employees.filter((e) => e.active).length;
  const k3Certified = employees.filter((e) => e.k3Certified).length;
  const expiringSoon = employees.filter(
    (e) => e.k3ExpiryDate && new Date(e.k3ExpiryDate).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000,
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Tenaga Kerja Aktif" value={String(active)} icon={<Users size={18} />} />
        <StatCard label="Bersertifikat K3" value={String(k3Certified)} icon={<ShieldCheck size={18} />} />
        <StatCard
          label="Sertifikasi Segera Expire"
          value={String(expiringSoon)}
          tone={expiringSoon > 0 ? 'warning' : 'default'}
          icon={<ShieldAlert size={18} />}
        />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="px-5 py-3 font-medium">Posisi</th>
                <th className="px-5 py-3 font-medium">Departemen</th>
                <th className="px-5 py-3 font-medium">Skill</th>
                <th className="px-5 py-3 font-medium">K3</th>
                <th className="px-5 py-3 font-medium">Expiry K3</th>
                <th className="px-5 py-3 font-medium">Ditugaskan</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    Memuat...
                  </td>
                </tr>
              )}
              {employees.map((emp) => (
                <tr key={emp.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{emp.name}</td>
                  <td className="px-5 py-3 text-slate-600">{emp.position}</td>
                  <td className="px-5 py-3 text-slate-500">{emp.department ?? '-'}</td>
                  <td className="px-5 py-3 text-xs text-slate-400">{emp.skills ?? '-'}</td>
                  <td className="px-5 py-3">
                    {emp.k3Certified ? (
                      <Badge variant="success">Tersertifikasi</Badge>
                    ) : (
                      <Badge variant="neutral">-</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{formatDate(emp.k3ExpiryDate)}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {emp.assignments?.map((a) => a.workOrder.code).join(', ') || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
