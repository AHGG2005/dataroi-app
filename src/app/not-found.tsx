import Link from 'next/link';
import type { Metadata } from 'next';
import { AlertCircle, ArrowLeft, Compass, Scale } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Página o carrera no encontrada'
};

export default function NotFound() {
  return (
    <main className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[#f8fafc]">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-rose-600">
            Error 404
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-950">
            No encontramos esa carrera o página
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Es posible que la clave sea incorrecta, que la carrera aún no tenga suficientes datos en México o que el enlace haya cambiado.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Catálogo nacional
          </Link>
          <Link
            href="/descubrir"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            <Compass className="w-3.5 h-3.5" /> Descubridor
          </Link>
          <Link
            href="/comparar"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            <Scale className="w-3.5 h-3.5" /> Comparar
          </Link>
        </div>
      </div>
    </main>
  );
}
