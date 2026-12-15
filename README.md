# Bucket Storage: Penyimpanan Dokumen Akademik Berbasis Cloud

Aplikasi simulasi **Bucket Storage** untuk UAS Cloud Computing. Administrator bisa membuat bucket, membuat folder, mengunggah file (tombol atau drag & drop), mencari file, membuka file lewat URL publik, dan menghapus file, folder, atau bucket.

| Bagian | Teknologi | Hosting gratis |
|---|---|---|
| Frontend | Next.js 16 + React 19 + Tailwind CSS 4 | **Vercel** |
| Backend (REST API) | NestJS 11 (Node.js) | **Render** (Free Web Service) |
| Object storage | Supabase Storage (bucket publik) | **Supabase** (Free, 1 GB) |

```
Browser ──HTTPS──> Vercel (Next.js) ──fetch /api──> Render (NestJS) ──Storage API──> Supabase Storage
   └──────────────── buka file via URL publik ────────────────────────────────────────┘
```

## Struktur project

```
bucket-storage/
├── render.yaml                  # konfigurasi deploy backend (Render Blueprint)
├── backend/                     # NestJS
│   ├── .env.example
│   └── src/
│       ├── main.ts              # bootstrap, prefix /api, CORS
│       ├── app.module.ts        # memilih driver penyimpanan (local / supabase)
│       └── storage/
│           ├── storage.controller.ts   # endpoint REST
│           ├── storage.service.ts      # validasi + logika pencarian
│           ├── storage.utils.ts        # aturan nama bucket, ekstensi, sanitasi path
│           ├── storage.types.ts        # interface StorageDriver
│           ├── local.driver.ts         # simpan ke disk (development)
│           └── supabase.driver.ts      # simpan ke Supabase Storage (produksi)
└── frontend/                    # Next.js (App Router)
    ├── .env.example
    ├── vercel.json
    ├── app/
    │   ├── page.tsx             # dashboard bucket
    │   ├── buckets/[name]/page.tsx   # isi bucket: folder, upload, hapus, cari
    │   └── search/page.tsx      # pencarian global
    ├── components/              # Header, FileTable, UI (modal, toast, ikon)
    └── lib/api.ts               # klien API
```

## Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | Cek status server dan driver |
| GET | `/api/buckets` | Daftar bucket + statistik |
| POST | `/api/buckets` | Buat bucket `{ name, description }` |
| DELETE | `/api/buckets/:bucket` | Hapus bucket beserta isinya |
| GET | `/api/buckets/:bucket/objects?path=` | Isi folder (sub-folder + file) |
| POST | `/api/buckets/:bucket/folders` | Buat folder `{ path }` |
| DELETE | `/api/buckets/:bucket/folders?path=` | Hapus folder |
| POST | `/api/buckets/:bucket/upload` | Unggah file (multipart: `files[]`, `path`) |
| DELETE | `/api/buckets/:bucket/files?path=` | Hapus file |
| GET | `/api/buckets/:bucket/download?path=` | Buka atau unduh file |
| GET | `/api/search?q=&bucket=&type=` | Cari file berdasarkan nama |

Aturan:

- Nama bucket mengikuti aturan S3: 3–63 karakter, huruf kecil, angka, dan tanda `-`.
- Format file yang diizinkan: PDF, DOCX, XLSX, JPG. Ukuran maksimal 10 MB per file.
- Pencarian tidak membedakan huruf besar/kecil, dan `_` atau `-` dianggap spasi. Jadi `krs 2026` cocok dengan `KRS_Gasal_2026_...pdf`.

---

## A. Menjalankan di laptop (lokal)

Butuh **Node.js 20 atau lebih baru**.

```bash
# Terminal 1: backend
cd backend
cp .env.example .env          # default: STORAGE_DRIVER=local
npm install
npm run dev                   # http://localhost:4000/api/health

# Terminal 2: frontend
cd frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                   # buka http://localhost:3000
```

Driver `local` menyimpan file di `backend/storage-data/`, jadi tidak perlu akun cloud apa pun untuk mencoba.

---

## B. Deploy ke cloud (gratis)

### 1. Upload project ke GitHub
1. Buat repository baru di GitHub, misalnya `bucket-storage`.
2. Dari folder project, jalankan:
   ```bash
   git init
   git add .
   git commit -m "Bucket Storage UAS Cloud Computing"
   git branch -M main
   git remote add origin https://github.com/USERNAME/bucket-storage.git
   git push -u origin main
   ```

### 2. Siapkan Supabase Storage
1. Daftar di **supabase.com**, lalu klik **New project**. Pilih region **Southeast Asia (Singapore)** dan simpan password database.
2. Setelah project siap, buka **Project Settings → API** (atau **API Keys**) dan salin:
   - **Project URL**, misalnya `https://abcd1234.supabase.co`
   - **service_role key** (secret). Key ini hanya untuk backend. Jangan taruh di frontend atau GitHub.
3. Bucket tidak perlu dibuat manual. Aplikasi membuatnya sendiri sebagai bucket **publik** saat kamu klik "Buat Bucket".

### 3. Deploy backend ke Render
1. Daftar di **render.com** memakai akun GitHub.
2. Klik **New → Blueprint**, pilih repo `bucket-storage`. Render membaca `render.yaml`.
3. Isi variabel yang diminta:
   - `SUPABASE_URL` = Project URL dari langkah 2
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key
   - `CORS_ORIGIN` = `*` dulu. Setelah frontend jadi, ganti dengan URL Vercel.
4. Klik **Apply** dan tunggu build sampai muncul status **Live**.
5. Tes di browser: `https://bucket-storage-api.onrender.com/api/health`. Hasilnya harus `{"status":"ok","driver":"supabase",...}`.

> Kalau tidak memakai Blueprint, pilih **New → Web Service** dengan isian berikut: Root Directory `backend`, Build Command `npm ci --include=dev && npm run build`, Start Command `npm start`, Instance Type **Free**, lalu tambahkan environment variable seperti di atas plus `STORAGE_DRIVER=supabase`.

> Paket gratis Render akan **tidur setelah 15 menit tanpa trafik**. Request pertama setelahnya butuh sekitar 30–60 detik. Sebelum demo, buka URL `/api/health` dulu supaya server bangun. File tetap aman karena disimpan di Supabase, bukan di disk Render.

### 4. Deploy frontend ke Vercel
1. Daftar di **vercel.com** memakai akun GitHub.
2. Klik **Add New → Project**, pilih repo `bucket-storage`.
3. Isi **Root Directory**: `frontend`. Framework akan terdeteksi otomatis sebagai Next.js.
4. Di **Environment Variables**, tambahkan `NEXT_PUBLIC_API_URL` = `https://bucket-storage-api.onrender.com` (tanpa `/` di akhir).
5. Klik **Deploy**. Hasilnya berupa URL publik, misalnya `https://bucket-storage-xxx.vercel.app`.

### 5. Kunci CORS
Di Render, buka **Environment** dan ubah `CORS_ORIGIN` menjadi URL Vercel kamu (misalnya `https://bucket-storage-xxx.vercel.app`), lalu **Save** supaya backend redeploy otomatis.

### 6. Uji sesuai soal
1. **Bucket**: buat `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`. Tombol "pilihan cepat" mengisi nama dan deskripsinya.
2. **Folder**: buka setiap bucket, klik **Folder Baru**. Saran nama folder muncul otomatis.
3. **Upload**: masuk ke folder, lalu klik **Unggah File** atau tarik file ke halaman. Unggah minimal 3 file per bucket. File contoh ada di `sample-files/`.
4. **Pencarian**: ketik kata kunci di kotak pencarian atas (misalnya `cloud`, `krs`, `rps`) dan coba filter bucket atau jenis file.
5. **Akses publik**: klik **URL** di samping file untuk menyalin link Supabase, lalu buka link itu di browser lain atau di HP.
6. Ambil screenshot di setiap langkah untuk laporan.

## Troubleshooting

| Masalah | Solusi |
|---|---|
| Header menunjukkan **Offline** | Backend sedang tidur (tunggu sekitar 1 menit, lalu refresh), atau `NEXT_PUBLIC_API_URL` salah. Setelah mengubah env di Vercel, lakukan **Redeploy**. |
| Error CORS di console | `CORS_ORIGIN` di Render harus sama persis dengan URL Vercel, tanpa `/` di akhir. |
| `SUPABASE_URL ... wajib diisi` di log Render | Environment variable belum diisi atau salah ketik. |
| Upload gagal "melebihi batas" | Maksimal 10 MB per file. |
