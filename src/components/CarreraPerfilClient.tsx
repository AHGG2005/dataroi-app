"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  leerEstadoDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  REGIONES_META,
  EVENTO_DATOS_ACTUALIZADOS,
  DATAROI_VERSION_ACTUAL,
  type CodigoGenero,
  type RegionClave,
  type DimCarreraRow,
  type BenchmarkPrepaRow,
  type SatelitePrepaRow,
  type MetaPipelineInfo,
  type VentanasTemporales,
  construirBenchmarksPrepaMap,
  construirSatelitesPrepaMap,
  obtenerSemestresDefault,
  padCve
} from '@/lib/dataroiEngine';
import type {
  CarreraDetallePayload,
  RangosDinamicosSatelites,
  LugaresRankingCarreraCell
} from '@/lib/dataroiServerData';
import {
  BENCHMARK_VACIO_FICHA,
  formatoMoneda,
  formatoMonedaCorta,
  calcularMetricasMercadoPorRegion,
  calcularContextoFichaCarrera,
  parsearQueryCarrera,
  obtenerMediasMercadoPorRegion,
  resolverSatelitesCarrera,
  construirUrlRetornoDescubridor,
  type TipoUniversidadROI,
  type NivelTrabajoEstudio,
  type SeccionFichaId
} from '@/lib/carreraDiagnostico';
import {
  exportarFichaCarreraExcel,
  exportarFichaCarreraCSV,
  exportarFichaCarreraPDF
} from '@/lib/carreraExportadores';
import GraficaPredictiva, {
  type ResumenMercadoRegion,
  type ModoGeneroEstricto
} from '@/components/GraficaPredictiva';
import MicroAyuda from '@/components/MicroAyuda';
import EmbudoAnuiesChart from '@/components/charts/EmbudoAnuiesChart';
import BarraAccionesReporte from '@/components/carrera/BarraAccionesReporte';
import SimuladorRoiSection from '@/components/carrera/SimuladorRoiSection';
import CostosOcultosIaSection from '@/components/carrera/CostosOcultosIaSection';
import ProgresionEdadSection from '@/components/carrera/ProgresionEdadSection';
import TermometrosRegionalesCard from '@/components/carrera/TermometrosRegionalesCard';
import CalidadEmpleadoresCard from '@/components/carrera/CalidadEmpleadoresCard';
import PrestacionesBarrerasSection from '@/components/carrera/PrestacionesBarrerasSection';
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  Scale,
  AlertCircle,
  MapPin,
  Compass,
  Users,
  Lock,
  ThumbsUp,
  AlertTriangle
} from 'lucide-react';

const COLORES_SLOTS_VERSUS = [
  { hex: '#2563EB', simbolo: '●', btnClass: 'bg-blue-600 text-white border-blue-600 shadow-xs' },
  { hex: '#BE185D', simbolo: '■', btnClass: 'bg-pink-700 text-white border-pink-700 shadow-xs' },
  { hex: '#C2410C', simbolo: '◆', btnClass: 'bg-orange-700 text-white border-orange-700 shadow-xs' }
];

function CarreraQuerySync({
  costosRoi,
  semestresDefault,
  onSyncFromQuery
}: {
  costosRoi: MetaPipelineInfo['costos_roi'];
  semestresDefault: number;
  onSyncFromQuery: (vals: {
    region?: RegionClave;
    genero?: ModoGeneroEstricto;
    vinoDeDescubridor: boolean;
    uni?: TipoUniversidadROI;
    gaveta?: boolean;
    sem?: number;
    col?: number;
    tit?: number;
    trab?: NivelTrabajoEstudio;
    gasto?: 'estandar' | 'supervivencia';
  }) => void;
}) {
  const searchParams = useSearchParams();
  const appliedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = searchParams.toString();
    if (appliedRef.current === key) return;
    appliedRef.current = key;
    const parsed = parsearQueryCarrera(searchParams, costosRoi, semestresDefault);
    if (parsed.hasParams) {
      onSyncFromQuery(parsed);
    }
  }, [searchParams, costosRoi, semestresDefault, onSyncFromQuery]);

  return null;
}

export default function CarreraPerfilClient({ initialData }: { initialData: CarreraDetallePayload }) {
  const [payloadData, setPayloadData] = useState<CarreraDetallePayload>(initialData);
  const cve_carrera = padCve(payloadData.carreraInfo.cve_carrera);
  const metaPipeline = payloadData.metaPipeline;
  const carreraInfo: DimCarreraRow = payloadData.carreraInfo;
  const prepaRows: BenchmarkPrepaRow[] = payloadData.prepaRows;
  const satPrepaRows: SatelitePrepaRow[] = payloadData.satPrepaRows;
  const ventanas: VentanasTemporales = payloadData.ventanas;
  const satelitesCarrera = payloadData.satelitesCarrera;
  const filasPrediccionesCarrera = payloadData.prediccionesCarrera;
  const benchmarksSatPorRegSexo = payloadData.benchmarksSatPorRegSexo;
  const mediasMercadoPorRegionPorSexo = payloadData.mediasMercadoPorRegionPorSexo;
  const rangosDinamicosSatelites: RangosDinamicosSatelites = payloadData.rangosDinamicosSatelites;
  const lugaresRankingPorRegSexo: Record<string, LugaresRankingCarreraCell> = payloadData.lugaresRankingPorRegSexo;
  const perfilEdadAnuiesCarrera = payloadData.perfilEdadAnuiesCarrera || [];
  const costoOculto = payloadData.costoOculto || null;

  const semestresDefaultCarrera = obtenerSemestresDefault(cve_carrera, carreraInfo.semestres_default);

  const [vinoDeDescubridor, setVinoDeDescubridor] = useState<boolean>(false);
  const [regionActiva, setRegionActiva] = useState<RegionClave>('nacional');
  const [modoGenero, setModoGenero] = useState<ModoGeneroEstricto>('total');

  const [tipoUniROI, setTipoUniROI] = useState<TipoUniversidadROI>('publica');
  const [gavetaROIAbierta, setGavetaROIAbierta] = useState<boolean>(false);
  const [tasaDescuentoRealPct, setTasaDescuentoRealPct] = useState<number>(4.5);
  const [semestresROI, setSemestresROI] = useState<number>(semestresDefaultCarrera);
  const [colegiaturaMensualROI, setColegiaturaMensualROI] = useState<number>(
    metaPipeline.costos_roi.publica.colegiatura_mensual
  );
  const [costoTitulacionROI, setCostoTitulacionROI] = useState<number>(
    metaPipeline.costos_roi.publica.titulacion
  );
  const [nivelTrabajoEstudio, setNivelTrabajoEstudio] = useState<NivelTrabajoEstudio>(0);
  const [modoGastoOculto, setModoGastoOculto] = useState<'estandar' | 'supervivencia'>('estandar');

  const [urlRetornoDescubridor, setUrlRetornoDescubridor] = useState<string>('/descubrir?region=nacional&genero=total');
  const [cvesVersus, setCvesVersus] = useState<string[]>([]);
  const [enlaceCopiado, setEnlaceCopiado] = useState<boolean>(false);
  const [statsMercado, setStatsMercado] = useState<ResumenMercadoRegion | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [tabMovil, setTabMovil] = useState<SeccionFichaId | 'todas'>('resumen-roi');
  const [esEscritorio, setEsEscritorio] = useState(true);
  const [enImpresion, setEnImpresion] = useState(false);
  const prevCvePropRef = useRef<string>(padCve(initialData.carreraInfo.cve_carrera));

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const actualizarBp = () => setEsEscritorio(mq.matches);
    actualizarBp();
    mq.addEventListener('change', actualizarBp);

    const onBeforePrint = () => setEnImpresion(true);
    const onAfterPrint = () => setEnImpresion(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      mq.removeEventListener('change', actualizarBp);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  useEffect(() => {
    const nextCve = padCve(initialData.carreraInfo.cve_carrera);
    setPayloadData(initialData);
    if (prevCvePropRef.current !== nextCve) {
      prevCvePropRef.current = nextCve;
      setStatsMercado(null);
      setTipoUniROI('publica');
      setGavetaROIAbierta(false);
      setSemestresROI(obtenerSemestresDefault(nextCve, initialData.carreraInfo.semestres_default));
      setColegiaturaMensualROI(initialData.metaPipeline.costos_roi.publica.colegiatura_mensual);
      setCostoTitulacionROI(initialData.metaPipeline.costos_roi.publica.titulacion);
      setModoGastoOculto('estandar');
    }
  }, [initialData]);

  const handleSyncFromQuery = useCallback((vals: {
    region?: RegionClave;
    genero?: ModoGeneroEstricto;
    vinoDeDescubridor: boolean;
    uni?: TipoUniversidadROI;
    gaveta?: boolean;
    sem?: number;
    col?: number;
    tit?: number;
    trab?: NivelTrabajoEstudio;
    gasto?: 'estandar' | 'supervivencia';
  }) => {
    if (vals.region) setRegionActiva(vals.region);
    if (vals.genero) setModoGenero(vals.genero);
    if (vals.vinoDeDescubridor) setVinoDeDescubridor(true);
    if (vals.uni) setTipoUniROI(vals.uni);
    if (typeof vals.gaveta === 'boolean') setGavetaROIAbierta(vals.gaveta);
    if (typeof vals.sem === 'number') setSemestresROI(vals.sem);
    if (typeof vals.col === 'number') setColegiaturaMensualROI(vals.col);
    if (typeof vals.tit === 'number') setCostoTitulacionROI(vals.tit);
    if (typeof vals.trab === 'number') setNivelTrabajoEstudio(vals.trab);
    if (vals.gasto) setModoGastoOculto(vals.gasto);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (document.referrer && document.referrer.includes('/descubrir')) {
      setVinoDeDescubridor(true);
    }
    const syncVersus = () => {
      const nueva = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
      setCvesVersus(prev => (prev.join(',') === nueva.join(',') ? prev : nueva));
    };
    const onDataUpdated = () => setReloadTick(t => t + 1);
    syncVersus();
    window.addEventListener(EVENTO_VERSUS_SYNC, syncVersus);
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    return () => {
      window.removeEventListener(EVENTO_VERSUS_SYNC, syncVersus);
      window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    };
  }, []);

  useEffect(() => {
    if (reloadTick <= 0) return;
    let cancelado = false;
    setStatsMercado(null);
    async function recargarTrasIngesta() {
      try {
        const res = await fetch(`/api/datos/carrera/${encodeURIComponent(cve_carrera)}?v=${reloadTick}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        const fresh: CarreraDetallePayload = await res.json();
        if (!cancelado && fresh?.carreraInfo) {
          setPayloadData(fresh);
        }
      } catch {
        // Mantener estado actual si falla recarga en segundo plano
      }
    }
    recargarTrasIngesta();
    return () => {
      cancelado = true;
    };
  }, [reloadTick, cve_carrera]);

  const handleToggleCompararActual = () => {
    const nuevaLista = toggleCarreraComparadorGlobal(cve_carrera);
    setCvesVersus(nuevaLista);
  };

  const seleccionarTipoUni = (nuevoTipo: TipoUniversidadROI) => {
    setTipoUniROI(nuevoTipo);
    const cfg = metaPipeline.costos_roi;
    if (nuevoTipo === 'publica') {
      setColegiaturaMensualROI(cfg.publica.colegiatura_mensual);
      setCostoTitulacionROI(cfg.publica.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else if (nuevoTipo === 'privada_media') {
      setColegiaturaMensualROI(cfg.privada_media.colegiatura_mensual);
      setCostoTitulacionROI(cfg.privada_media.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else if (nuevoTipo === 'privada_elite') {
      setColegiaturaMensualROI(cfg.privada_elite.colegiatura_mensual);
      setCostoTitulacionROI(cfg.privada_elite.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else {
      setGavetaROIAbierta(true);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('region', regionActiva);
      url.searchParams.set('genero', modoGenero);
      url.searchParams.set('uni', tipoUniROI);
      if (tipoUniROI === 'personalizada' || gavetaROIAbierta) {
        url.searchParams.set('sem', String(semestresROI));
        url.searchParams.set('col', String(colegiaturaMensualROI));
        url.searchParams.set('tit', String(costoTitulacionROI));
        url.searchParams.set('trab', String(nivelTrabajoEstudio));
      } else {
        url.searchParams.delete('sem');
        url.searchParams.delete('col');
        url.searchParams.delete('tit');
        url.searchParams.delete('trab');
      }
      if (modoGastoOculto === 'supervivencia') {
        url.searchParams.set('gasto', 'supervivencia');
      } else {
        url.searchParams.delete('gasto');
      }
      window.history.replaceState({}, '', url.toString());
    }, 250);

    try {
      setUrlRetornoDescubridor(
        construirUrlRetornoDescubridor(regionActiva, modoGenero, sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR))
      );
    } catch {
      setUrlRetornoDescubridor(`/descubrir?region=${regionActiva}&genero=${modoGenero}`);
    }

    return () => window.clearTimeout(timer);
  }, [regionActiva, modoGenero, tipoUniROI, gavetaROIAbierta, semestresROI, colegiaturaMensualROI, costoTitulacionROI, nivelTrabajoEstudio, modoGastoOculto]);

  const handleStatsChange = useCallback((nuevosStats: ResumenMercadoRegion) => {
    setStatsMercado(nuevosStats);
  }, []);

  const benchmarksPrepa = useMemo(
    () => construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows),
    [prepaRows, ventanas, satPrepaRows]
  );

  const satelitesPrepaMap = useMemo(
    () => construirSatelitesPrepaMap(satPrepaRows),
    [satPrepaRows]
  );

  const codigoSexo: CodigoGenero = modoGenero === 'hombres' ? 1 : modoGenero === 'mujeres' ? 2 : 0;

  const mediasMercadoPorRegion = useMemo(
    () => obtenerMediasMercadoPorRegion(mediasMercadoPorRegionPorSexo, codigoSexo),
    [mediasMercadoPorRegionPorSexo, codigoSexo]
  );

  const metricasMercadoPorRegion = useMemo(
    () => calcularMetricasMercadoPorRegion(filasPrediccionesCarrera, codigoSexo, ventanas),
    [filasPrediccionesCarrera, codigoSexo, ventanas]
  );

  const { benchContextual, benchNacionalFijo } = useMemo(() => ({
    benchContextual: benchmarksSatPorRegSexo[`${regionActiva}_${codigoSexo}`] || BENCHMARK_VACIO_FICHA,
    benchNacionalFijo: benchmarksSatPorRegSexo[`nacional_${codigoSexo}`] || BENCHMARK_VACIO_FICHA
  }), [benchmarksSatPorRegSexo, regionActiva, codigoSexo]);

  const {
    sateliteActual,
    obtenerSateliteRegion,
    tieneMuestraCelda,
    carreraCertificadaNacional
  } = useMemo(
    () => resolverSatelitesCarrera(satelitesCarrera, regionActiva, codigoSexo),
    [satelitesCarrera, regionActiva, codigoSexo]
  );

  useEffect(() => {
    if (satelitesCarrera.length > 0 && modoGenero !== 'total') {
      const sx: CodigoGenero = modoGenero === 'hombres' ? 1 : 2;
      if (!tieneMuestraCelda(regionActiva, sx)) {
        setModoGenero('total');
      }
    }
  }, [regionActiva, modoGenero, satelitesCarrera, tieneMuestraCelda]);

  if (!carreraCertificadaNacional) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs max-w-md">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h1 className="text-xl font-black text-slate-900 mb-2">
            Carrera sin muestra estadística certificada
          </h1>
          <p className="text-xs text-slate-500 mb-6">
            La carrera <strong>{carreraInfo.nombre_carrera} ({cve_carrera})</strong> fue excluida del catálogo auditado por no alcanzar el mínimo muestral nacional de 180 encuestados físicos en la ENOE.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al Catálogo
          </Link>
        </div>
      </div>
    );
  }

  const ctx = calcularContextoFichaCarrera({
    cve_carrera,
    carreraInfo,
    metaPipeline,
    ventanas,
    regionActiva,
    modoGenero,
    codigoSexo,
    semestresDefaultCarrera,
    semestresROI,
    colegiaturaMensualROI,
    costoTitulacionROI,
    nivelTrabajoEstudio,
    modoGastoOculto,
    tasaDescuentoRealPct,
    benchmarksPrepa,
    satelitesPrepaMap,
    mediasMercadoPorRegion,
    metricasMercadoPorRegion,
    benchContextual,
    sateliteActual,
    obtenerSateliteRegion,
    tieneMuestraCelda,
    filasPrediccionesCarrera,
    benchmarksSatPorRegSexo,
    perfilEdadAnuiesCarrera,
    costoOculto,
    statsMercado
  });

  const compartirAnalisis = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `DataROI (${metaPipeline.etiqueta_corte}) | ${ctx.nombreEjecutivoCarrera} (${ctx.regionCortoUI})`,
          text: `Calificación DataROI ${ctx.scoreEnteroActual}/100 y radiografía salarial de ${ctx.nombreEjecutivoCarrera} en ${REGIONES_META[regionActiva].nombre}.`,
          url
        });
        return;
      } catch {
        // Fallback al portapapeles
      }
    }
    await navigator.clipboard.writeText(url);
    setEnlaceCopiado(true);
    setTimeout(() => setEnlaceCopiado(false), 2200);
  };

  const corteSlug = metaPipeline.etiqueta_corte.replace(/\s+/g, '_');
  const exportParams = {
    ctx,
    cve_carrera,
    carreraInfo,
    metaPipeline,
    ventanas,
    regionActiva,
    codigoSexo,
    modoGenero,
    costoOculto,
    sateliteActual,
    benchContextual,
    rangosDinamicosSatelites,
    lugaresRankingPorRegSexo,
    semestresDefaultCarrera,
    semestresROI,
    nivelTrabajoEstudio,
    tasaDescuentoRealPct,
    statsMercado,
    corteSlug
  };

  const exportarFichaExcel = () => exportarFichaCarreraExcel(exportParams);
  const exportarFichaCSV = () => exportarFichaCarreraCSV(exportParams);
  const descargarPDFEjecutivoCarrera = () => exportarFichaCarreraPDF(exportParams);

  const rAnillo = 25;
  const circAnillo = 2 * Math.PI * rAnillo;
  const offsetAnillo = circAnillo - (Math.max(0, Math.min(100, ctx.scoreEnteroActual)) / 100) * circAnillo;

  const idxVersusActual = cvesVersus.indexOf(cve_carrera);
  const estaEnVersus = idxVersusActual !== -1;
  const topeVersus = !estaEnVersus && cvesVersus.length >= 3;
  const slotVersusEstilo = estaEnVersus ? COLORES_SLOTS_VERSUS[idxVersusActual] || COLORES_SLOTS_VERSUS[0] : null;
  const primaEntero = Math.round(ctx.premioVsPrepaActivo);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-14">
      <Suspense fallback={null}>
        <CarreraQuerySync
          costosRoi={ctx.costosRoi}
          semestresDefault={semestresDefaultCarrera}
          onSyncFromQuery={handleSyncFromQuery}
        />
      </Suspense>

      <BarraAccionesReporte
        vinoDeDescubridor={vinoDeDescubridor}
        urlRetornoDescubridor={urlRetornoDescubridor}
        estaEnVersus={estaEnVersus}
        topeVersus={topeVersus}
        idxVersusActual={idxVersusActual}
        slotVersusEstilo={slotVersusEstilo}
        enlaceCopiado={enlaceCopiado}
        onToggleComparar={handleToggleCompararActual}
        onCompartir={compartirAnalisis}
        onExportarExcel={exportarFichaExcel}
        onExportarCSV={exportarFichaCSV}
        onExportarPDF={descargarPDFEjecutivoCarrera}
      />

      {/* PISO 1: CINTA EJECUTIVA OSCURA */}
      <div className={`print-avoid-break bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-3xl border border-slate-800 border-t-4 ${ctx.semaforoScoreActual.topBorderClass || 'border-t-emerald-500'} shadow-lg p-6 md:p-7`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center gap-3">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-800/95 text-slate-100 border border-slate-600/80 font-mono">
                  CVE: {cve_carrera}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-500/20 text-blue-200 border border-blue-400/40">
                  Corte {metaPipeline.etiqueta_corte}
                </span>
                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 ${
                  ctx.riesgoIA <= 40
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                    : ctx.riesgoIA <= 65
                      ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/50'
                }`}>
                  {ctx.riesgoIA <= 40 ? <ShieldCheck className="w-3 h-3" aria-hidden="true" /> : <ShieldAlert className="w-3 h-3" aria-hidden="true" />}
                  Blindaje IA: {100 - ctx.riesgoIA}% (Riesgo {ctx.riesgoIA}%)
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-snug">
                    {ctx.nombreEjecutivoCarrera}
                  </h1>

                  {ctx.tieneSubtituloOficial && (
                    <p className="text-[11px] font-medium text-slate-300 mt-1 leading-snug">
                      Catálogo CMPE INEGI: {carreraInfo.nombre_carrera}
                    </p>
                  )}
                </div>

                <div
                  role="img"
                  aria-label={`Calificación Integral DataROI en ${ctx.regionCortoUI}: ${ctx.scoreEnteroActual} de 100 puntos, Grado ${ctx.semaforoScoreActual.grado}, ${ctx.semaforoScoreActual.etiqueta}`}
                  title={`Calificación Integral DataROI en ${ctx.regionCortoUI} (${ctx.etiquetaGeneroActual}): ${ctx.scoreEnteroActual}/100`}
                  className="p-3 rounded-2xl bg-slate-800/90 border border-slate-700 ring-1 ring-white/10 flex items-center gap-3 shrink-0 shadow-md self-start"
                >
                  <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                    <svg className="w-16 h-16 -rotate-90" viewBox="0 0 62 62" aria-hidden="true">
                      <circle cx="31" cy="31" r={rAnillo} fill="rgba(15, 23, 42, 0.75)" stroke="rgba(148, 163, 184, 0.22)" strokeWidth="5.2" />
                      <circle
                        cx="31"
                        cy="31"
                        r={rAnillo}
                        fill="none"
                        stroke={ctx.semaforoScoreActual.colorHex}
                        strokeWidth="5.2"
                        strokeLinecap="round"
                        strokeDasharray={circAnillo}
                        strokeDashoffset={offsetAnillo}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                      <span className="text-xl font-black text-white tracking-tight">{ctx.scoreEnteroActual}</span>
                      <span className="text-[11px] font-bold text-slate-300">/100</span>
                    </div>
                  </div>
                  <div className="pr-1">
                    <span className="block text-[11px] font-black uppercase tracking-wider text-slate-300 leading-none">
                      Calificación DataROI
                    </span>
                    <span
                      className="block text-xs font-black mt-1 leading-none"
                      style={{ color: ctx.semaforoScoreActual.grado === 'A' ? '#34D399' : ctx.semaforoScoreActual.grado === 'B' ? '#FBBF24' : '#FB7185' }}
                    >
                      {ctx.semaforoScoreActual.etiqueta}
                    </span>
                    <span className="block text-[11px] font-bold text-slate-200 mt-1 leading-none">
                      Grado {ctx.semaforoScoreActual.grado} · {ctx.regionCortoUI}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Salario Mensual Consolidado
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl xl:text-3xl font-black text-white">
                    {statsMercado ? formatoMoneda(statsMercado.sueldoActivo) : formatoMoneda(ctx.sueldoParaRadar)}
                  </span>
                  <span className="text-xs font-bold text-slate-400">/mes</span>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">vs. Prepa ({formatoMonedaCorta(ctx.sueldoPrepaParaROI)}):</span>
                  <span className={`font-black px-2 py-0.5 rounded-md border ${
                    primaEntero >= 0
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                  }`}>
                    {primaEntero >= 0 ? `+${primaEntero}%` : `${primaEntero}%`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Bono anual: <strong className="text-emerald-300 font-bold">
                    {ctx.bonoAnualROI >= 0 ? `+${formatoMoneda(ctx.bonoAnualROI)}/año` : `${formatoMoneda(ctx.bonoAnualROI)}/año`}
                  </strong>
                </p>
                {ctx.sueldoP50Carrera != null && ctx.sueldoP50Carrera > 0 && (
                  <div className="pt-1.5 border-t border-slate-700/60 flex items-start justify-between gap-1.5 text-[11px] text-slate-200 leading-snug">
                    <span>
                      Mediana (P50): <strong className="text-white font-black">{formatoMoneda(ctx.sueldoP50Carrera)}</strong>
                      {ctx.sueldoP25Carrera != null && ctx.sueldoP75Carrera != null
                        ? ` · Rango P25–P75: ${formatoMonedaCorta(ctx.sueldoP25Carrera)}–${formatoMonedaCorta(ctx.sueldoP75Carrera)}`
                        : ''}
                    </span>
                    <MicroAyuda termino="mediana_cuartiles" tone="dark" />
                  </div>
                )}
                {ctx.canastasCarrera !== null && (
                  <div className="pt-1.5 border-t border-slate-700/60 flex items-start justify-between gap-1.5 text-[11px] text-slate-200 leading-snug">
                    <span>
                      Cubre <strong className="text-white font-black">{ctx.canastasCarrera} Canastas Básicas Urbanas</strong>
                      {ctx.canastasPrepa !== null ? ` (vs. ${ctx.canastasPrepa} con Solo Prepa)` : ''}
                    </span>
                    <MicroAyuda termino="canasta_basica" tone="dark" />
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Empleo Estable con Prestaciones
                </span>
                <span className="text-2xl xl:text-3xl font-black text-sky-400">
                  {Math.round(ctx.tasaEmpleoCalidadPct)}%
                </span>
                <span className="text-[11px] text-slate-300 block mt-0.5">
                  Entre trabajadores asalariados
                </span>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs space-y-1.5">
                {ctx.diffCalidadVsPrepa !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">vs. Prepa ({Math.round(ctx.calidadEstablePrepa!)}%):</span>
                    <span className={`font-black px-2 py-0.5 rounded-md border text-[11px] ${
                      ctx.diffCalidadVsPrepa >= 0
                        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                        : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                    }`}>
                      {ctx.diffCalidadVsPrepa >= 0 ? `+${ctx.diffCalidadVsPrepa}` : ctx.diffCalidadVsPrepa} pts
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">vs. Media Lic.:</span>
                  <strong className={ctx.diffCalidadVsMediaLic >= 0 ? 'text-sky-300 font-black' : 'text-amber-300 font-black'}>
                    {ctx.diffCalidadVsMediaLic >= 0 ? `+${ctx.diffCalidadVsMediaLic}` : ctx.diffCalidadVsMediaLic} pts
                  </strong>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5 mb-1">
                  Índice de Saturación
                  <MicroAyuda termino="saturacion" tone="dark" />
                </span>
                <span className="text-2xl xl:text-3xl font-black text-white block">
                  {`${ctx.saturacionSegura.toFixed(0)}%`}
                </span>
                <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md border ${ctx.diagSat.claseDark}`}>
                  {ctx.diagSat.texto}
                </span>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs flex items-center justify-between">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  En el mercado laboral:
                  <MicroAyuda termino="pea" tone="dark" />
                </span>
                <strong className="font-black text-white">{ctx.peaTotal.toLocaleString('es-MX')}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BARRA DE CONTROL REGIONAL Y DE GÉNERO */}
      <div className="no-print bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selector de Macro-Región">
          <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 mr-1">
            <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" /> Macro-Región:
          </span>
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {REGIONES_ORDEN.map((reg) => {
              const activa = regionActiva === reg;
              const habilitada = tieneMuestraCelda(reg, codigoSexo);
              const labelReg = reg === 'nacional' ? 'Nacional' : REGIONES_META[reg].corto;
              return (
                <button
                  key={reg}
                  disabled={!habilitada}
                  aria-pressed={activa}
                  onClick={() => habilitada && setRegionActiva(reg)}
                  title={!habilitada ? `Muestra INEGI insuficiente en ${labelReg} para este perfil` : REGIONES_META[reg].nombre}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 inline-flex items-center gap-1 ${
                    !habilitada
                      ? 'text-slate-400 opacity-50 cursor-not-allowed'
                      : activa
                        ? 'bg-blue-600 text-white shadow-xs cursor-pointer'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 cursor-pointer'
                  }`}
                >
                  {!habilitada && <Lock className="w-3 h-3" aria-hidden="true" />}
                  {labelReg}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
          {ctx.nEncuestadosActivos > 0 && (
            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/70 inline-flex items-center gap-1.5">
              Muestra INEGI: <strong className="text-slate-900 font-black">{ctx.nEncuestadosActivos.toLocaleString('es-MX')} encuestados</strong>
            </span>
          )}

          <div className="flex items-center gap-2" role="group" aria-label="Selector de Perspectiva de Género">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" /> Perfil:
            </span>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              {([
                { id: 'total' as ModoGeneroEstricto, sx: 0 as CodigoGenero, label: 'Total General' },
                { id: 'mujeres' as ModoGeneroEstricto, sx: 2 as CodigoGenero, label: 'Solo Mujeres' },
                { id: 'hombres' as ModoGeneroEstricto, sx: 1 as CodigoGenero, label: 'Solo Hombres' }
              ]).map((op) => {
                const act = modoGenero === op.id;
                const disp = tieneMuestraCelda(regionActiva, op.sx);
                return (
                  <button
                    key={op.id}
                    disabled={!disp}
                    aria-pressed={act}
                    onClick={() => disp && setModoGenero(op.id)}
                    title={!disp ? `Muestra INEGI insuficiente para ${op.label} en ${ctx.regionCortoUI}` : op.label}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 inline-flex items-center gap-1 ${
                      !disp
                        ? 'text-slate-400 opacity-50 cursor-not-allowed'
                        : act
                          ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 cursor-pointer'
                    }`}
                  >
                    {!disp && <Lock className="w-3 h-3" aria-hidden="true" />}
                    {op.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ÍNDICE PEGAJOSO / PESTAÑAS MÓVILES DE 4 SECCIONES */}
      <nav
        aria-label="Secciones de la ficha técnica"
        style={{ top: 'var(--dataroi-nav-h, 0px)' }}
        className="no-print sticky z-30 transition-[top] duration-200 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-1 shadow-xs"
      >
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap">
          {([
            { id: 'resumen-roi' as SeccionFichaId, label: 'Resumen y ROI' },
            { id: 'salario-pilares' as SeccionFichaId, label: 'Salario y Pilares' },
            { id: 'regiones-empleo' as SeccionFichaId, label: 'Regiones y Empleo' },
            { id: 'prestaciones-barreras' as SeccionFichaId, label: 'Prestaciones y Barreras' }
          ]).map((sec) => {
            const activaMovil = tabMovil === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  if (esEscritorio) {
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } else {
                    setTabMovil(sec.id);
                  }
                }}
                aria-pressed={!esEscritorio ? activaMovil : undefined}
                className={`shrink-0 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  !esEscritorio && activaMovil
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 md:bg-transparent text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {sec.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setTabMovil(prev => (prev === 'todas' ? 'resumen-roi' : 'todas'))}
            aria-pressed={tabMovil === 'todas'}
            className={`md:hidden shrink-0 ml-auto px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-colors cursor-pointer ${
              tabMovil === 'todas'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tabMovil === 'todas' ? 'Pestañas' : 'Ver todo'}
          </button>
        </div>
      </nav>

      {/* SECCIÓN 1: SÍNTESIS EJECUTIVA V2 + SIMULADOR DE ROI + COSTOS OCULTOS E IA */}
      <section
        id="resumen-roi"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'resumen-roi' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Scale className="w-5 h-5 text-blue-600" aria-hidden="true" />
                    Lo bueno y lo difícil de esta carrera
                  </h2>
                  <p className="text-xs text-slate-500">
                    Resumen comparado contra el promedio de otras licenciaturas en esta región y perfil.
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                  {ctx.totalHallazgos} Hallazgos Clave
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-xl p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 mb-2.5">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Fortalezas Comprobadas
                  </h3>
                  <ul className="space-y-2.5 text-xs text-slate-700">
                    {ctx.diagnosticoEjecutivo.topPros.map((pro, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" aria-hidden="true" />
                        <span className="font-medium">{pro}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5 mb-2.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    Riesgos a considerar
                  </h3>
                  <ul className="space-y-2.5 text-xs text-slate-700">
                    {ctx.diagnosticoEjecutivo.topContras.map((contra, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true" />
                        <span className="font-medium">{contra}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between text-[11px] mb-2">
                <span className="font-black uppercase tracking-wider text-slate-600">
                  Desglose de la Calificación Integral DataROI ({ctx.scoreEnteroActual}/100)
                </span>
                <span className={`font-black ${ctx.semaforoScoreActual.textClass}`}>
                  Grado {ctx.semaforoScoreActual.grado} · {ctx.semaforoScoreActual.etiqueta}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ctx.desglose6PilaresScore.map((pilar, idx) => (
                  <div key={idx} className="bg-white px-2.5 py-2 rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-bold text-slate-700 truncate">{pilar.label}</span>
                      <span className="font-black text-slate-900">{pilar.val}/100</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          pilar.val >= 70
                            ? 'bg-gradient-to-r from-emerald-700 to-emerald-500'
                            : pilar.val >= 55
                              ? 'bg-gradient-to-r from-blue-600 to-indigo-500'
                              : 'bg-gradient-to-r from-amber-600 to-amber-500'
                        }`}
                        style={{ width: `${Math.max(8, Math.min(100, pilar.val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SimuladorRoiSection
            key={cve_carrera}
            ctx={ctx}
            tipoUniROI={tipoUniROI}
            gavetaROIAbierta={gavetaROIAbierta}
            onToggleGavetaPersonalizar={() => {
              setTipoUniROI('personalizada');
              setGavetaROIAbierta(prev => !prev);
            }}
            onSeleccionarTipoUni={seleccionarTipoUni}
            modoGastoOculto={modoGastoOculto}
            onChangeModoGastoOculto={setModoGastoOculto}
            costoTitulacionROI={costoTitulacionROI}
            colegiaturaMensualROI={colegiaturaMensualROI}
            semestresROI={semestresROI}
            semestresDefaultCarrera={semestresDefaultCarrera}
            nivelTrabajoEstudio={nivelTrabajoEstudio}
            onChangeColegiaturaPersonalizada={(val) => {
              setTipoUniROI('personalizada');
              setColegiaturaMensualROI(val);
            }}
            onChangeSemestresPersonalizados={(val) => {
              setTipoUniROI('personalizada');
              setSemestresROI(val);
            }}
            onChangeTitulacionPersonalizada={(val) => {
              setTipoUniROI('personalizada');
              setCostoTitulacionROI(val);
            }}
            onChangeNivelTrabajoPersonalizado={(val) => {
              setTipoUniROI('personalizada');
              setNivelTrabajoEstudio(val);
            }}
            tasaDescuentoRealPct={tasaDescuentoRealPct}
            onChangeTasaDescuentoRealPct={setTasaDescuentoRealPct}
          />
        </div>

        <CostosOcultosIaSection
          key={cve_carrera}
          ctx={ctx}
          costoOculto={costoOculto}
          modoGastoOculto={modoGastoOculto}
          semestresDefaultCarrera={semestresDefaultCarrera}
        />
      </section>

      {/* SECCIÓN 2: CURVA SALARIAL (65%) + LOLLIPOP 6 PILARES (35%) + EDAD Y ANUIES */}
      <section
        id="salario-pilares"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'salario-pilares' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 print-avoid-break">
            {(esEscritorio || enImpresion || tabMovil === 'salario-pilares' || tabMovil === 'todas') && (
              <GraficaPredictiva
                cve_carrera={cve_carrera}
                regionActiva={regionActiva}
                modoGenero={modoGenero}
                benchmarksPrepaExterno={benchmarksPrepa}
                metaPipelineExterno={metaPipeline}
                prediccionesExternas={filasPrediccionesCarrera}
                onStatsChange={handleStatsChange}
              />
            )}
          </div>

          <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between space-y-4">
            <div>
              <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2 mb-1">
                <Compass className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Desempeño en 6 Pilares (0–100)</span>
              </h2>
              <p className="text-xs text-slate-600 mb-3">
                Nodo de la carrera frente a la marca vertical de media en {ctx.regionCortoUI}, ordenados por peso.
              </p>
            </div>

            <div className="space-y-3.5">
              {ctx.datosPilaresLollipop.map((d) => {
                const leftTallo = Math.min(d.Carrera, d['Media Contextual']);
                const widthTallo = Math.abs(d.Carrera - d['Media Contextual']);
                const colorTallo =
                  d.diff >= 3 ? 'bg-emerald-700' : d.diff <= -3 ? 'bg-amber-700' : 'bg-blue-600';
                const badgeSem =
                  d.diff >= 3
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : d.diff <= -3
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <div key={d.key} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-bold text-slate-800">
                        {d.nombreCorto}{' '}
                        <span className="text-[11px] font-semibold text-slate-600">({d.pesoPct}%)</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${badgeSem}`}>
                          {d.diff > 0 ? `+${d.diff}` : d.diff} vs. media ({d['Media Contextual']})
                        </span>
                        <span className="font-black text-slate-950 min-w-[3.2rem] text-right">
                          {d.Carrera}/100
                        </span>
                      </div>
                    </div>

                    <div className="relative h-5 flex items-center">
                      <div className="w-full h-2 rounded-full bg-slate-200/80 relative">
                        <div
                          className={`absolute top-0 bottom-0 rounded-full transition-all duration-500 ${colorTallo}`}
                          style={{ left: `${leftTallo}%`, width: `${Math.max(1.5, widthTallo)}%` }}
                        />
                      </div>
                      <div
                        title={`Media contextual: ${d['Media Contextual']}/100`}
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-950 -translate-x-1/2 z-10"
                        style={{ left: `${d['Media Contextual']}%` }}
                      />
                      <div
                        title={`${d.label}: ${d.Carrera}/100`}
                        className={`absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs -translate-x-1/2 z-20 ${colorTallo}`}
                        style={{ left: `${d.Carrera}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between text-[10px] font-bold text-slate-500 pt-1">
              <span>0</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100</span>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-0.5 h-3 bg-slate-950 inline-block" aria-hidden="true" />
                Marca vertical = Media contextual
              </span>
              <span className="font-bold text-slate-800">Calificación global: {ctx.scoreEnteroActual}/100</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
          <ProgresionEdadSection ctx={ctx} />
          <EmbudoAnuiesChart regionCorto={ctx.regionCortoUI} embudo={ctx.embudoAnuiesRegion} />
        </div>
      </section>

      {/* SECCIÓN 3: TERMÓMETROS REGIONALES + CALIDAD Y EMPLEADORES */}
      <section
        id="regiones-empleo"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'regiones-empleo' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <TermometrosRegionalesCard
            key={cve_carrera}
            ctx={ctx}
            regionActiva={regionActiva}
            onSelectRegion={setRegionActiva}
          />
          <CalidadEmpleadoresCard key={cve_carrera} ctx={ctx} />
        </div>
      </section>

      {/* SECCIÓN 4: ESCALERA DE PRESTACIONES + BARRERAS Y FRICCIÓN */}
      <section
        id="prestaciones-barreras"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'prestaciones-barreras' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
        <PrestacionesBarrerasSection
          key={cve_carrera}
          ctx={ctx}
          benchContextual={benchContextual}
          benchNacionalFijo={benchNacionalFijo}
          rangosDinamicosSatelites={rangosDinamicosSatelites}
          modoGenero={modoGenero}
        />
      </section>

      <footer className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-[11px] text-slate-600 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <strong className="text-slate-700 font-extrabold">Nota metodológica {metaPipeline.version || DATAROI_VERSION_ACTUAL} ({metaPipeline.etiqueta_corte}):</strong>{' '}
          Muestra ENOE del INEGI auditada para personas con licenciatura terminada, jornada regular de al menos 24 horas semanales y piso salarial depurado de $2,500 MXN constantes ({metaPipeline.etiqueta_pesos_base}). El salario consolidado pondera los años de cierre ({ventanas.cierreTexto}, corte {metaPipeline.etiqueta_corte}) junto con la mediana P50 y cuartiles P25–P75. <strong>Formalidad Oficial INEGI</strong> sigue el criterio oficial del instituto que incluye subordinados con prestaciones e independientes registrados. <strong>Empleo Estable con Prestaciones</strong> y <strong>Cobertura Contractual Subordinada</strong> miden prestaciones patronales entre trabajadores asalariados. Las <strong>Canastas Básicas</strong> usan la línea de pobreza urbana INEGI, el <strong>Embudo Universitario</strong> proviene de ANUIES, el índice de <strong>Riesgo frente a IA en México</strong> evalúa 7 factores laborales nacionales (evaluación normativa y tecnológica actualizada a diciembre de 2026) y la <strong>Radiografía de Costos Ocultos (2026)</strong> es una reconstrucción empírica de precios y tarifas vigentes en México.
        </div>
        <Link href="/metodologia" className="shrink-0 font-black text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap">
          Leer metodología completa
        </Link>
      </footer>
    </div>
  );
}
