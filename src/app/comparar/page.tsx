import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getNavbarResumenCacheado } from '@/lib/dataroiServerData';
import CompararClient from '@/components/CompararClient';
import { Loader2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Comparar Carreras Cara a Cara',
  description:
    'Compara hasta 3 carreras universitarias lado a lado con los 6 pilares DataROI, salarios en pesos constantes, ROI pública y brechas de empleabilidad.'
};

async function CompararCargador() {
  const resumen = await getNavbarResumenCacheado();
  return <CompararClient resumenInicial={resumen as any} />;
}

export default function CompararPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex flex-col items-center justify-center p-8 text-slate-500 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-xs font-bold">Cargando comparador de carreras DataROI…</p>
        </div>
      }
    >
      <CompararCargador />
    </Suspense>
  );
}
