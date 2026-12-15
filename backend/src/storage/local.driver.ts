import { ConflictException, NotFoundException } from '@nestjs/common';
import { promises as fs, existsSync } from 'fs';
import * as path from 'path';
import {
  BucketInfo,
  FileItem,
  FolderItem,
  ListResult,
  StorageDriver,
  UploadInput,
} from './storage.types';
import { BUCKET_META_FILE, FOLDER_PLACEHOLDER, joinPath, mimeFromName } from './storage.utils';

/**
 * Driver penyimpanan lokal: setiap bucket = satu direktori di STORAGE_ROOT,
 * setiap folder = sub-direktori, setiap file = file biasa di disk.
 * Cocok untuk development di laptop atau server VPS dengan disk permanen.
 */
export class LocalStorageDriver implements StorageDriver {
  readonly driverName = 'local';

  constructor(private readonly root: string) {}

  async init() {
    await fs.mkdir(this.root, { recursive: true });
  }

  private bucketDir(bucket: string) {
    return path.join(this.root, bucket);
  }

  private abs(bucket: string, p: string) {
    const base = this.bucketDir(bucket);
    const full = path.resolve(base, p);
    // Pengaman tambahan: path tidak boleh keluar dari direktori bucket.
    if (full !== base && !full.startsWith(base + path.sep)) throw new NotFoundException('Path tidak valid.');
    return full;
  }

  private async ensureBucket(bucket: string) {
    if (!(await this.bucketExists(bucket))) throw new NotFoundException(`Bucket "${bucket}" tidak ditemukan.`);
  }

  async bucketExists(name: string) {
    return existsSync(path.join(this.bucketDir(name), BUCKET_META_FILE));
  }

  private async readMeta(bucket: string): Promise<{ description: string; createdAt: string }> {
    try {
      return JSON.parse(await fs.readFile(path.join(this.bucketDir(bucket), BUCKET_META_FILE), 'utf8'));
    } catch {
      return { description: '', createdAt: new Date().toISOString() };
    }
  }

  private async bucketInfo(name: string): Promise<BucketInfo> {
    const meta = await this.readMeta(name);
    const files = await this.listAllFiles(name);
    const folders = await this.listAllFolders(name);
    return {
      name,
      description: meta.description,
      createdAt: meta.createdAt,
      fileCount: files.length,
      folderCount: folders.length,
      totalSize: files.reduce((s, f) => s + f.size, 0),
      public: true,
    };
  }

  async listBuckets(): Promise<BucketInfo[]> {
    const entries = await fs.readdir(this.root, { withFileTypes: true });
    const names = entries.filter((e) => e.isDirectory()).map((e) => e.name);
    const result: BucketInfo[] = [];
    for (const n of names) if (await this.bucketExists(n)) result.push(await this.bucketInfo(n));
    return result.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createBucket(name: string, description: string): Promise<BucketInfo> {
    if (await this.bucketExists(name)) throw new ConflictException(`Bucket "${name}" sudah ada.`);
    await fs.mkdir(this.bucketDir(name), { recursive: true });
    await fs.writeFile(
      path.join(this.bucketDir(name), BUCKET_META_FILE),
      JSON.stringify({ description, createdAt: new Date().toISOString() }, null, 2),
    );
    return this.bucketInfo(name);
  }

  async deleteBucket(name: string): Promise<void> {
    await this.ensureBucket(name);
    await fs.rm(this.bucketDir(name), { recursive: true, force: true });
  }

  async list(bucket: string, p: string): Promise<ListResult> {
    await this.ensureBucket(bucket);
    const dir = this.abs(bucket, p);
    if (!existsSync(dir)) throw new NotFoundException(`Folder "${p}" tidak ditemukan.`);
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const folders: FolderItem[] = [];
    const files: FileItem[] = [];
    for (const e of entries) {
      if (e.name.startsWith('.')) continue; // sembunyikan file sistem
      const rel = joinPath(p, e.name);
      if (e.isDirectory()) folders.push({ name: e.name, path: rel });
      else files.push(await this.fileItem(bucket, rel));
    }
    folders.sort((a, b) => a.name.localeCompare(b.name));
    files.sort((a, b) => a.name.localeCompare(b.name));
    return { bucket, path: p, folders, files };
  }

  private async fileItem(bucket: string, rel: string): Promise<FileItem> {
    const st = await fs.stat(this.abs(bucket, rel));
    return {
      name: path.basename(rel),
      path: rel,
      bucket,
      size: st.size,
      mimeType: mimeFromName(rel),
      updatedAt: st.mtime.toISOString(),
    };
  }

  private async walk(bucket: string, rel: string, files: FileItem[], folders: FolderItem[]) {
    const entries = await fs.readdir(this.abs(bucket, rel), { withFileTypes: true });
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const child = joinPath(rel, e.name);
      if (e.isDirectory()) {
        folders.push({ name: e.name, path: child });
        await this.walk(bucket, child, files, folders);
      } else files.push(await this.fileItem(bucket, child));
    }
  }

  async listAllFiles(bucket: string): Promise<FileItem[]> {
    const files: FileItem[] = [];
    await this.walk(bucket, '', files, []);
    return files;
  }

  async listAllFolders(bucket: string): Promise<FolderItem[]> {
    const folders: FolderItem[] = [];
    await this.walk(bucket, '', [], folders);
    return folders;
  }

  async createFolder(bucket: string, p: string): Promise<FolderItem> {
    await this.ensureBucket(bucket);
    const dir = this.abs(bucket, p);
    if (existsSync(dir)) throw new ConflictException(`Folder "${p}" sudah ada.`);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, FOLDER_PLACEHOLDER), '');
    return { name: path.basename(p), path: p };
  }

  async deleteFolder(bucket: string, p: string): Promise<void> {
    await this.ensureBucket(bucket);
    const dir = this.abs(bucket, p);
    if (!existsSync(dir)) throw new NotFoundException(`Folder "${p}" tidak ditemukan.`);
    await fs.rm(dir, { recursive: true, force: true });
  }

  async uploadFile(bucket: string, folder: string, file: UploadInput): Promise<FileItem> {
    await this.ensureBucket(bucket);
    const dir = this.abs(bucket, folder);
    if (!existsSync(dir)) throw new NotFoundException(`Folder "${folder}" tidak ditemukan.`);
    const rel = joinPath(folder, file.originalName);
    await fs.writeFile(this.abs(bucket, rel), file.buffer);
    return this.fileItem(bucket, rel);
  }

  async deleteFile(bucket: string, p: string): Promise<void> {
    await this.ensureBucket(bucket);
    const full = this.abs(bucket, p);
    if (!existsSync(full)) throw new NotFoundException(`File "${p}" tidak ditemukan.`);
    await fs.unlink(full);
  }

  getPublicUrl(): string | null {
    return null; // file disajikan oleh endpoint /download milik backend
  }

  async readFile(bucket: string, p: string) {
    await this.ensureBucket(bucket);
    const full = this.abs(bucket, p);
    if (!existsSync(full)) throw new NotFoundException(`File "${p}" tidak ditemukan.`);
    return { buffer: await fs.readFile(full), mimeType: mimeFromName(p) };
  }
}
