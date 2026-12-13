import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getNavbarResumenCacheado } from '@/lib/dataroiServerData';
import CompararClient from '@/components/CompararClient';
import { Loader2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Comparar Carreras Cara a Cara',
  description:
    'Compara hasta 3 licenciaturas en México lado a lado: salarios reales, retorno de inversión, formalidad INEGI, costos ocultos y riesgo ante IA.',
  alternates: {
    canonical: '/comparar'
  },
  openGraph: {
    title: 'Comparar Carreras Cara a Cara | DataROI México',
    description:
      'Compara hasta 3 licenciaturas en México lado a lado: salarios reales, retorno de inversión y formalidad INEGI.',
    url: '/comparar',
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    images: ['/opengraph-image']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Comparar Carreras Cara a Cara | DataROI México',
    description:
      'Comparador de licenciaturas en México por salario real, retorno de inversión y empleabilidad.',
    images: ['/opengraph-image']
  }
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
