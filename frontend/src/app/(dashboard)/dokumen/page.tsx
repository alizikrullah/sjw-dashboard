'use client';

import { useEffect, useMemo, useState } from 'react';
import { FileCheck2, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import type { CompanyDocument, DocumentCategory } from '@/lib/types';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/format';

const CATEGORY_LABEL: Record<DocumentCategory, string> = {
  SERTIFIKAT_ISO: 'Sertifikat ISO',
  SBU: 'SBU',
  KONTRAK: 'Kontrak',
  LAINNYA: 'Lainnya',
};

export default function DokumenPage() {
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<CompanyDocument[]>('/api/documents')
      .then(setDocuments)
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<DocumentCategory, CompanyDocument[]>();
    for (const doc of documents) {
      map.set(doc.category, [...(map.get(doc.category) ?? []), doc]);
    }
    return map;
  }, [documents]);

  const needAttention = documents.filter((d) => d.status !== 'VALID').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Total Dokumen & Sertifikasi" value={String(documents.length)} icon={<FileCheck2 size={18} />} />
        <StatCard
          label="Perlu Perhatian"
          value={String(needAttention)}
          tone={needAttention > 0 ? 'warning' : 'default'}
          icon={<ShieldAlert size={18} />}
        />
      </div>

      {loading && <div className="text-sm text-slate-400">Memuat...</div>}

      {Array.from(grouped.entries()).map(([category, docs]) => (
        <Card key={category}>
          <CardHeader title={CATEGORY_LABEL[category]} subtitle={`${docs.length} dokumen`} />
          <div className="divide-y divide-slate-100 px-5">
            {docs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{doc.title}</p>
                  <p className="text-xs text-slate-400">
                    {doc.issuedBy ?? '-'} · berlaku s.d. {formatDate(doc.expiryDate)}
                  </p>
                </div>
                <StatusBadge status={doc.status} />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
