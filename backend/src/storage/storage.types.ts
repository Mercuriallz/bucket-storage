/**
 * Tipe data dan kontrak (interface) untuk driver penyimpanan.
 * Aplikasi bisa memakai dua driver:
 *  - LocalStorageDriver    : menyimpan file di disk server (untuk development / VPS)
 *  - SupabaseStorageDriver : menyimpan file di Supabase Storage (object storage di cloud)
 */

export interface BucketInfo {
  name: string;
  description: string;
  createdAt: string;
  fileCount: number;
  folderCount: number;
  totalSize: number; // byte
  public: boolean;
}

export interface FolderItem {
  name: string;
  path: string; // path lengkap dari root bucket, mis. "Data_Mahasiswa/2024"
}

export interface FileItem {
  name: string;
  path: string; // path lengkap dari root bucket, mis. "Data_Mahasiswa/daftar.xlsx"
  bucket: string;
  size: number;
  mimeType: string;
  updatedAt: string;
}

export interface ListResult {
  bucket: string;
  path: string;
  folders: FolderItem[];
  files: FileItem[];
}

export interface UploadInput {
  originalName: string;
  buffer: Buffer;
  mimeType: string;
}

export interface StorageDriver {
  readonly driverName: string;

  listBuckets(): Promise<BucketInfo[]>;
  createBucket(name: string, description: string): Promise<BucketInfo>;
  deleteBucket(name: string): Promise<void>;
  bucketExists(name: string): Promise<boolean>;

  list(bucket: string, path: string): Promise<ListResult>;
  /** Semua file di dalam bucket (rekursif). */
  listAllFiles(bucket: string): Promise<FileItem[]>;
  /** Semua folder di dalam bucket (rekursif). */
  listAllFolders(bucket: string): Promise<FolderItem[]>;

  createFolder(bucket: string, path: string): Promise<FolderItem>;
  deleteFolder(bucket: string, path: string): Promise<void>;

  uploadFile(bucket: string, folder: string, file: UploadInput): Promise<FileItem>;
  deleteFile(bucket: string, path: string): Promise<void>;

  /** Mengembalikan URL publik (Supabase) atau null bila file disajikan langsung oleh backend. */
  getPublicUrl(bucket: string, path: string): string | null;
  /** Membaca isi file (dipakai oleh driver lokal untuk download). */
  readFile(bucket: string, path: string): Promise<{ buffer: Buffer; mimeType: string }>;
}

export const STORAGE_DRIVER = 'STORAGE_DRIVER';
