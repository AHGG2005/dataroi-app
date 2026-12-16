import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getDescubridorDatosCacheado } from '@/lib/dataroiServerData';
import { Loader2 } from 'lucide-react';
import DescubridorClient from '@/components/DescubridorClient';

export const metadata: Metadata = {
  title: 'Descubridor de carreras en México',
  description:
    'Ordena y filtra licenciaturas en México por salario real, empleabilidad, formalidad, movilidad social y riesgo ante IA con datos INEGI y ANUIES.',
  alternates: {
    canonical: '/descubrir'
  },
  openGraph: {
    title: 'Descubridor de carreras en México | DataROI México',
    description:
      'Encuentra licenciaturas según tu región, meta salarial y prioridades con datos reales de INEGI y ANUIES.',
    url: '/descubrir',
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    images: ['/opengraph-image']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Descubridor de carreras en México | DataROI México',
    description:
      'Ranking regional de carreras universitarias en México por calificación integral y afinidad personal.',
    images: ['/opengraph-image']
  }
};

async function RankingCargador() {
  const payload = await getDescubridorDatosCacheado();

  return (
    <DescubridorClient
      datos={payload.datos}
      benchmarksPrepa={payload.benchmarksPrepa}
      mediasRegionales={payload.mediasRegionales}
      metaPipeline={payload.metaPipeline}
      ventanas={payload.ventanas}
    />
  );
}

export default function DescubrirPage() {
  return (
    <main className="font-sans p-4 md:px-8 md:py-5">
      <Suspense fallback={
        <div className="min-h-[80vh] flex flex-col items-center justify-center">
          <Loader2 className="w-9 h-9 animate-spin text-blue-600 mb-3" />
          <p className="text-slate-500 text-sm font-medium animate-pulse">
            Cargando datos regionales de carreras…
          </p>
        </div>
      }>
        <RankingCargador />
      </Suspense>
    </main>
  );
}
