"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback, useRef, useReducer, useSyncExternalStore } from 'react';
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
  ANIO_ESTUDIO_COSTOS,
  FECHA_REVISION_IA,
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
  type ModoGastoOperativoROI,
  type TipoUniversidadROI,
  type NivelTrabajoEstudio,
  type SeccionFichaId
} from '@/lib/carreraDiagnostico';
import GraficaPredictiva, {
  type ResumenMercadoRegion,
  type ModoGeneroEstricto
} from '@/components/GraficaPredictiva';
import MicroAyuda from '@/components/MicroAyuda';
import EmbudoAnuiesChart from '@/components/charts/EmbudoAnuiesChart';
import RadarPilaresCarreraSvg from '@/components/charts/RadarPilaresCarreraSvg';
import BarraAccionesReporte from '@/components/carrera/BarraAccionesReporte';
import SimuladorRoiSection from '@/components/carrera/SimuladorRoiSection';
import RiesgoIaSection from '@/components/carrera/RiesgoIaSection';
import ProgresionEdadSection from '@/components/carrera/ProgresionEdadSection';
import TermometrosRegionalesCard from '@/components/carrera/TermometrosRegionalesCard';
import CalidadEmpleadoresCard from '@/components/carrera/CalidadEmpleadoresCard';
import PrestacionesBarrerasSection from '@/components/carrera/PrestacionesBarrerasSection';
import {
  ArrowLeft,
  ArrowRight,
  Microscope,
  ShieldAlert,
  ShieldCheck,
  Scale,
  AlertCircle,
  MapPin,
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
  ultimaQueryInternaRef,
  onSyncFromQuery
}: {
  costosRoi: MetaPipelineInfo['costos_roi'];
  semestresDefault: number;
  ultimaQueryInternaRef: React.RefObject<string | null>;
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
    gasto?: ModoGastoOperativoROI;
    tasa?: number;
    abrirZona30A?: boolean;
    tab?: SeccionFichaId | 'todas';
  }) => void;
}) {
  const searchParams = useSearchParams();
  const appliedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = searchParams.toString();
    if (appliedRef.current === key) return;
    appliedRef.current = key;
    if (ultimaQueryInternaRef.current !== null && key === ultimaQueryInternaRef.current) {
      return;
    }
    const parsed = parsearQueryCarrera(searchParams, costosRoi, semestresDefault);
    if (parsed.hasParams) {
      onSyncFromQuery(parsed);
    }
  }, [searchParams, costosRoi, semestresDefault, ultimaQueryInternaRef, onSyncFromQuery]);

  return null;
}

const VACIO_VERSUS: string[] = [];
let cacheVersusKey = '';
let cacheVersusArr: string[] = VACIO_VERSUS;
let estadoEnImpresion = false;

function subscribeVersus(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENTO_VERSUS_SYNC, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENTO_VERSUS_SYNC, cb);
    window.removeEventListener('storage', cb);
  };
}

function getSnapshotVersus(): string[] {
  if (typeof window === 'undefined') return VACIO_VERSUS;
  try {
    const lista = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
    const k = lista.join(',');
    if (k !== cacheVersusKey) {
      cacheVersusKey = k;
      cacheVersusArr = lista;
    }
    return cacheVersusArr;
  } catch {
    return VACIO_VERSUS;
  }
}

function subscribePrintMode(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onBefore = () => {
    estadoEnImpresion = true;
    cb();
  };
  const onAfter = () => {
    estadoEnImpresion = false;
    cb();
  };
  const onMqChange = (e: MediaQueryListEvent) => {
    estadoEnImpresion = e.matches;
    cb();
  };
  window.addEventListener('beforeprint', onBefore);
  window.addEventListener('afterprint', onAfter);
  mq?.addEventListener('change', onMqChange);
  return () => {
    window.removeEventListener('beforeprint', onBefore);
    window.removeEventListener('afterprint', onAfter);
    mq?.removeEventListener('change', onMqChange);
  };
}

function getSnapshotPrint(): boolean {
  if (typeof window === 'undefined') return false;
  const mqMatches = typeof window.matchMedia === 'function' ? window.matchMedia('print').matches : false;
  return estadoEnImpresion || mqMatches;
}

function subscribeNoop() {
  return () => {};
}

function getSnapshotReferrerDescubridor(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    return Boolean(document.referrer && document.referrer.includes('/descubrir'));
  } catch {
    return false;
  }
}

function getSnapshotDescubridorRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR);
  } catch {
    return null;
  }
}

interface FichaUiState {
  vinoDeDescubridorQuery: boolean;
  regionActiva: RegionClave;
  modoGenero: ModoGeneroEstricto;
  tipoUniROI: TipoUniversidadROI;
  ultimaUniBase: 'publica' | 'privada_media' | 'privada_elite';
  gavetaROIAbierta: boolean;
  zona30AniosAbierta: boolean;
  tasaDescuentoRealPct: number;
  semestresROI: number;
  colegiaturaMensualROI: number;
  costoTitulacionROI: number;
  nivelTrabajoEstudio: NivelTrabajoEstudio;
  modoGastoOculto: ModoGastoOperativoROI;
  tabActiva: SeccionFichaId | 'todas';
}

type QuerySyncPayload = {
  region?: RegionClave;
  genero?: ModoGeneroEstricto;
  vinoDeDescubridor: boolean;
  uni?: TipoUniversidadROI;
  gaveta?: boolean;
  sem?: number;
  col?: number;
  tit?: number;
  trab?: NivelTrabajoEstudio;
  gasto?: ModoGastoOperativoROI;
  tasa?: number;
  abrirZona30A?: boolean;
  tab?: SeccionFichaId | 'todas';
};

type FichaUiAction =
  | { type: 'SYNC_QUERY'; payload: QuerySyncPayload }
  | { type: 'SET_REGION'; region: RegionClave }
  | { type: 'SET_GENERO'; genero: ModoGeneroEstricto }
  | { type: 'SELECT_UNI'; tipo: TipoUniversidadROI; costosRoi: MetaPipelineInfo['costos_roi']; semestresDefault: number }
  | { type: 'RESET_ROI'; costosRoi: MetaPipelineInfo['costos_roi']; semestresDefault: number }
  | { type: 'TOGGLE_GAVETA' }
  | { type: 'TOGGLE_ZONA_30A' }
  | { type: 'SET_COSTO_GAM'; campo: 'col' | 'sem' | 'tit' | 'tasa'; valor: number }
  | { type: 'SET_TRABAJO'; nivel: NivelTrabajoEstudio }
  | { type: 'SET_MODO_GASTO'; modo: ModoGastoOperativoROI }
  | { type: 'SET_TAB'; tab: SeccionFichaId | 'todas' };

function fichaUiReducer(state: FichaUiState, action: FichaUiAction): FichaUiState {
  switch (action.type) {
    case 'SYNC_QUERY': {
      const p = action.payload;
      const nextUni = p.uni ?? state.tipoUniROI;
      const nextUltimaBase =
        nextUni === 'publica' || nextUni === 'privada_media' || nextUni === 'privada_elite'
          ? nextUni
          : state.ultimaUniBase;
      return {
        ...state,
        regionActiva: p.region ?? state.regionActiva,
        modoGenero: p.genero ?? state.modoGenero,
        vinoDeDescubridorQuery: p.vinoDeDescubridor || state.vinoDeDescubridorQuery,
        tipoUniROI: nextUni,
        ultimaUniBase: nextUltimaBase,
        gavetaROIAbierta: typeof p.gaveta === 'boolean' ? p.gaveta : state.gavetaROIAbierta,
        zona30AniosAbierta: p.abrirZona30A ? true : state.zona30AniosAbierta,
        tasaDescuentoRealPct: typeof p.tasa === 'number' ? p.tasa : state.tasaDescuentoRealPct,
        semestresROI: typeof p.sem === 'number' ? p.sem : state.semestresROI,
        colegiaturaMensualROI: typeof p.col === 'number' ? p.col : state.colegiaturaMensualROI,
        costoTitulacionROI: typeof p.tit === 'number' ? p.tit : state.costoTitulacionROI,
        nivelTrabajoEstudio: typeof p.trab === 'number' ? p.trab : state.nivelTrabajoEstudio,
        modoGastoOculto: p.gasto ?? state.modoGastoOculto,
        tabActiva: p.tab ?? state.tabActiva
      };
    }
    case 'SET_REGION':
      return { ...state, regionActiva: action.region };
    case 'SET_GENERO':
      return { ...state, modoGenero: action.genero };
    case 'SELECT_UNI': {
      const { tipo, costosRoi, semestresDefault } = action;
      if (tipo === 'personalizada') {
        return { ...state, tipoUniROI: tipo, gavetaROIAbierta: true };
      }
      const cfg =
        tipo === 'privada_media'
          ? costosRoi.privada_media
          : tipo === 'privada_elite'
            ? costosRoi.privada_elite
            : costosRoi.publica;
      return {
        ...state,
        tipoUniROI: tipo,
        ultimaUniBase: tipo,
        colegiaturaMensualROI: cfg.colegiatura_mensual,
        costoTitulacionROI: cfg.titulacion,
        semestresROI: semestresDefault,
        gavetaROIAbierta: false
      };
    }
    case 'RESET_ROI':
      return {
        ...state,
        tipoUniROI: 'publica',
        ultimaUniBase: 'publica',
        colegiaturaMensualROI: action.costosRoi.publica.colegiatura_mensual,
        costoTitulacionROI: action.costosRoi.publica.titulacion,
        semestresROI: action.semestresDefault,
        nivelTrabajoEstudio: 0,
        modoGastoOculto: 'estandar',
        tasaDescuentoRealPct: 4.5,
        gavetaROIAbierta: false
      };
    case 'TOGGLE_GAVETA':
      return { ...state, gavetaROIAbierta: !state.gavetaROIAbierta };
    case 'TOGGLE_ZONA_30A':
      return { ...state, zona30AniosAbierta: !state.zona30AniosAbierta };
    case 'SET_COSTO_GAM':
      if (action.campo === 'tasa') {
        return { ...state, tasaDescuentoRealPct: action.valor };
      }
      return {
        ...state,
        tipoUniROI: 'personalizada',
        colegiaturaMensualROI: action.campo === 'col' ? action.valor : state.colegiaturaMensualROI,
        semestresROI: action.campo === 'sem' ? action.valor : state.semestresROI,
        costoTitulacionROI: action.campo === 'tit' ? action.valor : state.costoTitulacionROI
      };
    case 'SET_TRABAJO':
      // Desacoplado de tipoUniROI: trabajar medio tiempo / tiempo completo conserva la universidad seleccionada
      return { ...state, nivelTrabajoEstudio: action.nivel };
    case 'SET_MODO_GASTO':
      return { ...state, modoGastoOculto: action.modo };
    case 'SET_TAB':
      return { ...state, tabActiva: action.tab };
  }
}

export default function CarreraPerfilClient({
  initialData,
  versionCorte
}: {
  initialData: CarreraDetallePayload;
  versionCorte?: string;
}) {
  const [freshPayload, setFreshPayload] = useState<CarreraDetallePayload | null>(null);
  const payloadData = freshPayload || initialData;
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

  const [uiState, dispatchUi] = useReducer(fichaUiReducer, {
    vinoDeDescubridorQuery: false,
    regionActiva: 'nacional',
    modoGenero: 'total',
    tipoUniROI: 'publica',
    ultimaUniBase: 'publica',
    gavetaROIAbierta: false,
    zona30AniosAbierta: false,
    tasaDescuentoRealPct: 4.5,
    semestresROI: semestresDefaultCarrera,
    colegiaturaMensualROI: metaPipeline.costos_roi.publica.colegiatura_mensual,
    costoTitulacionROI: metaPipeline.costos_roi.publica.titulacion,
    nivelTrabajoEstudio: 0,
    modoGastoOculto: 'estandar',
    tabActiva: 'resumen-roi'
  });

  const {
    regionActiva,
    tipoUniROI,
    ultimaUniBase,
    gavetaROIAbierta,
    zona30AniosAbierta,
    tasaDescuentoRealPct,
    semestresROI,
    colegiaturaMensualROI,
    costoTitulacionROI,
    nivelTrabajoEstudio,
    modoGastoOculto,
    tabActiva
  } = uiState;

  const vinoDeReferrer = useSyncExternalStore(subscribeNoop, getSnapshotReferrerDescubridor, () => false);
  const vinoDeDescubridor = uiState.vinoDeDescubridorQuery || vinoDeReferrer;
  const rawDescubridorStorage = useSyncExternalStore(subscribeNoop, getSnapshotDescubridorRaw, () => null);
  const cvesVersus = useSyncExternalStore(subscribeVersus, getSnapshotVersus, () => VACIO_VERSUS);
  const enImpresion = useSyncExternalStore(subscribePrintMode, getSnapshotPrint, () => false);

  const [enlaceCopiado, setEnlaceCopiado] = useState<boolean>(false);
  const [statsMercado, setStatsMercado] = useState<ResumenMercadoRegion | null>(null);
  const ultimaQueryInternaRef = useRef<string | null>(null);
  const tabBarRef = useRef<HTMLElement | null>(null);
  const tabButtonRefs = useRef<Record<SeccionFichaId, HTMLButtonElement | null>>({
    'resumen-roi': null,
    'salario-pilares': null,
    'regiones-empleo': null,
    'prestaciones-barreras': null
  });

  const handleSyncFromQuery = useCallback((vals: QuerySyncPayload) => {
    dispatchUi({ type: 'SYNC_QUERY', payload: vals });
  }, [dispatchUi]);

  useEffect(() => {
    const onDataUpdated = async () => {
      try {
        const res = await fetch(
          `/api/datos/carrera/${encodeURIComponent(cve_carrera)}?corte=${encodeURIComponent(versionCorte || '')}&v=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const fresh: CarreraDetallePayload = await res.json();
        if (fresh?.carreraInfo) {
          setStatsMercado(null);
          setFreshPayload(fresh);
        }
      } catch {
        // Mantener estado actual si falla recarga en segundo plano
      }
    };
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    return () => window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
  }, [cve_carrera, versionCorte]);

  const handleToggleCompararActual = () => {
    toggleCarreraComparadorGlobal(cve_carrera);
  };

  const seleccionarTipoUni = (nuevoTipo: TipoUniversidadROI) => {
    dispatchUi({
      type: 'SELECT_UNI',
      tipo: nuevoTipo,
      costosRoi: metaPipeline.costos_roi,
      semestresDefault: semestresDefaultCarrera
    });
  };

  const benchmarksPrepa = useMemo(
    () => construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows),
    [prepaRows, ventanas, satPrepaRows]
  );

  const satelitesPrepaMap = useMemo(
    () => construirSatelitesPrepaMap(satPrepaRows),
    [satPrepaRows]
  );

  const codigoSexoSolicitado: CodigoGenero = uiState.modoGenero === 'hombres' ? 1 : uiState.modoGenero === 'mujeres' ? 2 : 0;

  const satResSolicitado = useMemo(
    () => resolverSatelitesCarrera(satelitesCarrera, regionActiva, codigoSexoSolicitado),
    [satelitesCarrera, regionActiva, codigoSexoSolicitado]
  );

  const modoGenero: ModoGeneroEstricto =
    uiState.modoGenero !== 'total' && satelitesCarrera.length > 0 && !satResSolicitado.tieneMuestraCelda(regionActiva, codigoSexoSolicitado)
      ? 'total'
      : uiState.modoGenero;

  const codigoSexo: CodigoGenero = modoGenero === 'hombres' ? 1 : modoGenero === 'mujeres' ? 2 : 0;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('region', regionActiva);
      url.searchParams.set('genero', modoGenero);
      url.searchParams.set('uni', tipoUniROI);
      if (tipoUniROI === 'personalizada') {
        url.searchParams.set('sem', String(semestresROI));
        url.searchParams.set('col', String(colegiaturaMensualROI));
        url.searchParams.set('tit', String(costoTitulacionROI));
      } else {
        url.searchParams.delete('sem');
        url.searchParams.delete('col');
        url.searchParams.delete('tit');
      }
      if (nivelTrabajoEstudio !== 0) {
        url.searchParams.set('trab', String(nivelTrabajoEstudio));
      } else {
        url.searchParams.delete('trab');
      }
      if (modoGastoOculto === 'supervivencia' || modoGastoOculto === 'ninguno') {
        url.searchParams.set('gasto', modoGastoOculto);
      } else {
        url.searchParams.delete('gasto');
      }
      if (Math.abs(tasaDescuentoRealPct - 4.5) > 0.001) {
        url.searchParams.set('tasa', tasaDescuentoRealPct.toFixed(1));
      } else {
        url.searchParams.delete('tasa');
      }
      if (tabActiva !== 'resumen-roi') {
        url.searchParams.set('tab', tabActiva);
      } else {
        url.searchParams.delete('tab');
      }
      const nextSearch = url.searchParams.toString();
      if (nextSearch !== window.location.search.replace(/^\?/, '')) {
        ultimaQueryInternaRef.current = nextSearch;
        window.history.replaceState(window.history.state, '', url.toString());
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [regionActiva, modoGenero, tipoUniROI, semestresROI, colegiaturaMensualROI, costoTitulacionROI, nivelTrabajoEstudio, modoGastoOculto, tasaDescuentoRealPct, tabActiva]);

  const urlRetornoDescubridor = useMemo(
    () => construirUrlRetornoDescubridor(regionActiva, modoGenero, rawDescubridorStorage),
    [regionActiva, modoGenero, rawDescubridorStorage]
  );

  const handleStatsChange = useCallback((nuevosStats: ResumenMercadoRegion) => {
    setStatsMercado(nuevosStats);
  }, []);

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

  if (!carreraCertificadaNacional) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs max-w-md">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h1 className="text-xl font-black text-slate-900 mb-2">
            Carrera sin muestra estadística certificada
          </h1>
          <p className="text-xs text-slate-500 mb-6">
            La carrera <strong>{carreraInfo.nombre_carrera} ({cve_carrera})</strong> fue excluida del catálogo porque no alcanza el mínimo de 180 encuestados en la ENOE a nivel nacional.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al catálogo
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
          text: `Calificación DataROI ${ctx.scoreEnteroActual}/100 y panorama salarial de ${ctx.nombreEjecutivoCarrera} en ${REGIONES_META[regionActiva].nombre}.`,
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

  const exportarFichaExcel = async () => {
    const { exportarFichaCarreraExcel } = await import('@/lib/carreraExportadores');
    exportarFichaCarreraExcel(exportParams);
  };
  const exportarFichaCSV = async () => {
    const { exportarFichaCarreraCSV } = await import('@/lib/carreraExportadores');
    exportarFichaCarreraCSV(exportParams);
  };
  const descargarPDFEjecutivoCarrera = async () => {
    const { exportarFichaCarreraPDF } = await import('@/lib/carreraExportadores');
    exportarFichaCarreraPDF(exportParams);
  };

  const rAnillo = 23;
  const circAnillo = 2 * Math.PI * rAnillo;
  const offsetAnillo = circAnillo - (Math.max(0, Math.min(100, ctx.scoreEnteroActual)) / 100) * circAnillo;

  const rankingScoreActivo =
    payloadData.rankingScorePorRegSexo?.[`${regionActiva}_${codigoSexo}`] ||
    payloadData.rankingScorePorRegSexo?.['nacional_0'] ||
    null;
  const textoRankingActivo = rankingScoreActivo
    ? `#${rankingScoreActivo.posicion} de ${rankingScoreActivo.total}`
    : null;
  const riesgoIAEntero = Math.round(ctx.riesgoIA);
  const colorGradoHero =
    ctx.semaforoScoreActual.grado === 'A'
      ? '#34D399'
      : ctx.semaforoScoreActual.grado === 'B'
        ? '#FBBF24'
        : '#FB7185';

  const idxVersusActual = cvesVersus.indexOf(cve_carrera);
  const estaEnVersus = idxVersusActual !== -1;
  const topeVersus = !estaEnVersus && cvesVersus.length >= 3;
  const slotVersusEstilo = estaEnVersus ? COLORES_SLOTS_VERSUS[idxVersusActual] || COLORES_SLOTS_VERSUS[0] : null;
  const primaEntero = Math.round(ctx.premioVsPrepaActivo);

  const mostrarTodasSecciones = enImpresion || tabActiva === 'todas';
  const mostrarResumen = mostrarTodasSecciones || tabActiva === 'resumen-roi';
  const mostrarSalario = mostrarTodasSecciones || tabActiva === 'salario-pilares';
  const mostrarRegiones = mostrarTodasSecciones || tabActiva === 'regiones-empleo';
  const mostrarPrestaciones = mostrarTodasSecciones || tabActiva === 'prestaciones-barreras';
  const nubeMovilidadActiva =
    payloadData.nubeMovilidadPorRegSexo?.[`${regionActiva}_${codigoSexo}`] ||
    payloadData.nubeMovilidadPorRegSexo?.[`nacional_0`] ||
    [];

  const irASeccionPilares = () => {
    if (tabActiva === 'todas') {
      document.getElementById('salario-pilares')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    dispatchUi({ type: 'SET_TAB', tab: 'salario-pilares' });
    tabBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-14">
      <Suspense fallback={null}>
        <CarreraQuerySync
          costosRoi={ctx.costosRoi}
          semestresDefault={semestresDefaultCarrera}
          ultimaQueryInternaRef={ultimaQueryInternaRef}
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

      {/* HERO DE 2 PISOS: CABECERA EDITORIAL LIMPIA + 4 TARJETAS KPI IGUALES */}
      <header className={`print-avoid-break bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-3xl border border-slate-800 border-t-4 ${ctx.semaforoScoreActual.topBorderClass || 'border-t-emerald-500'} shadow-lg p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5`}>
        {/* Piso 1 (solo identidad, ancho completo) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-800/95 text-slate-100 border border-slate-600/80 font-mono">
              Clave {cve_carrera}
            </span>
            {ctx.esStem && (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-500/25 text-indigo-200 border border-indigo-400/45 inline-flex items-center gap-1">
                <Microscope className="w-3 h-3" aria-hidden="true" />
                STEM
              </span>
            )}
            <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border tabular-nums ${ctx.equipoBadge.claseDark}`}>
              {ctx.equipoBadge.indice !== null
                ? `Equipo: ${ctx.equipoBadge.etiqueta} · ${ctx.equipoBadge.indice}/100`
                : `Equipo: ${ctx.equipoBadge.etiqueta}`}
            </span>
            <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 tabular-nums ${ctx.riesgoIAClasif.badgeDarkClass}`}>
              {riesgoIAEntero <= 40 ? <ShieldCheck className="w-3 h-3" aria-hidden="true" /> : <ShieldAlert className="w-3 h-3" aria-hidden="true" />}
              Riesgo IA: {riesgoIAEntero}/100 · {ctx.riesgoIAClasif.corto}
            </span>
          </div>

          <h1
            title={ctx.tieneSubtituloOficial ? `Catálogo CMPE INEGI: ${carreraInfo.nombre_carrera}` : undefined}
            className="text-2xl sm:text-3xl md:text-[2rem] font-black text-white tracking-tight leading-tight text-pretty"
          >
            {ctx.nombreEjecutivoCarrera}
          </h1>

          <p className="text-xs sm:text-[13px] font-medium text-slate-300 leading-snug">
            {textoRankingActivo ? (
              <>
                <strong className="text-slate-100 font-extrabold tabular-nums">{textoRankingActivo}</strong> en {ctx.regionCortoUI} · {ctx.etiquetaGeneroActual}
              </>
            ) : (
              <>
                {ctx.regionCortoUI} · {ctx.etiquetaGeneroActual}
              </>
            )}
            {ctx.campoAmplioCMPE && (
              <>
                {' '}· <span className="text-slate-300">{ctx.campoAmplioCMPE}</span>
              </>
            )}
          </p>
        </div>

        {/* Piso 2 (cuadrícula exacta de 4 tarjetas KPI iguales) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-2 gap-3.5 sm:gap-4">
          {/* Tarjeta #1 — Calificación DataROI (0–100) */}
          <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between min-w-0">
            <div>
              <span className="text-[11px] font-bold text-slate-300 block mb-2">
                Calificación DataROI (0–100)
              </span>
              <div
                role="img"
                aria-label={`Calificación DataROI en ${ctx.regionCortoUI}: ${ctx.scoreEnteroActual} de 100 puntos, Grado ${ctx.semaforoScoreActual.grado}, ${ctx.semaforoScoreActual.etiqueta}`}
                className="flex items-center gap-3"
              >
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                    <circle cx="28" cy="28" r={rAnillo} fill="rgba(15, 23, 42, 0.75)" stroke="rgba(148, 163, 184, 0.24)" strokeWidth="4.8" />
                    <circle
                      cx="28"
                      cy="28"
                      r={rAnillo}
                      fill="none"
                      stroke={ctx.semaforoScoreActual.colorHex}
                      strokeWidth="4.8"
                      strokeLinecap="round"
                      strokeDasharray={circAnillo}
                      strokeDashoffset={offsetAnillo}
                      className="transition-[stroke-dashoffset] duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center leading-none">
                    <span className="text-xl font-black text-white tracking-tight tabular-nums">{ctx.scoreEnteroActual}</span>
                  </div>
                </div>
                <div className="min-w-0">
                  <span
                    className="block text-sm font-black leading-tight"
                    style={{ color: colorGradoHero }}
                  >
                    Grado {ctx.semaforoScoreActual.grado} · {ctx.semaforoScoreActual.etiqueta}
                  </span>
                  <span className="block text-[11px] text-slate-300 mt-1 truncate">
                    {ctx.regionCortoUI} · {ctx.etiquetaGeneroActual}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Posición en {ctx.regionCortoUI}:</span>
                <strong className="text-white font-black tabular-nums">
                  {textoRankingActivo || 'Certificada'}
                </strong>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Evaluación integral:</span>
                <span className="text-slate-200 font-semibold">6 pilares</span>
              </div>
              <div className="pt-1.5 border-t border-slate-700/60">
                <button
                  type="button"
                  onClick={irASeccionPilares}
                  className="no-print w-full inline-flex items-center justify-between gap-1 text-[11px] font-extrabold text-sky-300 hover:text-sky-200 transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <span>Ver 6 pilares</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
                <span className="hidden print:block text-[11px] font-semibold text-slate-300">
                  Desglose en pestaña Salario y pilares
                </span>
              </div>
            </div>
          </div>

          {/* Tarjeta #2 — Salario mensual promedio */}
          <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between min-w-0">
            <div>
              <span className="text-[11px] font-bold text-slate-300 block mb-1">
                Salario mensual promedio
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl xl:text-[1.75rem] font-black text-white tabular-nums">
                  {statsMercado ? formatoMoneda(statsMercado.sueldoActivo) : formatoMoneda(ctx.sueldoParaRadar)}
                </span>
                <span className="text-xs font-bold text-slate-400">/mes</span>
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-700/80 space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-300 font-medium truncate">vs. Prepa ({formatoMonedaCorta(ctx.sueldoPrepaParaROI)}):</span>
                <span className={`font-black px-2 py-0.5 rounded-md border shrink-0 tabular-nums ${
                  primaEntero >= 0
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                    : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                }`}>
                  {primaEntero >= 0 ? `+${primaEntero}%` : `${primaEntero}%`}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 tabular-nums">
                Bono anual:{' '}
                <strong className={ctx.bonoAnualROI >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                  {ctx.bonoAnualROI >= 0 ? `+${formatoMoneda(ctx.bonoAnualROI)}/año` : `${formatoMoneda(ctx.bonoAnualROI)}/año`}
                </strong>
              </p>
              {ctx.canastasCarrera !== null && (
                <div className="pt-1.5 border-t border-slate-700/60 flex items-start justify-between gap-1.5 text-[11px] text-slate-200 leading-snug">
                  <span>
                    Cubre <strong className="text-white font-black tabular-nums">{ctx.canastasCarrera.toFixed(1)} canastas básicas urbanas</strong>
                    {ctx.canastasPrepa !== null ? ` (vs. ${ctx.canastasPrepa.toFixed(1)} con solo Prepa)` : ''}
                  </span>
                  <MicroAyuda termino="canasta_basica" tone="dark" />
                </div>
              )}
            </div>
          </div>

          {/* Tarjeta #3 — Empleo estable */}
          <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between min-w-0">
            <div>
              <span className="text-[11px] font-bold text-slate-300 block mb-1">
                Empleo estable
              </span>
              <span className="text-2xl xl:text-[1.75rem] font-black text-sky-400 tabular-nums">
                {ctx.tasaEmpleoCalidadPct.toFixed(1)}%
              </span>
              <span className="text-[11px] text-slate-300 block mt-0.5">
                Asalariados con contrato y AFORE
              </span>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-slate-300">Formalidad oficial INEGI:</span>
                <strong className="text-white font-black tabular-nums shrink-0">{ctx.tasaFormalidadPct.toFixed(1)}%</strong>
              </div>
              {ctx.diffCalidadVsPrepa !== null && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 text-[11px] truncate">vs. Prepa ({ctx.calidadEstablePrepa!.toFixed(1)}%):</span>
                  <span className={`font-black px-2 py-0.5 rounded-md border text-[11px] tabular-nums shrink-0 ${
                    ctx.diffCalidadVsPrepa >= 0
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                  }`}>
                    {ctx.diffCalidadVsPrepa >= 0 ? `+${ctx.diffCalidadVsPrepa.toFixed(1)}` : ctx.diffCalidadVsPrepa.toFixed(1)} pts
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-slate-400">vs. media de carreras:</span>
                <strong className={`tabular-nums shrink-0 ${ctx.diffCalidadVsMediaLic >= 0 ? 'text-sky-300 font-black' : 'text-amber-300 font-black'}`}>
                  {ctx.diffCalidadVsMediaLic >= 0 ? `+${ctx.diffCalidadVsMediaLic.toFixed(1)}` : ctx.diffCalidadVsMediaLic.toFixed(1)} pts
                </strong>
              </div>
            </div>
          </div>

          {/* Tarjeta #4 — Índice de saturación (3 líneas al pie para empatar altura con Tarjetas 2 y 3) */}
          <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between min-w-0">
            <div>
              <span className="text-[11px] font-bold text-slate-300 inline-flex items-center gap-1.5 mb-1">
                Índice de saturación
                <MicroAyuda termino="saturacion" tone="dark" />
              </span>
              <span className="text-2xl xl:text-[1.75rem] font-black text-white block tabular-nums">
                {`${ctx.saturacionSegura.toFixed(0)}%`}
              </span>
              <span className={`inline-block mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-md border ${ctx.diagSat.claseDark}`}>
                {ctx.diagSat.texto}
              </span>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-slate-300">Desempleo abierto:</span>
                <strong className="text-white font-black tabular-nums shrink-0">{ctx.desempleoSeguro.toFixed(1)}%</strong>
              </div>
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-slate-300 inline-flex items-center gap-1 min-w-0">
                  <span className="truncate">En el mercado laboral:</span>
                  <MicroAyuda termino="pea" tone="dark" />
                </span>
                <strong className="font-black text-white tabular-nums shrink-0">{ctx.peaTotal.toLocaleString('es-MX')}</strong>
              </div>
              {ctx.desempleoPrepa !== null && ctx.diffDesempleoVsPrepa !== null ? (
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="text-slate-400 truncate">Desempleo vs. Prepa ({ctx.desempleoPrepa.toFixed(1)}%):</span>
                  <strong className={`font-black tabular-nums shrink-0 ${ctx.diffDesempleoVsPrepa <= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {ctx.diffDesempleoVsPrepa > 0 ? `+${ctx.diffDesempleoVsPrepa.toFixed(1)}` : ctx.diffDesempleoVsPrepa.toFixed(1)} pts
                  </strong>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="text-slate-400">Muestra ENOE:</span>
                  <strong className="text-slate-200 font-black tabular-nums shrink-0">
                    {ctx.nEncuestadosActivos.toLocaleString('es-MX')} enc.
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* BARRA DE CONTROL REGIONAL Y DE GÉNERO */}
      <div className="no-print bg-white px-4 sm:px-5 py-3 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selector de macrorregión">
          <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 mr-1">
            <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" /> Macrorregión:
          </span>
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {REGIONES_ORDEN.map((reg) => {
              const activa = regionActiva === reg;
              const habilitada = tieneMuestraCelda(reg, codigoSexo);
              const labelReg = reg === 'nacional' ? 'Nacional' : REGIONES_META[reg].corto;
              return (
                <button
                  key={reg}
                  type="button"
                  disabled={!habilitada}
                  aria-pressed={activa}
                  onClick={() => habilitada && dispatchUi({ type: 'SET_REGION', region: reg })}
                  title={!habilitada ? `Muestra INEGI insuficiente en ${labelReg} para este perfil` : REGIONES_META[reg].nombre}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors active:scale-95 inline-flex items-center gap-1 whitespace-nowrap ${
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

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2.5 sm:gap-3">
          {ctx.nEncuestadosActivos > 0 && (
            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/70 inline-flex items-center gap-1.5">
              Muestra INEGI: <strong className="text-slate-900 font-black tabular-nums">{ctx.nEncuestadosActivos.toLocaleString('es-MX')} encuestados</strong>
            </span>
          )}

          <div className="flex items-center gap-2" role="group" aria-label="Filtro por sexo">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 shrink-0">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" /> Perfil:
            </span>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              {([
                { id: 'total' as ModoGeneroEstricto, sx: 0 as CodigoGenero, label: 'Total general', corto: 'Todos' },
                { id: 'mujeres' as ModoGeneroEstricto, sx: 2 as CodigoGenero, label: 'Solo mujeres', corto: 'Mujeres' },
                { id: 'hombres' as ModoGeneroEstricto, sx: 1 as CodigoGenero, label: 'Solo hombres', corto: 'Hombres' }
              ]).map((op) => {
                const act = modoGenero === op.id;
                const disp = tieneMuestraCelda(regionActiva, op.sx);
                return (
                  <button
                    key={op.id}
                    type="button"
                    disabled={!disp}
                    aria-pressed={act}
                    onClick={() => disp && dispatchUi({ type: 'SET_GENERO', genero: op.id })}
                    title={!disp ? `Muestra INEGI insuficiente para ${op.label} en ${ctx.regionCortoUI}` : op.label}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors active:scale-95 inline-flex items-center gap-1 whitespace-nowrap ${
                      !disp
                        ? 'text-slate-400 opacity-50 cursor-not-allowed'
                        : act
                          ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 cursor-pointer'
                    }`}
                  >
                    {!disp && <Lock className="w-3 h-3" aria-hidden="true" />}
                    <span className="sm:hidden">{op.corto}</span>
                    <span className="hidden sm:inline">{op.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* BARRA PEGAJOSA DE 4 PESTAÑAS (ESCRITORIO Y MÓVIL) + VER TODO */}
      <nav
        ref={tabBarRef}
        aria-label="Secciones de la ficha técnica"
        style={{ top: 'var(--dataroi-nav-h, 0px)' }}
        className="no-print sticky z-30 transition-[top] duration-200 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-1.5 shadow-xs"
      >
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap">
          <div role="tablist" aria-label="Pestañas de la carrera" className="flex flex-nowrap items-center gap-1">
            {([
              { id: 'resumen-roi' as SeccionFichaId, label: 'Resumen y ROI' },
              { id: 'salario-pilares' as SeccionFichaId, label: 'Salario y pilares' },
              { id: 'regiones-empleo' as SeccionFichaId, label: 'Regiones y empleo' },
              { id: 'prestaciones-barreras' as SeccionFichaId, label: 'Prestaciones y barreras' }
            ]).map((sec, idx, arr) => {
              const activa = tabActiva === sec.id;
              return (
                <button
                  key={sec.id}
                  ref={(el) => {
                    tabButtonRefs.current[sec.id] = el;
                  }}
                  id={`tab-ficha-${sec.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  aria-controls={sec.id}
                  tabIndex={activa || (tabActiva === 'todas' && idx === 0) ? 0 : -1}
                  onClick={() => dispatchUi({ type: 'SET_TAB', tab: sec.id })}
                  onKeyDown={(e) => {
                    let nextIdx: number | null = null;
                    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % arr.length;
                    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + arr.length) % arr.length;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = arr.length - 1;
                    if (nextIdx !== null) {
                      e.preventDefault();
                      const nextId = arr[nextIdx].id;
                      dispatchUi({ type: 'SET_TAB', tab: nextId });
                      tabButtonRefs.current[nextId]?.focus();
                    }
                  }}
                  className={`shrink-0 px-3 sm:px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    activa
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => dispatchUi({ type: 'SET_TAB', tab: tabActiva === 'todas' ? 'resumen-roi' : 'todas' })}
            aria-pressed={tabActiva === 'todas'}
            className={`shrink-0 ml-auto px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-colors cursor-pointer ${
              tabActiva === 'todas'
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:text-blue-700'
            }`}
          >
            {tabActiva === 'todas' ? 'Ver por pestañas' : 'Ver todo'}
          </button>
        </div>
      </nav>

      {/* SECCIÓN 1: SÍNTESIS EJECUTIVA (1A) + SIMULADOR DE ROI DEDICADO (1B) + COSTOS OCULTOS E IA */}
      {mostrarResumen && (
        <section
          id="resumen-roi"
          role="tabpanel"
          aria-labelledby="tab-ficha-resumen-roi"
          className="scroll-mt-32 print-show-all space-y-6"
        >
          {/* 1A. Lo bueno y lo difícil */}
          <div data-diagnostico-card="true" className="print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Scale className="w-5 h-5 text-blue-600" aria-hidden="true" />
                  Lo bueno y lo difícil de esta carrera
                </h2>
                <p className="text-xs text-slate-600">
                  Comparado contra {ctx.diagnosticoEjecutivo.ambito.promedioTexto} · {ctx.etiquetaGeneroActual}
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                {ctx.diagnosticoEjecutivo.ambito.badgeBase}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-xl p-4">
                <h3 className="text-xs font-black text-emerald-800 flex items-center gap-1.5 mb-2.5">
                  <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Lo que juega a favor
                </h3>
                {ctx.diagnosticoEjecutivo.topPros.length > 0 ? (
                  <ul className="space-y-2 text-xs text-slate-700">
                    {ctx.diagnosticoEjecutivo.topPros.map((pro, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" aria-hidden="true" />
                        <span className="font-medium">{pro}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-600 font-medium leading-snug">
                    {ctx.diagnosticoEjecutivo.notaSinPros}
                  </p>
                )}
              </div>

              <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4">
                <h3 className="text-xs font-black text-amber-900 flex items-center gap-1.5 mb-2.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  Riesgos a considerar
                </h3>
                {ctx.diagnosticoEjecutivo.topContras.length > 0 ? (
                  <ul className="space-y-2 text-xs text-slate-700">
                    {ctx.diagnosticoEjecutivo.topContras.map((contra, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true" />
                        <span className="font-medium">{contra}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-600 font-medium leading-snug">
                    {ctx.diagnosticoEjecutivo.notaSinContras}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 1B. Simulador de retorno (ROI) dedicado a 12 columnas */}
          <SimuladorRoiSection
            key={cve_carrera}
            ctx={ctx}
            tipoUniROI={tipoUniROI}
            ultimaUniBase={ultimaUniBase}
            gavetaROIAbierta={gavetaROIAbierta}
            onToggleGavetaPersonalizar={() => dispatchUi({ type: 'TOGGLE_GAVETA' })}
            onSeleccionarTipoUni={seleccionarTipoUni}
            onResetROI={() =>
              dispatchUi({
                type: 'RESET_ROI',
                costosRoi: metaPipeline.costos_roi,
                semestresDefault: semestresDefaultCarrera
              })
            }
            modoGastoOculto={modoGastoOculto}
            onChangeModoGastoOculto={(modo) => dispatchUi({ type: 'SET_MODO_GASTO', modo })}
            costoTitulacionROI={costoTitulacionROI}
            colegiaturaMensualROI={colegiaturaMensualROI}
            semestresROI={semestresROI}
            semestresDefaultCarrera={semestresDefaultCarrera}
            nivelTrabajoEstudio={nivelTrabajoEstudio}
            onChangeColegiaturaPersonalizada={(valor) => dispatchUi({ type: 'SET_COSTO_GAM', campo: 'col', valor })}
            onChangeSemestresPersonalizados={(valor) => dispatchUi({ type: 'SET_COSTO_GAM', campo: 'sem', valor })}
            onChangeTitulacionPersonalizada={(valor) => dispatchUi({ type: 'SET_COSTO_GAM', campo: 'tit', valor })}
            onChangeNivelTrabajoPersonalizado={(nivel) => dispatchUi({ type: 'SET_TRABAJO', nivel })}
            tasaDescuentoRealPct={tasaDescuentoRealPct}
            onChangeTasaDescuentoRealPct={(valor) => dispatchUi({ type: 'SET_COSTO_GAM', campo: 'tasa', valor })}
            zona30AniosAbierta={zona30AniosAbierta}
            onToggleZona30Anios={() => dispatchUi({ type: 'TOGGLE_ZONA_30A' })}
          />

          <RiesgoIaSection
            key={cve_carrera}
            cve_carrera={cve_carrera}
            ctx={ctx}
            costoOculto={costoOculto}
            riesgoIaNacionalStats={payloadData.riesgoIaNacionalStats}
          />
        </section>
      )}

      {/* SECCIÓN 2: CURVA SALARIAL (65%) + RADAR HEXAGONAL 6 PILARES (35%) + EDAD Y ANUIES */}
      {mostrarSalario && (
        <section
          id="salario-pilares"
          role="tabpanel"
          aria-labelledby="tab-ficha-salario-pilares"
          className="scroll-mt-32 print-show-all"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 min-w-0 print-avoid-break">
              <GraficaPredictiva
                cve_carrera={cve_carrera}
                regionActiva={regionActiva}
                modoGenero={modoGenero}
                benchmarksPrepaExterno={benchmarksPrepa}
                metaPipelineExterno={metaPipeline}
                prediccionesExternas={filasPrediccionesCarrera}
                versionCorte={versionCorte}
                onStatsChange={handleStatsChange}
              />
            </div>

            <RadarPilaresCarreraSvg
              datos={ctx.datosPilaresLollipop}
              regionCorto={ctx.regionCortoUI}
              scoreGlobal={ctx.scoreEnteroActual}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
            <ProgresionEdadSection ctx={ctx} />
            <EmbudoAnuiesChart regionCorto={ctx.regionCortoUI} embudo={ctx.embudoAnuiesRegion} />
          </div>
        </section>
      )}

      {/* SECCIÓN 3: DUMBBELL REGIONAL + CALIDAD Y EMPLEADORES */}
      {mostrarRegiones && (
        <section
          id="regiones-empleo"
          role="tabpanel"
          aria-labelledby="tab-ficha-regiones-empleo"
          className="scroll-mt-32 print-show-all"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <TermometrosRegionalesCard
              key={cve_carrera}
              ctx={ctx}
              regionActiva={regionActiva}
              onSelectRegion={(region) => dispatchUi({ type: 'SET_REGION', region })}
            />
            <CalidadEmpleadoresCard key={cve_carrera} ctx={ctx} />
          </div>
        </section>
      )}

      {/* SECCIÓN 4: ESCALERA DE PRESTACIONES + CUADRANTE Y BARRERAS */}
      {mostrarPrestaciones && (
        <section
          id="prestaciones-barreras"
          role="tabpanel"
          aria-labelledby="tab-ficha-prestaciones-barreras"
          className="scroll-mt-32 print-show-all"
        >
          <PrestacionesBarrerasSection
            key={cve_carrera}
            ctx={ctx}
            benchContextual={benchContextual}
            benchNacionalFijo={benchNacionalFijo}
            rangosDinamicosSatelites={rangosDinamicosSatelites}
            modoGenero={modoGenero}
            nubeMovilidad={nubeMovilidadActiva}
          />
        </section>
      )}

      <footer className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-[11px] text-slate-600 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <strong className="text-slate-700 font-extrabold">Nota metodológica {metaPipeline.version || DATAROI_VERSION_ACTUAL} ({metaPipeline.etiqueta_corte}):</strong>{' '}
          Muestra ENOE del INEGI para personas con licenciatura terminada, jornada regular de al menos 24 horas semanales y piso salarial depurado de $2,500 MXN constantes ({metaPipeline.etiqueta_pesos_base}). El salario consolidado pondera los años de cierre ({ventanas.cierreTexto}, corte {metaPipeline.etiqueta_corte}) junto con la mediana P50 y cuartiles P25–P75. <strong>Formalidad oficial INEGI</strong> sigue el criterio oficial del instituto que incluye subordinados con prestaciones e independientes registrados. <strong>Empleo estable</strong> y <strong>cobertura contractual</strong> miden prestaciones patronales entre trabajadores asalariados. Las <strong>Canastas básicas</strong> usan la línea de pobreza urbana INEGI, el <strong>Embudo universitario</strong> proviene de ANUIES, el índice de <strong>Riesgo frente a IA en México</strong> evalúa 7 factores laborales nacionales (evaluación normativa y tecnológica actualizada a {FECHA_REVISION_IA}) y el <strong>gasto operativo estimado ({ANIO_ESTUDIO_COSTOS})</strong> refleja precios y tarifas vigentes en México.
        </div>
        <Link href="/metodologia" className="shrink-0 font-black text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap">
          Leer metodología completa
        </Link>
      </footer>
    </div>
  );
}
