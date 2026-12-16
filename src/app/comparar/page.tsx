import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getNavbarResumenCacheado, getVersusDatosIniciales } from '@/lib/dataroiServerData';
import { construirVersionCorte, normalizarRegion, padCve, type CodigoGenero } from '@/lib/dataroiEngine';
import CompararClient from '@/components/CompararClient';
import { Loader2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Comparar carreras cara a cara',
  description:
    'Compara hasta 3 licenciaturas en México lado a lado: salarios reales, retorno de inversión, formalidad INEGI, costos ocultos y riesgo ante IA.',
  alternates: {
    canonical: '/comparar'
  },
  openGraph: {
    title: 'Comparar carreras cara a cara | DataROI México',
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
    title: 'Comparar carreras cara a cara | DataROI México',
    description:
      'Comparador de licenciaturas en México por salario real, retorno de inversión y empleabilidad.',
    images: ['/opengraph-image']
  }
};

type SearchParamVal = string | string[] | undefined;

interface CompararPageProps {
  searchParams: Promise<{
    cves?: SearchParamVal;
    carreras?: SearchParamVal;
    comparar?: SearchParamVal;
    region?: SearchParamVal;
    genero?: SearchParamVal;
  }>;
}

function primero(val: SearchParamVal): string | null {
  if (Array.isArray(val)) return val[0] ?? null;
  return typeof val === 'string' ? val : null;
}

function parseGeneroServer(raw: string | null): CodigoGenero {
  if (!raw) return 0;
  const v = raw.trim().toLowerCase();
  if (v === '1' || v === 'hombres' || v === 'hombre') return 1;
  if (v === '2' || v === 'mujeres' || v === 'mujer') return 2;
  return 0;
}

async function CompararCargador({ searchParams }: CompararPageProps) {
  const sp = await searchParams;
  const resumen = await getNavbarResumenCacheado();
  const certificadasSet = new Set(resumen.certificadasCves.map(padCve));

  const cvesParam = primero(sp.cves) ?? primero(sp.comparar) ?? primero(sp.carreras);
  const regParam = primero(sp.region);
  const genParam = primero(sp.genero);

  const regionInicial = regParam ? normalizarRegion(regParam) : 'nacional';
  const generoInicial = parseGeneroServer(genParam);
  const tieneCvesEnUrl = cvesParam !== null;

  const cvesIniciales = cvesParam
    ? Array.from(
        new Set(
          cvesParam
            .split(',')
            .map(s => padCve(s.trim()))
            .filter(c => c.length > 0 && (certificadasSet.size === 0 || certificadasSet.has(c)))
        )
      ).slice(0, 3)
    : [];

  const preloadVersus = cvesIniciales.length >= 2 ? await getVersusDatosIniciales(cvesIniciales) : null;
  const versionCorte = construirVersionCorte(resumen.metaPipeline);
  const clientKey = `${cvesIniciales.join(',')}|${regionInicial}|${generoInicial}|${tieneCvesEnUrl ? 'u' : 's'}`;

  return (
    <CompararClient
      key={clientKey}
      resumenInicial={resumen}
      versionCorte={versionCorte}
      cvesIniciales={cvesIniciales}
      regionInicial={regionInicial}
      generoInicial={generoInicial}
      tieneCvesEnUrl={tieneCvesEnUrl}
      datosVersusIniciales={preloadVersus?.carreras}
      pilaresMediosIniciales={preloadVersus?.pilaresMediosPorRegSexo}
    />
  );
}

export default function CompararPage({ searchParams }: CompararPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex flex-col items-center justify-center p-8 text-slate-500 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-xs font-bold">Cargando comparador de carreras DataROI…</p>
        </div>
      }
    >
      <CompararCargador searchParams={searchParams} />
    </Suspense>
  );
}
