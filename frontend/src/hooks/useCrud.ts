import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/api';

/** Hook generik buat list + create/update/delete satu resource REST. Dipake di semua halaman modul. */
export function useCrud<T extends { id: string }>(basePath: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    return api
      .get<T[]>(basePath)
      .then(setItems)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'Gagal memuat data'))
      .finally(() => setLoading(false));
  }, [basePath]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function create(body: unknown) {
    const created = await api.post<T>(basePath, body);
    await refresh();
    return created;
  }

  async function update(id: string, body: unknown) {
    const updated = await api.patch<T>(`${basePath}/${id}`, body);
    await refresh();
    return updated;
  }

  async function remove(id: string) {
    await api.del(`${basePath}/${id}`);
    await refresh();
  }

  return { items, loading, error, refresh, create, update, remove };
}
