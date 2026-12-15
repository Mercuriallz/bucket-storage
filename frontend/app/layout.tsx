import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import Header from '@/components/Header';
import { ToastProvider } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Bucket Storage | Penyimpanan Dokumen Akademik',
  description: 'Aplikasi simulasi Bucket Storage berbasis cloud untuk mengelola dokumen akademik institusi pendidikan.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans antialiased">
        <ToastProvider>
          <Suspense>
            <Header />
          </Suspense>
          <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
          <footer className="mx-auto max-w-6xl px-6 pb-8 text-xs text-slate-400">
            Bucket Storage · UAS Cloud Computing · Sistem Informasi S-1 Universitas Pamulang
          </footer>
        </ToastProvider>
      </body>
    </html>
  );
}
