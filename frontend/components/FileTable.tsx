'use client';

import Link from 'next/link';
import { fileUrl, formatBytes, formatDate, StoredFile } from '@/lib/api';
import { FileBadge, Highlight, IconDownload, IconExternal, IconTrash } from './ui';

export default function FileTable({
  files,
  query = '',
  showPath = false,
  showBucket = false,
  onCopy,
  onDelete,
}: {
  files: StoredFile[];
  query?: string;
  showPath?: boolean;
  showBucket?: boolean;
  onCopy?: (f: StoredFile) => void;
  onDelete?: (f: StoredFile) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2 font-medium">Nama</th>
            {showBucket && <th className="px-4 py-2 font-medium">Bucket</th>}
            <th className="px-4 py-2 font-medium">Ukuran</th>
            <th className="hidden px-4 py-2 font-medium md:table-cell">Diperbarui</th>
            <th className="px-4 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {files.map((f) => {
            const folder = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '';
            return (
              <tr key={f.bucket + f.path} className="group hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <FileBadge name={f.name} />
                    <div className="min-w-0">
                      <a href={fileUrl(f)} target="_blank" rel="noreferrer" className="block truncate font-medium hover:text-brand-700">
                        <Highlight text={f.name} query={query} />
                      </a>
                      {(showPath || showBucket) && (
                        <Link
                          href={`/buckets/${f.bucket}${folder ? `?path=${encodeURIComponent(folder)}` : ''}`}
                          className="block truncate text-xs text-slate-500 hover:text-brand-700"
                        >
                          📁 {showBucket ? `${f.bucket}/` : ''}{folder || '(root)'}
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                {showBucket && <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{f.bucket}</td>}
                <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-600">{formatBytes(f.size)}</td>
                <td className="hidden whitespace-nowrap px-4 py-2.5 text-slate-500 md:table-cell">{formatDate(f.updatedAt)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-0.5 text-slate-400">
                    <a href={fileUrl(f)} target="_blank" rel="noreferrer" title="Buka" className="rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-700">
                      <IconExternal />
                    </a>
                    <a href={fileUrl(f, true)} title="Unduh" className="rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-700">
                      <IconDownload />
                    </a>
                    {onCopy && (
                      <button onClick={() => onCopy(f)} title="Salin URL publik" className="rounded-md p-1.5 text-xs font-medium hover:bg-slate-100 hover:text-slate-700">
                        URL
                      </button>
                    )}
                    {onDelete && (
                      <button onClick={() => onDelete(f)} title="Hapus" className="rounded-md p-1.5 hover:bg-red-50 hover:text-red-600">
                        <IconTrash />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

