import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { FileItem, STORAGE_DRIVER, StorageDriver } from './storage.types';
import {
  MAX_FILE_SIZE,
  mimeFromName,
  normalizeFilePath,
  normalizeFolderPath,
  sanitizeFileName,
  validateBucketName,
} from './storage.utils';

export type FileWithUrl = FileItem & { url: string };

@Injectable()
export class StorageService {
  constructor(@Inject(STORAGE_DRIVER) private readonly driver: StorageDriver) {}

  get driverName() {
    return this.driver.driverName;
  }

  /** URL untuk membuka/mengunduh file: URL publik Supabase atau endpoint download backend. */
  private withUrl(f: FileItem): FileWithUrl {
    const pub = this.driver.getPublicUrl(f.bucket, f.path);
    const url =
      pub ?? `/api/buckets/${encodeURIComponent(f.bucket)}/download?path=${encodeURIComponent(f.path)}`;
    return { ...f, url };
  }

  // ---------- Bucket ----------
  listBuckets() {
    return this.driver.listBuckets();
  }

  createBucket(name: string, description?: string) {
    const n = validateBucketName(name);
    return this.driver.createBucket(n, (description ?? '').trim().slice(0, 200));
  }

  deleteBucket(name: string) {
    return this.driver.deleteBucket(validateBucketName(name));
  }

  // ---------- Folder & isi ----------
  async list(bucket: string, p?: string) {
    const res = await this.driver.list(validateBucketName(bucket), normalizeFolderPath(p));
    return { ...res, files: res.files.map((f) => this.withUrl(f)) };
  }

  createFolder(bucket: string, p: string) {
    const folder = normalizeFolderPath(p);
    if (!folder) throw new BadRequestException('Nama folder wajib diisi.');
    return this.driver.createFolder(validateBucketName(bucket), folder);
  }

  deleteFolder(bucket: string, p: string) {
    const folder = normalizeFolderPath(p);
    if (!folder) throw new BadRequestException('Path folder wajib diisi.');
    return this.driver.deleteFolder(validateBucketName(bucket), folder);
  }

  // ---------- File ----------
  async upload(bucket: string, folder: string | undefined, files: Express.Multer.File[]) {
    if (!files || files.length === 0) throw new BadRequestException('Tidak ada file yang diunggah.');
    const b = validateBucketName(bucket);
    const f = normalizeFolderPath(folder);
    // Validasi semua file dulu, baru unggah (agar tidak ada unggahan setengah jadi).
    const prepared = files.map((file) => {
      const name = sanitizeFileName(file.originalname);
      if (file.size > MAX_FILE_SIZE) throw new BadRequestException(`File "${name}" melebihi batas 10 MB.`);
      return { originalName: name, buffer: file.buffer, mimeType: mimeFromName(name) };
    });
    const uploaded: FileWithUrl[] = [];
    for (const p of prepared) uploaded.push(this.withUrl(await this.driver.uploadFile(b, f, p)));
    return uploaded;
  }

  deleteFile(bucket: string, p: string) {
    return this.driver.deleteFile(validateBucketName(bucket), normalizeFilePath(p));
  }

  publicUrl(bucket: string, p: string) {
    return this.driver.getPublicUrl(validateBucketName(bucket), normalizeFilePath(p));
  }

  readFile(bucket: string, p: string) {
    return this.driver.readFile(validateBucketName(bucket), normalizeFilePath(p));
  }

  // ---------- Pencarian ----------
  /**
   * Mencari file berdasarkan nama (tidak peka huruf besar/kecil).
   * Kata kunci dipecah per spasi; setiap kata harus ada di nama file.
   * Tanda "_" dan "-" pada nama file diperlakukan seperti spasi,
   * sehingga "krs 2024" cocok dengan "KRS_2024_Genap.pdf".
   */
  async search(q: string, bucket?: string, type?: string) {
    const terms = (q ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (terms.length === 0) throw new BadRequestException('Kata kunci pencarian wajib diisi.');

    const buckets = bucket
      ? [validateBucketName(bucket)]
      : (await this.driver.listBuckets()).map((b) => b.name);

    const results: FileWithUrl[] = [];
    for (const b of buckets) {
      const files = await this.driver.listAllFiles(b);
      for (const f of files) {
        const name = f.name.toLowerCase();
        const loose = name.replace(/[_\-.]+/g, ' ');
        const match = terms.every((t) => name.includes(t) || loose.includes(t));
        const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
        const typeOk = !type || ext === type || (type === 'jpg' && ext === 'jpeg');
        if (match && typeOk) results.push(this.withUrl(f));
      }
    }
    results.sort((a, b) => a.name.localeCompare(b.name));
    return { query: q, bucket: bucket ?? null, type: type ?? null, total: results.length, results };
  }
}
