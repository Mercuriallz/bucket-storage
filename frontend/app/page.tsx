'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, Bucket, BUCKET_PRESETS, formatBytes, formatDate } from '@/lib/api';
import { IconBucket, IconGlobe, IconPlus, IconRefresh, IconTrash, Modal, Spinner, useToast } from '@/components/ui';

export default function DashboardPage() {
  const toast = useToast();
  const [buckets, setBuckets] = useState<Bucket[] | null>(null);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [toDelete, setToDelete] = useState<Bucket | null>(null);

  const load = useCallback(async () => {
    try {
      setError('');
      setBuckets(await api.listBuckets());
    } catch (e) {
      setError((e as Error).message);
      setBuckets([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = (buckets ?? []).reduce(
    (a, b) => ({ files: a.files + b.fileCount, folders: a.folders + b.folderCount, size: a.size + b.totalSize }),
    { files: 0, folders: 0, size: 0 },
  );

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bucket Storage</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola bucket penyimpanan dokumen akademik: data mahasiswa, dosen, materi, administrasi, dan arsip.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={load} title="Muat ulang">
            <IconRefresh /> Muat ulang
          </button>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <IconPlus /> Buat Bucket
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Total Bucket', buckets?.length ?? 0],
          ['Total Folder', totals.folders],
          ['Total File', totals.files],
          ['Kapasitas Terpakai', formatBytes(totals.size)],
        ].map(([label, value]) => (
          <div key={label} className="card px-4 py-3.5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
          </div>
        ))}
      </section>

      {error && <div className="card border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {buckets === null ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : buckets.length === 0 && !error ? (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <IconBucket />
          </span>
          <h2 className="font-semibold">Belum ada bucket</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Buat bucket pertama untuk mulai menyimpan dokumen. Contoh: <code>bucket-akademik</code>.
          </p>
          <button className="btn-primary mt-5" onClick={() => setShowCreate(true)}>
            <IconPlus /> Buat Bucket
          </button>
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {buckets.map((b) => (
            <div key={b.name} className="card group relative flex flex-col p-5 transition hover:border-brand-500/50 hover:shadow-md">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <IconBucket />
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/buckets/${b.name}`} className="block truncate font-semibold after:absolute after:inset-0">
                    {b.name}
                  </Link>
                  <p className="truncate text-sm text-slate-500">{b.description || 'Tanpa deskripsi'}</p>
                </div>
                <button
                  className="relative z-10 rounded-md p-1.5 text-slate-400 opacity-60 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                  title="Hapus bucket"
                  onClick={() => setToDelete(b)}
                >
                  <IconTrash />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-xs text-slate-500">
                <div>
                  <div className="text-base font-semibold text-slate-800 tabular-nums">{b.folderCount}</div>folder
                </div>
                <div>
                  <div className="text-base font-semibold text-slate-800 tabular-nums">{b.fileCount}</div>file
                </div>
                <div>
                  <div className="text-base font-semibold text-slate-800 tabular-nums">{formatBytes(b.totalSize)}</div>
                  ukuran
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                  <IconGlobe /> Publik
                </span>
                <span>Dibuat {formatDate(b.createdAt)}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      <CreateBucketModal
        open={showCreate}
        existing={(buckets ?? []).map((b) => b.name)}
        onClose={() => setShowCreate(false)}
        onCreated={(b) => {
          toast('success', `Bucket "${b.name}" berhasil dibuat.`);
          setShowCreate(false);
          load();
        }}
      />
      <DeleteBucketModal
        bucket={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(name) => {
          toast('success', `Bucket "${name}" berhasil dihapus.`);
          setToDelete(null);
          load();
        }}
      />
    </div>
  );
}

function CreateBucketModal({
  open,
  existing,
  onClose,
  onCreated,
}: {
  open: boolean;
  existing: string[];
  onClose: () => void;
  onCreated: (b: Bucket) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setDesc('');
    }
  }, [open]);

  const valid = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(name);
  const presets = BUCKET_PRESETS.filter((p) => !existing.includes(p.name));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onCreated(await api.createBucket(name, desc));
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="Buat Bucket Baru" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {presets.length > 0 && (
          <div>
            <span className="label">Pilihan cepat</span>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  type="button"
                  key={p.name}
                  onClick={() => {
                    setName(p.name);
                    setDesc(p.description);
                  }}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="bname">Nama bucket</label>
          <input
            id="bname"
            className="input font-mono"
            value={name}
            onChange={(e) => setName(e.target.value.toLowerCase())}
            placeholder="bucket-akademik"
            autoFocus
          />
          <p className={`mt-1 text-xs ${name && !valid ? 'text-red-600' : 'text-slate-500'}`}>
            3–63 karakter: huruf kecil, angka, dan tanda hubung (-).
          </p>
        </div>
        <div>
          <label className="label" htmlFor="bdesc">Fungsi / deskripsi</label>
          <input
            id="bdesc"
            className="input"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Penyimpanan data mahasiswa"
          />
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <IconGlobe /> Bucket dibuat dengan akses <b>publik</b>: file dapat dibuka melalui URL.
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" disabled={!valid || busy}>
            {busy ? 'Membuat…' : 'Buat Bucket'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteBucketModal({
  bucket,
  onClose,
  onDeleted,
}: {
  bucket: Bucket | null;
  onClose: () => void;
  onDeleted: (name: string) => void;
}) {
  const toast = useToast();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setConfirm(''), [bucket]);
  if (!bucket) return null;

  const del = async () => {
    setBusy(true);
    try {
      await api.deleteBucket(bucket.name);
      onDeleted(bucket.name);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title="Hapus Bucket" onClose={onClose}>
      <p className="text-sm text-slate-600">
        Bucket <b className="font-mono">{bucket.name}</b> beserta <b>{bucket.folderCount} folder</b> dan{' '}
        <b>{bucket.fileCount} file</b> di dalamnya akan dihapus permanen.
      </p>
      <label className="label mt-4" htmlFor="confirm">
        Ketik <span className="font-mono">{bucket.name}</span> untuk konfirmasi
      </label>
      <input id="confirm" className="input font-mono" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoFocus />
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-danger" disabled={confirm !== bucket.name || busy} onClick={del}>
          {busy ? 'Menghapus…' : 'Hapus Bucket'}
        </button>
      </div>
    </Modal>
  );
}
