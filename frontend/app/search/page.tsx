'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { api, Bucket, SearchResult } from '@/lib/api';
import FileTable from '@/components/FileTable';
import { IconSearch, Spinner } from '@/components/ui';

export default function SearchPageWrapper() {
  return (
    <Suspense fallback={<div className="flex justify-center py-16"><Spinner /></div>}>
      <SearchPage />
    </Suspense>
  );
}

function SearchPage() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  const bucket = params.get('bucket') ?? '';
  const type = params.get('type') ?? '';

  const [input, setInput] = useState(q);
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [data, setData] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setInput(q), [q]);
  useEffect(() => {
    api.listBuckets().then(setBuckets).catch(() => {});
  }, []);

  useEffect(() => {
    if (!q) return setData(null);
    setLoading(true);
    setError('');
    api
      .search(q, bucket || undefined, type || undefined)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [q, bucket, type]);

  const update = (next: Record<string, string>) => {
    const p = new URLSearchParams({ q, bucket, type, ...next });
    [...p.keys()].forEach((k) => !p.get(k) && p.delete(k));
    router.push(`/search?${p.toString()}`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update({ q: input.trim() });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pencarian File</h1>
        <p className="mt-1 text-sm text-slate-500">
          Cari dokumen berdasarkan nama di seluruh bucket. Pisahkan beberapa kata kunci dengan spasi.
        </p>
      </div>

      <form onSubmit={submit} className="card flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[240px] flex-1">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" value={input} onChange={(e) => setInput(e.target.value)} placeholder="mis. transkrip, krs 2024, rps" autoFocus />
        </div>
        <select className="input w-auto" value={bucket} onChange={(e) => update({ bucket: e.target.value })} aria-label="Filter bucket">
          <option value="">Semua bucket</option>
          {buckets.map((b) => (
            <option key={b.name} value={b.name}>{b.name}</option>
          ))}
        </select>
        <select className="input w-auto" value={type} onChange={(e) => update({ type: e.target.value })} aria-label="Filter jenis file">
          <option value="">Semua jenis</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="xlsx">XLSX</option>
          <option value="jpg">JPG</option>
        </select>
        <button className="btn-primary">Cari</button>
      </form>

      {error && <div className="card border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {!q ? (
        <p className="py-10 text-center text-sm text-slate-500">Masukkan kata kunci untuk mulai mencari.</p>
      ) : loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        data && (
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3 text-sm">
              Ditemukan <b>{data.total}</b> file untuk “<b>{data.query}</b>”
              {bucket && <> di <span className="font-mono">{bucket}</span></>}
              {type && <> bertipe <b>{type.toUpperCase()}</b></>}
            </div>
            {data.total === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-slate-500">Tidak ada file yang cocok dengan kata kunci tersebut.</p>
            ) : (
              <FileTable files={data.results} query={data.query} showBucket />
            )}
          </section>
        )
      )}
    </div>
  );
}
