import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getDescubridorDatosCacheado } from '@/lib/dataroiServerData';
import { Loader2 } from 'lucide-react';
import DescubridorClient from '@/components/DescubridorClient';

export const metadata: Metadata = {
  title: 'Descubridor y Ranking Regional de Carreras',
  description:
    'Ordena y filtra licenciaturas en México según salario esperado, empleabilidad, empleo estable con prestaciones, meritocracia y blindaje ante IA.',
  alternates: {
    canonical: '/descubrir'
  }
};

async function RankingCargador() {
  const payload = await getDescubridorDatosCacheado();

  return (
    <DescubridorClient
      datos={payload.datos}
      benchmarksPrepa={payload.benchmarksPrepa}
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
            Auditando muestras regionales y cargando motor de decisión...
          </p>
        </div>
      }>
        <RankingCargador />
      </Suspense>
    </main>
  );
}
