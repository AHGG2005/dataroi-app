import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CarreraPerfilClient from '@/components/CarreraPerfilClient';
import {
  padCve,
  numSeguro,
  normalizarRegion,
  calcularVentanasTemporales,
  construirBenchmarksPrepaMap,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  calcularIndicadoresSatelite,
  esCeldaSateliteValida,
  construirVersionCorte
} from '@/lib/dataroiEngine';
import { getCarreraDetalleCacheado, BENCHMARK_VACIO } from '@/lib/dataroiServerData';
import {
  calcularScoreDataROIUniversal,
  formatearNombreCarreraEjecutivo
} from '@/lib/excelReportGenerator';

export const ensureStatic = 'navigation';

export async function generateStaticParams() {
  return [{ id: '061300' }];
}

function validarYNormalizarId(raw: string): string | null {
  const limpio = String(raw || '').trim();
  if (!limpio || !/^\d{1,6}$/.test(limpio)) return null;
  const cvePad = padCve(limpio);
  if (!cvePad || cvePad === '000000' || cvePad === '999999') return null;
  return cvePad;
}

function truncarPorPalabra(texto: string, maxChars: number): string {
  const limpio = String(texto || '').trim();
  if (limpio.length <= maxChars) return limpio;
  const sub = limpio.slice(0, maxChars);
  const ultimoEspacio = sub.lastIndexOf(' ');
  const corte = ultimoEspacio >= 10 ? sub.slice(0, ultimoEspacio) : sub;
  return `${corte.trim()}…`;
}

const fmtMoneda = (val: number) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(val || 0);

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cvePad = validarYNormalizarId(id);
  if (!cvePad) {
    return {
      title: 'Carrera no encontrada',
      robots: { index: false, follow: false }
    };
  }

  const payload = await getCarreraDetalleCacheado(cvePad);
  if (!payload || !payload.carreraInfo) {
    return {
      title: 'Carrera no encontrada',
      robots: { index: false, follow: false }
    };
  }

  const nombreEjecutivo =
    payload.carreraInfo.nombre_ejecutivo ||
    formatearNombreCarreraEjecutivo(cvePad, payload.carreraInfo.nombre_carrera);

  const satNac =
    payload.satelitesCarrera.find(
      s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === 0
    ) || payload.satelitesCarrera[0];

  if (!satNac || !esCeldaSateliteValida(satNac, 'nacional', 0)) {
    return {
      title: `${nombreEjecutivo} (${cvePad})`,
      robots: { index: false, follow: false }
    };
  }

  const ventanas = payload.ventanas || calcularVentanasTemporales([], payload.metaPipeline);
  const benchPrepa = construirBenchmarksPrepaMap(payload.prepaRows, ventanas, payload.satPrepaRows);
  const sueldoPrepaNac = benchPrepa.nacional.sueldo_prepa[0];

  const seriesNac0 = payload.prediccionesCarrera.filter(
    r => normalizarRegion(r.cve_ent) === 'nacional' && Number(r.sexo ?? 0) === 0
  );
  const seriesNacAlt = payload.prediccionesCarrera.filter(
    r => normalizarRegion(r.cve_ent) === 'nacional'
  );
  const serieUsar = seriesNac0.length > 0 ? seriesNac0 : seriesNacAlt;

  const sueldoMensual = calcularSueldoConsolidadoCelda(serieUsar, ventanas, 15000);
  const tendencia = clasificarTendenciaRealDinamica(serieUsar, ventanas);
  const fEmp = serieUsar.filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));
  const loteEmp = fEmp.length > 0 ? fEmp : serieUsar;
  const sumaPea = loteEmp.reduce((a, r) => a + numSeguro(r.poblacion_activa_total, 0), 0);
  const sumaDes = loteEmp.reduce((a, r) => a + numSeguro(r.desempleados_reales, 0), 0);
  const desempPct = sumaPea > 0 ? Number(Math.max(0, (sumaDes / sumaPea) * 100).toFixed(1)) : 3.5;
  const filaRec = serieUsar.find(r => Number(r.anio) === ventanas.anioMax) || serieUsar[serieUsar.length - 1];
  const satPct = Math.round(numSeguro(filaRec?.indice_saturacion_pct, 92));

  const benchCtx = payload.benchmarksSatPorRegSexo['nacional_0'] || BENCHMARK_VACIO;
  const ind = calcularIndicadoresSatelite({
    sat: satNac,
    sueldoMensual,
    sueldoPrepa: sueldoPrepaNac,
    mediaEstratoContexto: benchCtx.indice_privilegio,
    mediaNepotismoContexto: benchCtx.pct_nepotismo
  });
  const evalScore = calcularScoreDataROIUniversal({
    Prima_vs_Prepa_Pct: ind.primaPrepaPct,
    Desempleo_Abierto_Pct: desempPct,
    Saturacion_ANUIES_Pct: satPct,
    Empleo_Calidad_OIT_Pct: ind.calidadOitPct,
    Formalidad_Total_Pct: ind.formalidadTotalPct,
    Meritocracia_Pct: ind.meritocraciaPct,
    Blindaje_IA_Pct: ind.blindajeIAPct,
    Cambio_Real_PostPandemia_Pct: tendencia.cambioRealPct,
    Tendencia_Codigo: tendencia.codigo,
    Empleo_Unico_Pct: ind.pctEmpleoUnico,
    Arraigo_Local_Pct: ind.pctArraigoLocal
  });

  const primaTxt = ind.primaPrepaPct >= 0 ? `+${ind.primaPrepaPct}%` : `${ind.primaPrepaPct}%`;
  const titleRaw = `${nombreEjecutivo}: salario y ROI`;
  const titleBase = titleRaw.length <= 42 ? titleRaw : `${truncarPorPalabra(nombreEjecutivo, 28)}: salario y ROI`;
  const titleOg = `${titleBase} | DataROI México`;
  const description = `Sueldo promedio ${fmtMoneda(sueldoMensual)} MXN/mes (${primaTxt} vs. Prepa), calificación ${evalScore.scoreEntero}/100 y retorno (${payload.metaPipeline.etiqueta_corte}) con datos INEGI y ANUIES.`;

  return {
    title: titleBase,
    description,
    alternates: {
      canonical: `/carrera/${cvePad}`
    },
    openGraph: {
      title: titleOg,
      description,
      url: `/carrera/${cvePad}`,
      type: 'article',
      locale: 'es_MX',
      siteName: 'DataROI México',
      images: ['/opengraph-image']
    },
    twitter: {
      card: 'summary_large_image',
      title: titleOg,
      description,
      images: ['/opengraph-image']
    }
  };
}

export default async function CarreraPerfilPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cvePad = validarYNormalizarId(id);
  if (!cvePad) {
    notFound();
  }

  const payload = await getCarreraDetalleCacheado(cvePad);
  if (!payload || !payload.carreraInfo) {
    notFound();
  }

  const versionCorte = construirVersionCorte(payload.metaPipeline);

  return (
    <main className="font-sans p-4 md:px-8 md:py-5">
      <CarreraPerfilClient key={cvePad} initialData={payload} versionCorte={versionCorte} />
    </main>
  );
}
