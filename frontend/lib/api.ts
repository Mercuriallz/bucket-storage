/**
 * Klien API untuk backend NestJS.
 * Alamat backend diatur lewat variabel lingkungan NEXT_PUBLIC_API_URL.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

export interface Bucket {
  name: string;
  description: string;
  createdAt: string;
  fileCount: number;
  folderCount: number;
  totalSize: number;
  public: boolean;
}

export interface Folder {
  name: string;
  path: string;
}

export interface StoredFile {
  name: string;
  path: string;
  bucket: string;
  size: number;
  mimeType: string;
  updatedAt: string;
  url: string;
}

export interface ListResult {
  bucket: string;
  path: string;
  folders: Folder[];
  files: StoredFile[];
}

export interface SearchResult {
  query: string;
  bucket: string | null;
  type: string | null;
  total: number;
  results: StoredFile[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new Error(`Tidak dapat terhubung ke server (${API_URL}). Pastikan backend sudah berjalan.`);
  }
  if (!res.ok) {
    let msg = `Terjadi kesalahan (${res.status})`;
    try {
      const body = await res.json();
      msg = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? msg;
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const q = encodeURIComponent;

export const api = {
  health: () => request<{ status: string; driver: string }>('/health'),

  listBuckets: () => request<Bucket[]>('/buckets'),
  createBucket: (name: string, description: string) => request<Bucket>('/buckets', json({ name, description })),
  deleteBucket: (name: string) => request<void>(`/buckets/${q(name)}`, { method: 'DELETE' }),

  list: (bucket: string, path = '') => request<ListResult>(`/buckets/${q(bucket)}/objects?path=${q(path)}`),
  createFolder: (bucket: string, path: string) => request<Folder>(`/buckets/${q(bucket)}/folders`, json({ path })),
  deleteFolder: (bucket: string, path: string) =>
    request<void>(`/buckets/${q(bucket)}/folders?path=${q(path)}`, { method: 'DELETE' }),
  deleteFile: (bucket: string, path: string) =>
    request<void>(`/buckets/${q(bucket)}/files?path=${q(path)}`, { method: 'DELETE' }),

  search: (query: string, bucket?: string, type?: string) =>
    request<SearchResult>(
      `/search?q=${q(query)}${bucket ? `&bucket=${q(bucket)}` : ''}${type ? `&type=${q(type)}` : ''}`,
    ),

  /** Unggah file dengan progress (XMLHttpRequest dipakai karena fetch belum mendukung upload progress). */
  upload(bucket: string, folder: string, files: File[], onProgress?: (pct: number) => void) {
    return new Promise<StoredFile[]>((resolve, reject) => {
      const fd = new FormData();
      fd.append('path', folder);
      files.forEach((f) => fd.append('files', f));
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}/api/buckets/${q(bucket)}/upload`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => {
        let body: any = null;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else reject(new Error(body?.message ?? `Upload gagal (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Upload gagal: tidak dapat terhubung ke server.'));
      xhr.send(fd);
    });
  },
};

/** URL lengkap untuk membuka file (URL publik Supabase atau endpoint download backend). */
export function fileUrl(f: StoredFile, download = false) {
  const base = f.url.startsWith('http') ? f.url : `${API_URL}${f.url}`;
  if (!download) return base;
  if (f.url.startsWith('http')) return `${base}?download=`;
  return `${base}&dl=1`;
}

export function formatBytes(n: number) {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), u.length - 1);
  return `${(n / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
}

export function formatDate(iso: string) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Lima bucket wajib sesuai soal UAS, dipakai sebagai pilihan cepat saat membuat bucket. */
export const BUCKET_PRESETS = [
  { name: 'bucket-akademik', description: 'Penyimpanan data mahasiswa' },
  { name: 'bucket-dosen', description: 'Penyimpanan data dosen' },
  { name: 'bucket-materi', description: 'Penyimpanan materi perkuliahan' },
  { name: 'bucket-administrasi', description: 'Dokumen administrasi' },
  { name: 'bucket-arsip', description: 'Penyimpanan arsip akademik' },
];

/** Saran struktur folder per bucket. */
export const FOLDER_SUGGESTIONS: Record<string, string[]> = {
  'bucket-akademik': ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'],
  'bucket-dosen': ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
  'bucket-materi': ['Modul_Kuliah', 'Slide_Presentasi', 'Tugas_Praktikum'],
  'bucket-administrasi': ['Surat_Keputusan', 'Surat_Edaran', 'Formulir'],
  'bucket-arsip': ['Arsip_2024', 'Arsip_2025', 'Arsip_2026'],
};
