import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as path from 'path';
import {
  BucketInfo,
  FileItem,
  FolderItem,
  ListResult,
  StorageDriver,
  UploadInput,
} from './storage.types';
import {
  BUCKET_META_FILE,
  FOLDER_PLACEHOLDER,
  MAX_FILE_SIZE,
  joinPath,
  mimeFromName,
} from './storage.utils';

interface RawObject {
  path: string;
  name: string;
  size: number;
  mimeType: string;
  updatedAt: string;
}

/**
 * Driver Supabase Storage: setiap bucket aplikasi = satu bucket PUBLIK di Supabase Storage
 * (object storage berbasis S3). Folder adalah prefix path, sama seperti di Amazon S3.
 * Folder kosong ditandai dengan objek ".emptyFolderPlaceholder".
 */
export class SupabaseStorageDriver implements StorageDriver {
  readonly driverName = 'supabase';
  private readonly sb: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.sb = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  }

  private fail(err: { message: string } | null, ctx: string): never {
    throw new InternalServerErrorException(`${ctx}: ${err?.message ?? 'unknown error'}`);
  }

  async bucketExists(name: string): Promise<boolean> {
    const { data, error } = await this.sb.storage.getBucket(name);
    return !error && !!data;
  }

  private async ensureBucket(bucket: string) {
    if (!(await this.bucketExists(bucket))) throw new NotFoundException(`Bucket "${bucket}" tidak ditemukan.`);
  }

  /** Menelusuri seluruh objek di bawah prefix (rekursif), termasuk file tersembunyi. */
  private async walk(bucket: string, prefix: string, files: RawObject[], folders: string[]) {
    let offset = 0;
    const limit = 1000;
    for (;;) {
      const { data, error } = await this.sb.storage
        .from(bucket)
        .list(prefix, { limit, offset, sortBy: { column: 'name', order: 'asc' } });
      if (error) this.fail(error, 'Gagal membaca isi bucket');
      for (const item of data ?? []) {
        const full = joinPath(prefix, item.name);
        if (item.id === null) {
          folders.push(full);
          await this.walk(bucket, full, files, folders);
        } else {
          const meta = (item.metadata ?? {}) as { size?: number; mimetype?: string };
          files.push({
            path: full,
            name: item.name,
            size: meta.size ?? 0,
            mimeType: meta.mimetype ?? mimeFromName(item.name),
            updatedAt: item.updated_at ?? item.created_at ?? new Date().toISOString(),
          });
        }
      }
      if (!data || data.length < limit) break;
      offset += limit;
    }
  }

  private toFileItem(bucket: string, o: RawObject): FileItem {
    return { name: o.name, path: o.path, bucket, size: o.size, mimeType: o.mimeType, updatedAt: o.updatedAt };
  }

  private visible(p: string) {
    return !p.split('/').some((s) => s.startsWith('.'));
  }

  async listAllFiles(bucket: string): Promise<FileItem[]> {
    const raw: RawObject[] = [];
    await this.walk(bucket, '', raw, []);
    return raw.filter((o) => this.visible(o.path)).map((o) => this.toFileItem(bucket, o));
  }

  async listAllFolders(bucket: string): Promise<FolderItem[]> {
    const folders: string[] = [];
    await this.walk(bucket, '', [], folders);
    return folders.filter((f) => this.visible(f)).map((f) => ({ name: path.posix.basename(f), path: f }));
  }

  private async readMeta(bucket: string): Promise<{ description: string; createdAt?: string }> {
    const { data, error } = await this.sb.storage.from(bucket).download(BUCKET_META_FILE);
    if (error || !data) return { description: '' };
    try {
      return JSON.parse(await data.text());
    } catch {
      return { description: '' };
    }
  }

  private async bucketInfo(name: string, createdAt: string, isPublic: boolean): Promise<BucketInfo> {
    const raw: RawObject[] = [];
    const folders: string[] = [];
    await this.walk(name, '', raw, folders);
    const files = raw.filter((o) => this.visible(o.path));
    const meta = await this.readMeta(name);
    return {
      name,
      description: meta.description ?? '',
      createdAt: meta.createdAt ?? createdAt,
      fileCount: files.length,
      folderCount: folders.filter((f) => this.visible(f)).length,
      totalSize: files.reduce((s, f) => s + f.size, 0),
      public: isPublic,
    };
  }

  async listBuckets(): Promise<BucketInfo[]> {
    const { data, error } = await this.sb.storage.listBuckets();
    if (error) this.fail(error, 'Gagal mengambil daftar bucket');
    const infos = await Promise.all(
      (data ?? []).map((b) => this.bucketInfo(b.name, b.created_at, b.public)),
    );
    return infos.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createBucket(name: string, description: string): Promise<BucketInfo> {
    if (await this.bucketExists(name)) throw new ConflictException(`Bucket "${name}" sudah ada.`);
    const { error } = await this.sb.storage.createBucket(name, {
      public: true, // akses publik sesuai ketentuan soal
      fileSizeLimit: MAX_FILE_SIZE,
    });
    if (error) this.fail(error, 'Gagal membuat bucket');
    const createdAt = new Date().toISOString();
    await this.sb.storage
      .from(name)
      .upload(BUCKET_META_FILE, Buffer.from(JSON.stringify({ description, createdAt })), {
        contentType: 'application/json',
        upsert: true,
      });
    return this.bucketInfo(name, createdAt, true);
  }

  async deleteBucket(name: string): Promise<void> {
    await this.ensureBucket(name);
    // Bucket harus dikosongkan dulu sebelum bisa dihapus.
    const raw: RawObject[] = [];
    await this.walk(name, '', raw, []);
    await this.removeMany(name, raw.map((o) => o.path));
    const { error } = await this.sb.storage.deleteBucket(name);
    if (error) this.fail(error, 'Gagal menghapus bucket');
  }

  private async removeMany(bucket: string, paths: string[]) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await this.sb.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) this.fail(error, 'Gagal menghapus objek');
    }
  }

  async list(bucket: string, p: string): Promise<ListResult> {
    await this.ensureBucket(bucket);
    const { data, error } = await this.sb.storage
      .from(bucket)
      .list(p, { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
    if (error) this.fail(error, 'Gagal membaca folder');
    if (p && (!data || data.length === 0)) throw new NotFoundException(`Folder "${p}" tidak ditemukan.`);
    const folders: FolderItem[] = [];
    const files: FileItem[] = [];
    for (const item of data ?? []) {
      if (item.name.startsWith('.')) continue;
      const full = joinPath(p, item.name);
      if (item.id === null) folders.push({ name: item.name, path: full });
      else {
        const meta = (item.metadata ?? {}) as { size?: number; mimetype?: string };
        files.push({
          name: item.name,
          path: full,
          bucket,
          size: meta.size ?? 0,
          mimeType: meta.mimetype ?? mimeFromName(item.name),
          updatedAt: item.updated_at ?? item.created_at ?? '',
        });
      }
    }
    return { bucket, path: p, folders, files };
  }

  private async folderExists(bucket: string, p: string) {
    if (!p) return true;
    const { data } = await this.sb.storage.from(bucket).list(p, { limit: 1 });
    return !!data && data.length > 0;
  }

  async createFolder(bucket: string, p: string): Promise<FolderItem> {
    await this.ensureBucket(bucket);
    if (await this.folderExists(bucket, p)) throw new ConflictException(`Folder "${p}" sudah ada.`);
    const { error } = await this.sb.storage
      .from(bucket)
      .upload(joinPath(p, FOLDER_PLACEHOLDER), Buffer.alloc(0), { contentType: 'text/plain', upsert: true });
    if (error) this.fail(error, 'Gagal membuat folder');
    return { name: path.posix.basename(p), path: p };
  }

  async deleteFolder(bucket: string, p: string): Promise<void> {
    await this.ensureBucket(bucket);
    const raw: RawObject[] = [];
    await this.walk(bucket, p, raw, []);
    if (raw.length === 0) throw new NotFoundException(`Folder "${p}" tidak ditemukan.`);
    await this.removeMany(bucket, raw.map((o) => o.path));
  }

  async uploadFile(bucket: string, folder: string, file: UploadInput): Promise<FileItem> {
    await this.ensureBucket(bucket);
    if (!(await this.folderExists(bucket, folder))) throw new NotFoundException(`Folder "${folder}" tidak ditemukan.`);
    const full = joinPath(folder, file.originalName);
    const { error } = await this.sb.storage
      .from(bucket)
      .upload(full, file.buffer, { contentType: file.mimeType, upsert: true });
    if (error) this.fail(error, 'Gagal mengunggah file');
    return {
      name: file.originalName,
      path: full,
      bucket,
      size: file.buffer.length,
      mimeType: file.mimeType,
      updatedAt: new Date().toISOString(),
    };
  }

  async deleteFile(bucket: string, p: string): Promise<void> {
    await this.ensureBucket(bucket);
    const { data, error } = await this.sb.storage.from(bucket).remove([p]);
    if (error) this.fail(error, 'Gagal menghapus file');
    if (!data || data.length === 0) throw new NotFoundException(`File "${p}" tidak ditemukan.`);
  }

  getPublicUrl(bucket: string, p: string): string {
    return this.sb.storage.from(bucket).getPublicUrl(p).data.publicUrl;
  }

  async readFile(bucket: string, p: string) {
    const { data, error } = await this.sb.storage.from(bucket).download(p);
    if (error || !data) throw new NotFoundException(`File "${p}" tidak ditemukan.`);
    return { buffer: Buffer.from(await data.arrayBuffer()), mimeType: mimeFromName(p) };
  }
}
