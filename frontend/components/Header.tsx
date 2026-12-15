'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { IconBucket, IconSearch } from './ui';

export default function Header() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [status, setStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [driver, setDriver] = useState('');

  useEffect(() => setQ(params.get('q') ?? ''), [params]);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setStatus('online');
        setDriver(h.driver);
      })
      .catch(() => setStatus('offline'));
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <IconBucket />
          </span>
          <span className="hidden leading-tight sm:block">
            <span className="block text-sm font-semibold">Bucket Storage</span>
            <span className="block text-xs text-slate-500">Dokumen Akademik</span>
          </span>
        </Link>

        <form onSubmit={submit} className="relative ml-auto w-full max-w-md">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari file di semua bucket…"
            className="input pl-9"
            aria-label="Cari file"
          />
        </form>

        <span
          title={status === 'online' ? `Backend terhubung (driver: ${driver})` : 'Backend tidak terhubung'}
          className={`hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium md:inline-flex ${
            status === 'online'
              ? 'bg-emerald-50 text-emerald-700'
              : status === 'offline'
                ? 'bg-red-50 text-red-700'
                : 'bg-slate-100 text-slate-500'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === 'online' ? 'bg-emerald-500' : status === 'offline' ? 'bg-red-500' : 'bg-slate-400'
            }`}
          />
          {status === 'online' ? `Online · ${driver}` : status === 'offline' ? 'Offline' : 'Memeriksa…'}
        </span>
      </div>
    </header>
  );
}
