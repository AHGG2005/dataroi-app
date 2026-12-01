"use client";

import Link from 'next/link';
import { AlertTriangle, RefreshCw, ArrowLeft } from 'lucide-react';

export default function ErrorBoundary({
  error,
  reset,
  retry
}: {
  error: Error & { digest?: string };
  reset?: () => void;
  retry?: () => void;
}) {
  const reintentar = () => {
    const fn = retry || reset;
    if (fn) fn();
    else if (typeof window !== 'undefined') window.location.reload();
  };

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-[#f8fafc]">
      <div className="max-w-md w-full bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-xs space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-amber-700">
            Interrupción temporal
          </span>
          <h1 className="text-xl font-black text-slate-950">
            No pudimos cargar los microdatos en este momento
          </h1>
          <p className="text-xs text-slate-600">
            Ocurrió un problema momentáneo al consultar la base de datos. Intenta recargar en unos segundos.
          </p>
          {error?.digest && (
            <p className="text-[10px] font-mono text-slate-400">Ref: {error.digest}</p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reintentar}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reintentar
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Ir al Catálogo
          </Link>
        </div>
      </div>
    </main>
  );
}
