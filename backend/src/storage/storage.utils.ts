import { BadRequestException } from '@nestjs/common';
import * as path from 'path';

/** Ekstensi file yang diizinkan sesuai ketentuan soal: PDF, DOCX, XLSX, JPG. */
export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg'];

export const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/** Nama file penanda folder kosong (konvensi yang sama dengan Supabase Storage). */
export const FOLDER_PLACEHOLDER = '.emptyFolderPlaceholder';
/** File metadata bucket (deskripsi & tanggal dibuat). */
export const BUCKET_META_FILE = '.bucket.json';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export function mimeFromName(name: string): string {
  return MIME_BY_EXT[path.extname(name).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Aturan nama bucket mengikuti aturan bucket Amazon S3 / Google Cloud Storage:
 * 3–63 karakter, huruf kecil, angka, dan tanda hubung; diawali & diakhiri huruf/angka.
 */
export function validateBucketName(name: string): string {
  const n = (name ?? '').trim();
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(n)) {
    throw new BadRequestException(
      'Nama bucket harus 3-63 karakter, hanya huruf kecil, angka, dan tanda hubung (-), serta diawali/diakhiri huruf atau angka.',
    );
  }
  return n;
}

/** Satu segmen nama (folder / file). Tidak boleh mengandung "/" "\" atau ".." */
function cleanSegment(seg: string): string {
  const s = seg.trim();
  if (!s || s === '.' || s === '..') throw new BadRequestException('Nama folder/file tidak valid.');
  if (/[\\:*?"<>|]/.test(s)) {
    throw new BadRequestException(`Nama "${s}" mengandung karakter terlarang (\\ : * ? " < > |).`);
  }
  if (s.startsWith('.')) throw new BadRequestException('Nama tidak boleh diawali titik.');
  return s;
}

/** Menormalkan path folder: "a//b/" -> "a/b", "" -> "" (root). Menolak path traversal. */
export function normalizeFolderPath(p?: string): string {
  if (!p) return '';
  return p
    .split('/')
    .filter((x) => x.length > 0)
    .map(cleanSegment)
    .join('/');
}

/** Menormalkan path file (wajib ada nama file). */
export function normalizeFilePath(p?: string): string {
  const n = normalizeFolderPath(p);
  if (!n) throw new BadRequestException('Path file wajib diisi.');
  return n;
}

/** Membersihkan nama file hasil upload dan memeriksa ekstensinya. */
export function sanitizeFileName(original: string): string {
  // Multer membaca nama file sebagai latin1; ubah ke UTF-8 agar huruf non-ASCII tidak rusak.
  let name = Buffer.from(original, 'latin1').toString('utf8');
  name = path.basename(name.replace(/\\/g, '/')).replace(/[\\:*?"<>|]/g, '_').trim();
  if (!name || name.startsWith('.')) throw new BadRequestException('Nama file tidak valid.');
  const ext = path.extname(name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new BadRequestException(
      `Format "${ext || 'tanpa ekstensi'}" tidak diizinkan. Gunakan PDF, DOCX, XLSX, atau JPG.`,
    );
  }
  return name;
}

export function joinPath(...parts: string[]): string {
  return parts.filter((p) => p && p.length > 0).join('/');
}
