import { env } from '../config/env';

function getDirectusConfig(): { url: string; token: string } {
  if (!env.DIRECTUS_URL || !env.DIRECTUS_TOKEN) {
    throw new Error('Directus belum dikonfigurasi (DIRECTUS_URL / DIRECTUS_TOKEN kosong di .env)');
  }
  return { url: env.DIRECTUS_URL, token: env.DIRECTUS_TOKEN };
}

// Upload buffer ke Directus (/files), balikin file ID (UUID). File DISIMPAN
// di Directus, bukan di disk server sendiri -- liat docs/DIRECTUS.md buat
// alasannya (storage+admin UI udah disediain, ga perlu bikin sendiri).
export async function uploadFileToDirectus(buffer: Buffer, filename: string, mimetype: string): Promise<string> {
  const { url, token } = getDirectusConfig();
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimetype }), filename);

  const res = await fetch(`${url}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upload ke Directus gagal (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { data: { id: string } };
  return json.data.id;
}

// Dipanggil pas dokumen diganti file-nya atau dihapus -- biar file lama ga
// numpuk jadi sampah di Directus. Gagal hapus (file udah ke-hapus manual dkk)
// SENGAJA ga nge-throw, itu bukan alasan buat gagalin operasi utama.
export async function deleteFileFromDirectus(fileId: string): Promise<void> {
  const { url, token } = getDirectusConfig();
  try {
    await fetch(`${url}/files/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // best-effort, diem aja kalau gagal
  }
}

// Proxy baca file -- dipanggil server-to-server pakai admin token, token-nya
// SENGAJA ga pernah nyampe browser (endpoint backend yang expose ini harus
// tetep lewat requireAuth+requirePermission sendiri, bukan Directus token
// ditaro di URL yang diakses langsung dari frontend).
export async function fetchFileFromDirectus(fileId: string): Promise<{ body: ReadableStream; contentType: string; filename: string }> {
  const { url, token } = getDirectusConfig();
  const res = await fetch(`${url}/assets/${fileId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok || !res.body) {
    throw new Error(`File tidak ditemukan di Directus (HTTP ${res.status})`);
  }
  const contentType = res.headers.get('content-type') ?? 'application/octet-stream';
  const disposition = res.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] ?? fileId;
  return { body: res.body, contentType, filename };
}
