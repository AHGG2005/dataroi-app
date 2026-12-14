"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { descargarComparativaVersusPDF } from '@/lib/pdfReportGenerator';
import {
  descargarLibroExcelXLSX,
  descargarCSVEstilizado,
  calcularScoreDataROIUniversal,
  obtenerSemaforoScoreDataROI,
  formatearNombreCarreraEjecutivo,
  leerEstadoDescubridorGlobal,
  PILARES_DATAROI_DEF,
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC,
  type ClavePilarDataROI,
  type ValorCeldaExcel
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  MACRO_REGIONES_5,
  REGIONES_META,
  EVENTO_DATOS_ACTUALIZADOS,
  PREPA_FALLBACK_EMERGENCIA,
  type CodigoGenero,
  type RegionClave,
  type DimCarreraRow,
  type BenchmarkPrepaRow,
  type SatelitePrepaRow,
  type SateliteCulturaRow,
  type PrediccionRoiRow,
  type PerfilEdadAnuiesRow,
  type MetaPipelineInfo,
  calcularVentanasTemporales,
  construirBenchmarksPrepaMap,
  construirSatelitesPrepaMap,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  calcularIndicadoresSatelite,
  obtenerCapExDinamico,
  obtenerSemestresDefault,
  calcularCostoOcultoROI,
  calcularAniosRetornoDinamico,
  esCeldaSateliteValida,
  normalizarRegion,
  padCve,
  numSeguro,
  coincideBusquedaCiudadana,
  DATAROI_VERSION_ACTUAL
} from '@/lib/dataroiEngine';
import MicroAyuda from '@/components/MicroAyuda';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend
} from 'recharts';
import {
  ArrowLeft,
  ArrowRight,
  Scale,
  Search,
  Plus,
  X,
  Check,
  Share2,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Trophy,
  AlertTriangle,
  Loader2,
  MapPin,
  Users,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export interface NavbarResumenPayload {
  catalogo: DimCarreraRow[];
  totalCertificadas: number;
  certificadasCves: string[];
  metaPipeline: MetaPipelineInfo;
  prepaRows: BenchmarkPrepaRow[];
  satPrepaRows: SatelitePrepaRow[];
  mediasSatPorRegSexo: Record<string, { estrato: number; nepotismo: number }>;
}

interface CarreraVersusApiData {
  satelites: SateliteCulturaRow[];
  series: PrediccionRoiRow[];
  perfilEdadAnuies?: PerfilEdadAnuiesRow[];
  costoOcultoResumen?: {
    indice_carga_oculta: number;
    categoria_carga: string;
    total_estandar_min_mxn: number;
    total_estandar_max_mxn: number;
    total_supervivencia_min_mxn: number;
    total_supervivencia_max_mxn: number;
    tipo_exposicion_ia: string;
  } | null;
}

const PALETA_COLORBLIND = [
  {
    hex: '#2563EB',
    forma: 'circle' as const,
    nombre: 'Azul',
    badgeClass: 'bg-blue-600 text-white border-blue-600',
    pillSoftClass: 'bg-blue-50 text-blue-700 border-blue-200',
    ringClass: 'ring-blue-500/30 border-blue-500'
  },
  {
    hex: '#BE185D',
    forma: 'square' as const,
    nombre: 'Carmín',
    badgeClass: 'bg-pink-700 text-white border-pink-700',
    pillSoftClass: 'bg-pink-50 text-pink-800 border-pink-200',
    ringClass: 'ring-pink-600/30 border-pink-600'
  },
  {
    hex: '#C2410C',
    forma: 'diamond' as const,
    nombre: 'Naranja',
    badgeClass: 'bg-orange-700 text-white border-orange-700',
    pillSoftClass: 'bg-orange-50 text-orange-800 border-orange-200',
    ringClass: 'ring-orange-600/30 border-orange-600'
  }
];

const SUGERENCIAS_CLAVES = ['061300', '091200', '042100', '041300', '071400', '031100'];

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

function parseGeneroQuery(raw: string | null): CodigoGenero {
  if (!raw) return 0;
  const v = raw.trim().toLowerCase();
  if (v === '1' || v === 'hombres' || v === 'hombre') return 1;
  if (v === '2' || v === 'mujeres' || v === 'mujer') return 2;
  return 0;
}

function obtenerSectorPrincipal(sat: SateliteCulturaRow | null | undefined): string {
  if (!sat) return 'Privado / Mixto';
  const sectores = [
    { nombre: 'Corporativo', val: numSeguro(sat.pct_corp, 0) },
    { nombre: 'PYME', val: numSeguro(sat.pct_pyme, 0) },
    { nombre: 'Indep./Micro', val: numSeguro(sat.pct_micro, 0) },
    { nombre: 'Gobierno', val: numSeguro(sat.pct_gobierno, 0) }
  ].sort((a, b) => b.val - a.val);
  return sectores[0]?.val > 0 ? sectores[0].nombre : 'Privado / Mixto';
}

function guardarCvesEnStorage(nextCves: string[]) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DESCUBRIDOR);
    const parsed = raw ? JSON.parse(raw) : {};
    const limpio = Array.from(new Set(nextCves.map(padCve).filter(Boolean))).slice(0, 3);
    window.localStorage.setItem(
      STORAGE_KEY_DESCUBRIDOR,
      JSON.stringify({ ...parsed, carrerasCompararCves: limpio })
    );
    window.dispatchEvent(new Event(EVENTO_VERSUS_SYNC));
  } catch {
    // ignore storage quota errors
  }
}

function MarkerSvg({
  forma,
  color,
  size = 12
}: {
  forma: 'circle' | 'square' | 'diamond';
  color: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      {forma === 'circle' && <circle cx="8" cy="8" r="5.5" fill={color} stroke="#ffffff" strokeWidth="1.5" />}
      {forma === 'square' && <rect x="2.5" y="2.5" width="11" height="11" rx="2" fill={color} stroke="#ffffff" strokeWidth="1.5" />}
      {forma === 'diamond' && <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill={color} stroke="#ffffff" strokeWidth="1.5" />}
    </svg>
  );
}

function CompararQuerySync({
  certificadasSet,
  onHydrate
}: {
  certificadasSet: Set<string>;
  onHydrate: (params: { cves: string[]; region: RegionClave; genero: CodigoGenero }) => void;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const cvesParam = searchParams.get('cves') ?? searchParams.get('comparar') ?? searchParams.get('carreras');
    const regParam = searchParams.get('region');
    const genParam = searchParams.get('genero');

    const region = regParam ? normalizarRegion(regParam) : 'nacional';
    const genero = parseGeneroQuery(genParam);

    let cves: string[] = [];
    if (cvesParam !== null) {
      cves = Array.from(
        new Set(
          cvesParam
            .split(',')
            .map(s => padCve(s.trim()))
            .filter(c => c.length > 0 && (certificadasSet.size === 0 || certificadasSet.has(c)))
        )
      ).slice(0, 3);
    } else {
      const estado = leerEstadoDescubridorGlobal();
      cves = Array.from(
        new Set(
          (estado.carrerasCompararCves || [])
            .map(padCve)
            .filter(c => c.length > 0 && (certificadasSet.size === 0 || certificadasSet.has(c)))
        )
      ).slice(0, 3);
    }

    onHydrate({ cves, region, genero });
  }, [searchParams, certificadasSet, onHydrate]);

  return null;
}

export default function CompararClient({ resumenInicial }: { resumenInicial: NavbarResumenPayload }) {
  const router = useRouter();
  const [resumen, setResumen] = useState<NavbarResumenPayload>(resumenInicial);
  const [cvesSeleccionadas, setCvesSeleccionadas] = useState<string[]>([]);
  const [regionActiva, setRegionActiva] = useState<RegionClave>('nacional');
  const [generoActivo, setGeneroActivo] = useState<CodigoGenero>(0);
  const [busqueda, setBusqueda] = useState('');
  const [selectorAbierto, setSelectorAbierto] = useState(true);
  const [hidratado, setHidratado] = useState(false);

  const [datosVersus, setDatosVersus] = useState<Record<string, CarreraVersusApiData>>({});
  const [pilaresMediosPorRegSexo, setPilaresMediosPorRegSexo] = useState<
    Record<number, Record<string, Record<ClavePilarDataROI, number>>> | null
  >(null);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);

  const certificadasSet = useMemo(
    () => new Set(resumen.certificadasCves.map(padCve)),
    [resumen.certificadasCves]
  );

  const catalogoMap = useMemo(() => {
    const map = new Map<string, DimCarreraRow>();
    resumen.catalogo.forEach(c => map.set(padCve(c.cve_carrera), c));
    return map;
  }, [resumen.catalogo]);

  const carrerasCertificadas = useMemo(() => {
    return resumen.catalogo
      .filter(c => certificadasSet.size === 0 || certificadasSet.has(padCve(c.cve_carrera)))
      .sort((a, b) =>
        formatearNombreCarreraEjecutivo(padCve(a.cve_carrera), a.nombre_carrera).localeCompare(
          formatearNombreCarreraEjecutivo(padCve(b.cve_carrera), b.nombre_carrera),
          'es'
        )
      );
  }, [resumen.catalogo, certificadasSet]);

  const sincronizarUrlYEstado = useCallback(
    (nextCves: string[], nextRegion: RegionClave, nextGenero: CodigoGenero) => {
      const limpias = Array.from(new Set(nextCves.map(padCve).filter(Boolean))).slice(0, 3);
      setCvesSeleccionadas(limpias);
      guardarCvesEnStorage(limpias);

      const qs = new URLSearchParams();
      if (limpias.length > 0) qs.set('cves', limpias.join(','));
      if (nextRegion !== 'nacional') qs.set('region', nextRegion);
      if (nextGenero !== 0) qs.set('genero', String(nextGenero));
      const queryStr = qs.toString();
      router.replace(queryStr ? `/comparar?${queryStr}` : '/comparar', { scroll: false });
    },
    [router]
  );

  const handleHydrate = useCallback(
    ({ cves, region, genero }: { cves: string[]; region: RegionClave; genero: CodigoGenero }) => {
      setCvesSeleccionadas(cves);
      setRegionActiva(region);
      setGeneroActivo(genero);
      setSelectorAbierto(cves.length < 2);
      setHidratado(true);
    },
    []
  );

  useEffect(() => {
    const onStorageSync = () => {
      const estado = leerEstadoDescubridorGlobal();
      const limpias = Array.from(
        new Set(
          (estado.carrerasCompararCves || [])
            .map(padCve)
            .filter(c => c.length > 0 && (certificadasSet.size === 0 || certificadasSet.has(c)))
        )
      ).slice(0, 3);
      setCvesSeleccionadas(limpias);
    };

    const onDatosActualizados = async () => {
      const nextTick = Date.now();
      setReloadTick(nextTick);
      try {
        const res = await fetch(`/api/datos/navbar?v=${nextTick}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          setResumen(json);
        }
      } catch {
        // silent fallback to current resumen
      }
    };

    window.addEventListener(EVENTO_VERSUS_SYNC, onStorageSync);
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDatosActualizados);
    return () => {
      window.removeEventListener(EVENTO_VERSUS_SYNC, onStorageSync);
      window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDatosActualizados);
    };
  }, [certificadasSet]);

  useEffect(() => {
    if (!hidratado) return;
    if (cvesSeleccionadas.length < 2) {
      setCargando(false);
      setErrorCarga(null);
      return;
    }

    let cancelado = false;
    setCargando(true);
    setErrorCarga(null);

    const url = `/api/datos/versus?cves=${encodeURIComponent(cvesSeleccionadas.join(','))}${reloadTick > 0 ? `&v=${reloadTick}` : ''}`;
    fetch(url, reloadTick > 0 ? { cache: 'no-store' } : undefined)
      .then(async res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(json => {
        if (cancelado) return;
        setDatosVersus(json.carreras || {});
        setPilaresMediosPorRegSexo(json.pilaresMediosPorRegSexo || null);
        setCargando(false);
      })
      .catch(err => {
        if (cancelado) return;
        setErrorCarga(err instanceof Error ? err.message : 'Error al consultar datos comparativos');
        setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [hidratado, cvesSeleccionadas, reloadTick]);

  const toggleCarrera = (cveRaw: string) => {
    const cve = padCve(cveRaw);
    if (cvesSeleccionadas.includes(cve)) {
      const next = cvesSeleccionadas.filter(c => c !== cve);
      sincronizarUrlYEstado(next, regionActiva, generoActivo);
      if (next.length < 2) setSelectorAbierto(true);
    } else if (cvesSeleccionadas.length < 3) {
      const next = [...cvesSeleccionadas, cve];
      sincronizarUrlYEstado(next, regionActiva, generoActivo);
      if (next.length >= 2) setSelectorAbierto(false);
    }
  };

  const cambiarRegion = (reg: RegionClave) => {
    setRegionActiva(reg);
    sincronizarUrlYEstado(cvesSeleccionadas, reg, generoActivo);
  };

  const cambiarGenero = (gen: CodigoGenero) => {
    setGeneroActivo(gen);
    sincronizarUrlYEstado(cvesSeleccionadas, regionActiva, gen);
  };

  const ventanas = useMemo(
    () => calcularVentanasTemporales([], resumen.metaPipeline),
    [resumen.metaPipeline]
  );

  const benchPrepaMap = useMemo(
    () => construirBenchmarksPrepaMap(resumen.prepaRows, ventanas, resumen.satPrepaRows),
    [resumen.prepaRows, ventanas, resumen.satPrepaRows]
  );

  const carrerasFiltradasSelector = useMemo(() => {
    const q = busqueda.trim();
    if (!q) return carrerasCertificadas;
    return carrerasCertificadas.filter(c => {
      const cve = padCve(c.cve_carrera);
      const nomEj = formatearNombreCarreraEjecutivo(cve, c.nombre_carrera);
      return coincideBusquedaCiudadana(q, [nomEj, c.nombre_carrera, cve]);
    });
  }, [carrerasCertificadas, busqueda]);

  const perfilesComparados = useMemo(() => {
    if (cvesSeleccionadas.length < 2) return [];

    const prepaAct = benchPrepaMap[regionActiva] || benchPrepaMap.nacional || PREPA_FALLBACK_EMERGENCIA;
    const prepaSalario = prepaAct.sueldo_prepa[generoActivo] || PREPA_FALLBACK_EMERGENCIA.sueldo_prepa[0];
    const mediaReg =
      resumen.mediasSatPorRegSexo[`${regionActiva}_${generoActivo}`] ||
      resumen.mediasSatPorRegSexo[`nacional_${generoActivo}`] ||
      resumen.mediasSatPorRegSexo['nacional_0'] || { estrato: 42, nepotismo: 48.3 };

    return cvesSeleccionadas.map((cve, idx) => {
      const info = catalogoMap.get(cve);
      const api = datosVersus[cve];
      const satelites = api?.satelites || [];
      const series = api?.series || [];
      const perfilEdadAnuies = api?.perfilEdadAnuies || [];
      const costoOcultoResumen = api?.costoOcultoResumen || null;

      const satDirecto = satelites.find(
        s =>
          normalizarRegion(s.region) === regionActiva &&
          Number(s.sexo ?? 0) === generoActivo &&
          esCeldaSateliteValida(s, regionActiva, generoActivo)
      );
      const satNac =
        satelites.find(
          s =>
            normalizarRegion(s.region) === 'nacional' &&
            Number(s.sexo ?? 0) === generoActivo &&
            esCeldaSateliteValida(s, 'nacional', generoActivo)
        ) ||
        satelites.find(
          s =>
            normalizarRegion(s.region) === 'nacional' &&
            Number(s.sexo ?? 0) === 0 &&
            esCeldaSateliteValida(s, 'nacional', 0)
        );

      const filasSerieActiva = (() => {
        const dir = series.filter(
          r => normalizarRegion(r.cve_ent) === regionActiva && Number(r.sexo ?? 0) === generoActivo
        );
        if (dir.length > 0) return dir;
        if (generoActivo === 0) {
          const comb = series.filter(
            r => normalizarRegion(r.cve_ent) === regionActiva && (Number(r.sexo) === 1 || Number(r.sexo) === 2)
          );
          if (comb.length > 0) return comb;
        }
        const nacDir = series.filter(
          r => normalizarRegion(r.cve_ent) === 'nacional' && Number(r.sexo ?? 0) === generoActivo
        );
        if (nacDir.length > 0) return nacDir;
        return series.filter(
          r => normalizarRegion(r.cve_ent) === 'nacional' && (Number(r.sexo) === 1 || Number(r.sexo) === 2)
        );
      })();

      const sinMuestraContexto = !satDirecto && (regionActiva !== 'nacional' || generoActivo !== 0);
      const satUsado = satDirecto || satNac || null;

      const sueldoActivo = calcularSueldoConsolidadoCelda(filasSerieActiva, ventanas, 0);
      const primaVsPrepaPct =
        prepaSalario > 0 && sueldoActivo > 0
          ? Number((((sueldoActivo - prepaSalario) / prepaSalario) * 100).toFixed(1))
          : 0;
      const tendAct = clasificarTendenciaRealDinamica(filasSerieActiva, ventanas);

      const indSat = calcularIndicadoresSatelite({
        sat: satUsado,
        sueldoMensual: sueldoActivo,
        sueldoPrepa: prepaSalario,
        mediaEstratoContexto: mediaReg.estrato,
        mediaNepotismoContexto: mediaReg.nepotismo
      });

      const fEmp = filasSerieActiva.filter(
        r => ventanas.aniosEmpleo.includes(Number(r.anio)) && numSeguro(r.poblacion_activa_total, 0) > 0
      );
      const loteEmp = fEmp.length > 0 ? fEmp : filasSerieActiva.filter(r => numSeguro(r.poblacion_activa_total, 0) > 0);
      const sumaPea = loteEmp.reduce((a, r) => a + numSeguro(r.poblacion_activa_total, 0), 0);
      const sumaDes = loteEmp.reduce((a, r) => a + numSeguro(r.desempleados_reales, 0), 0);
      const desempleoActivo =
        sumaPea > 0 ? Number(Math.max(0, (sumaDes / sumaPea) * 100).toFixed(1)) : 3.5;

      const filaRec =
        filasSerieActiva.find(r => Number(r.anio) === ventanas.anioMax) ||
        filasSerieActiva[filasSerieActiva.length - 1];
      const saturacion = numSeguro(filaRec?.indice_saturacion_pct, 92);

      const riesgoIA = numSeguro(satUsado?.riesgo_ia_score, 40);
      const pHomeOffice = numSeguro(satUsado?.pct_home_office, 0);
      const hrsHogar =
        generoActivo === 0
          ? Number(
              (
                (numSeguro(satUsado?.hrs_doble_jornada_hombres, 0) +
                  numSeguro(satUsado?.hrs_doble_jornada_mujeres, 0)) /
                2
              ).toFixed(1)
            )
          : generoActivo === 1
            ? numSeguro(satUsado?.hrs_doble_jornada_hombres, 0)
            : numSeguro(satUsado?.hrs_doble_jornada_mujeres, 0);

      const evalUniversal = calcularScoreDataROIUniversal({
        Prima_vs_Prepa_Pct: primaVsPrepaPct,
        Desempleo_Abierto_Pct: desempleoActivo,
        Saturacion_ANUIES_Pct: saturacion > 5 ? Math.round(saturacion) : 100,
        Empleo_Calidad_OIT_Pct: indSat.calidadOitPct,
        Formalidad_Total_Pct: indSat.formalidadTotalPct,
        Meritocracia_Pct: indSat.meritocraciaPct,
        Blindaje_IA_Pct: indSat.blindajeIAPct,
        Cambio_Real_PostPandemia_Pct: tendAct.cambioRealPct,
        Tendencia_Codigo: tendAct.codigo,
        Empleo_Unico_Pct: indSat.pctEmpleoUnico,
        Arraigo_Local_Pct: indSat.pctArraigoLocal
      });

      const costoOcultoCalc = costoOcultoResumen
        ? calcularCostoOcultoROI(costoOcultoResumen, 'estandar')
        : null;
      const costoEquipo = costoOcultoCalc
        ? costoOcultoCalc.montoActivo
        : obtenerCapExDinamico(cve, info?.capex_mxn).costoEquipo;

      const roiPublica = calcularAniosRetornoDinamico({
        sueldoCarrera: sueldoActivo,
        sueldoPrepa: prepaSalario,
        cve,
        escenario: 'publica',
        semestres: obtenerSemestresDefault(cve, info?.semestres_default),
        capexMxn: info?.capex_mxn,
        costoOperativoMxn: costoEquipo,
        costosRoi: resumen.metaPipeline.costos_roi
      });
      const roiPrivada = calcularAniosRetornoDinamico({
        sueldoCarrera: sueldoActivo,
        sueldoPrepa: prepaSalario,
        cve,
        escenario: 'privada_media',
        semestres: obtenerSemestresDefault(cve, info?.semestres_default),
        capexMxn: info?.capex_mxn,
        costoOperativoMxn: costoEquipo,
        costosRoi: resumen.metaPipeline.costos_roi
      });

      const sueldosPorRegion: Record<string, number | null> = {};
      const sueldosMacro = MACRO_REGIONES_5.map(reg => {
        const fReg = series.filter(
          r => normalizarRegion(r.cve_ent) === reg && Number(r.sexo ?? 0) === generoActivo
        );
        const sReg = calcularSueldoConsolidadoCelda(fReg, ventanas, 0);
        const redondeado = Math.round(sReg);
        sueldosPorRegion[reg] = redondeado > 0 ? redondeado : null;
        return { reg, sueldo: redondeado };
      });

      const nombreEj = formatearNombreCarreraEjecutivo(cve, info?.nombre_carrera || `Carrera ${cve}`);

      const canastaUrb =
        resumen.metaPipeline.canasta_completa_urbana && Number(resumen.metaPipeline.canasta_completa_urbana) > 0
          ? Number(resumen.metaPipeline.canasta_completa_urbana)
          : null;
      const canastasBasicas = canastaUrb ? Number((sueldoActivo / canastaUrb).toFixed(1)) : null;

      const edadCelda =
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === regionActiva && Number(r.sexo ?? 0) === generoActivo) ||
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === regionActiva && Number(r.sexo ?? 0) === 0) ||
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === 'nacional' && Number(r.sexo ?? 0) === generoActivo) ||
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === 'nacional' && Number(r.sexo ?? 0) === 0) ||
        null;

      const anuiesCelda =
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === regionActiva && Number(r.sexo ?? 0) === generoActivo) ||
        perfilEdadAnuies.find(r => normalizarRegion(r.region) === regionActiva && Number(r.sexo ?? 0) === 0) ||
        null;

      const sueldoJoven22_29 =
        edadCelda?.sueldo_joven_22_29 != null && Number.isFinite(Number(edadCelda.sueldo_joven_22_29))
          ? Math.round(Number(edadCelda.sueldo_joven_22_29))
          : null;
      const admisionAnuiesPct =
        anuiesCelda?.tasa_admision_pct != null && Number.isFinite(Number(anuiesCelda.tasa_admision_pct))
          ? Number(Number(anuiesCelda.tasa_admision_pct).toFixed(1))
          : null;
      const titulacionAnuiesPct =
        anuiesCelda?.tasa_titulacion_pct != null && Number.isFinite(Number(anuiesCelda.tasa_titulacion_pct))
          ? Number(Number(anuiesCelda.tasa_titulacion_pct).toFixed(1))
          : null;

      const fmtK = (n: number) => {
        const abs = Math.abs(n || 0);
        if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
        if (abs >= 1000) return `$${Math.round(n / 1000)}k`;
        return `$${Math.round(n || 0)}`;
      };
      const costosOcultosEstandarTxt = costoOcultoResumen
        ? `${fmtK(costoOcultoResumen.total_estandar_min_mxn)}–${fmtK(costoOcultoResumen.total_estandar_max_mxn)}`
        : null;
      const costosOcultosSupervivenciaTxt = costoOcultoResumen
        ? `${fmtK(costoOcultoResumen.total_supervivencia_min_mxn)}–${fmtK(costoOcultoResumen.total_supervivencia_max_mxn)}`
        : null;
      const tipoExposicionIA =
        costoOcultoResumen?.tipo_exposicion_ia ||
        satUsado?.tipo_exposicion_ia ||
        (riesgoIA <= 20 ? 'resiliente' : riesgoIA <= 60 ? 'aumentacion' : 'automatizacion');

      return {
        cve,
        slotIdx: idx,
        paleta: PALETA_COLORBLIND[idx] || PALETA_COLORBLIND[0],
        nombre: nombreEj,
        nombreOficial: info?.nombre_carrera || nombreEj,
        nombreCorto: nombreEj.length > 26 ? `${nombreEj.slice(0, 24)}…` : nombreEj,
        sinMuestraContexto,
        sueldo: Math.round(sueldoActivo),
        sueldoJoven22_29,
        canastasBasicas,
        prepaSalario: Math.round(prepaSalario),
        primaVsPrepaPct,
        roiPublica,
        roiPrivada,
        roiPublicaTxt: roiPublica === null ? 'Sin retorno vs. Prepa' : roiPublica === 1 ? '1 año' : `${roiPublica} años`,
        costoEquipo,
        indiceCargaOculta: costoOcultoResumen ? Math.round(Number(costoOcultoResumen.indice_carga_oculta)) : null,
        categoriaCargaOculta: costoOcultoResumen?.categoria_carga ?? null,
        costosOcultosEstandarTxt,
        costosOcultosSupervivenciaTxt,
        admisionAnuiesPct,
        titulacionAnuiesPct,
        tipoExposicionIA,
        formalidadPct: indSat.formalidadTotalPct,
        calidadEstablePct: indSat.calidadOitPct,
        ocupacionPct: Number((100 - desempleoActivo).toFixed(1)),
        desempleoPct: desempleoActivo,
        saturacionPct: Math.round(saturacion),
        meritoPct: indSat.meritocraciaPct,
        blindajeIAPct: indSat.blindajeIAPct,
        empleoUnicoPct: indSat.pctEmpleoUnico,
        sectorPrincipal: obtenerSectorPrincipal(satUsado),
        riesgoIA: Math.round(riesgoIA),
        homeOfficePct: Number(pHomeOffice.toFixed(1)),
        hrsHogar,
        cambioRealPct: tendAct.cambioRealPct,
        tendenciaEtiqueta: tendAct.etiqueta,
        score: Math.round(evalUniversal.score),
        semaforo: obtenerSemaforoScoreDataROI(evalUniversal.score),
        pilares: evalUniversal.pilares,
        sueldosMacro,
        sueldosPorRegion
      };
    });
  }, [
    cvesSeleccionadas,
    benchPrepaMap,
    regionActiva,
    generoActivo,
    resumen.mediasSatPorRegSexo,
    resumen.metaPipeline.costos_roi,
    resumen.metaPipeline.canasta_completa_urbana,
    catalogoMap,
    datosVersus,
    ventanas
  ]);

  const todasSinMuestra = useMemo(
    () => perfilesComparados.length >= 2 && perfilesComparados.every(p => p.sinMuestraContexto),
    [perfilesComparados]
  );

  const datosBarrasRegionales = useMemo(() => {
    if (perfilesComparados.length < 2) return [];
    return MACRO_REGIONES_5.map(reg => {
      const fila: Record<string, string | number | boolean> = {
        region: REGIONES_META[reg]?.corto || reg
      };
      perfilesComparados.forEach(p => {
        const val = p.sueldosPorRegion[reg];
        const tiene = Boolean(val && val > 0);
        fila[p.cve] = tiene ? Number(val) : 0;
        fila[`sinDato_${p.cve}`] = !tiene;
      });
      return fila;
    });
  }, [perfilesComparados]);

  const { ticksYRegionales, techoYRegionales } = useMemo(() => {
    let maxVal = 20000;
    perfilesComparados.forEach(p => {
      MACRO_REGIONES_5.forEach(reg => {
        const v = p.sueldosPorRegion[reg];
        if (v && v > maxVal) maxVal = v;
      });
    });
    const techo = Math.max(25000, Math.ceil((maxVal * 1.1) / 5000) * 5000);
    const paso = techo >= 60000 ? 10000 : 5000;
    const ticks: number[] = [];
    for (let t = 0; t <= techo; t += paso) ticks.push(t);
    return { ticksYRegionales: ticks, techoYRegionales: techo };
  }, [perfilesComparados]);

  const regionesSinMuestraNota = useMemo(() => {
    if (perfilesComparados.length < 2) return [] as { nombre: string; regiones: string[] }[];
    return perfilesComparados
      .map(p => ({
        nombre: p.nombreCorto,
        regiones: MACRO_REGIONES_5.filter(reg => !(p.sueldosPorRegion[reg] && p.sueldosPorRegion[reg]! > 0)).map(
          reg => REGIONES_META[reg]?.corto || reg
        )
      }))
      .filter(item => item.regiones.length > 0);
  }, [perfilesComparados]);

  const pilaresMediosActivos = useMemo(() => {
    return (
      pilaresMediosPorRegSexo?.[generoActivo]?.[regionActiva] ||
      pilaresMediosPorRegSexo?.[0]?.nacional ||
      null
    );
  }, [pilaresMediosPorRegSexo, generoActivo, regionActiva]);

  const urlCompartible = useMemo(() => {
    const qs = new URLSearchParams();
    if (cvesSeleccionadas.length > 0) qs.set('cves', cvesSeleccionadas.join(','));
    if (regionActiva !== 'nacional') qs.set('region', regionActiva);
    if (generoActivo !== 0) qs.set('genero', String(generoActivo));
    const q = qs.toString();
    return q ? `/comparar?${q}` : '/comparar';
  }, [cvesSeleccionadas, regionActiva, generoActivo]);

  const copiarEnlace = async () => {
    try {
      const fullUrl =
        typeof window !== 'undefined' ? `${window.location.origin}${urlCompartible}` : urlCompartible;
      await navigator.clipboard.writeText(fullUrl);
      setEnlaceCopiado(true);
      setTimeout(() => setEnlaceCopiado(false), 2200);
    } catch {
      // ignore clipboard blocked
    }
  };

  const exportarPDF = () => {
    if (perfilesComparados.length < 2) return;
    descargarComparativaVersusPDF({
      regionNombre: REGIONES_META[regionActiva].nombre,
      regionCorto: regionActiva === 'nacional' ? 'Nacional' : REGIONES_META[regionActiva].corto,
      perfilEtiqueta: generoActivo === 0 ? 'Todos' : generoActivo === 1 ? 'Hombres' : 'Mujeres',
      sueldoPrepa: perfilesComparados[0]?.prepaSalario || 0,
      pilaresMediosRegionales: pilaresMediosActivos,
      nombreArchivo: `DataROI_Comparativa_${cvesSeleccionadas.join('_')}.pdf`,
      carreras: perfilesComparados.map(p => ({
        cve_carrera: p.cve,
        nombre_carrera: p.nombre,
        sinMuestraContexto: p.sinMuestraContexto,
        scoreDataROI: p.score,
        sueldo_esperado: p.sueldo,
        premioVsPrepaPct: p.primaVsPrepaPct,
        roiPublica: p.roiPublica,
        roiPrivada: p.roiPrivada,
        costoEquipo: p.costoEquipo,
        tasaCalidadOIT: p.calidadEstablePct,
        tasaDesempleo: p.desempleoPct,
        saturacionPct: p.saturacionPct,
        meritoPct: p.meritoPct,
        blindajeIA: p.blindajeIAPct,
        empleoUnicoPct: p.empleoUnicoPct,
        sectorPrincipal: p.sectorPrincipal,
        canastasBasicas: p.canastasBasicas,
        sueldoJoven22_29: p.sueldoJoven22_29,
        formalidadInegiPct: p.formalidadPct,
        admisionAnuiesPct: p.admisionAnuiesPct,
        titulacionAnuiesPct: p.titulacionAnuiesPct,
        indiceCargaOculta: p.indiceCargaOculta,
        costosOcultosResumenTxt: p.costosOcultosEstandarTxt && p.costosOcultosSupervivenciaTxt
          ? `Est: ${p.costosOcultosEstandarTxt} | Sup: ${p.costosOcultosSupervivenciaTxt}`
          : null,
        tipoExposicionIA: p.tipoExposicionIA,
        pilaresRadar: { ...p.pilares },
        sueldosPorRegion: p.sueldosPorRegion
      }))
    });
  };

  const exportarExcel = () => {
    if (perfilesComparados.length < 2) return;
    const regionTxt = REGIONES_META[regionActiva].corto;
    const perfilTxt = generoActivo === 0 ? 'Todos' : generoActivo === 1 ? 'Hombres' : 'Mujeres';
    const headers: string[] = [
      'Clave de carrera',
      'Carrera',
      'Región',
      'Perfil',
      'Estatus_Muestra',
      'Score DataROI (0-100)',
      'Sueldo Mensual (MXN)',
      'Canastas Básicas Urbanas',
      'Salario Joven 22-29 (MXN)',
      'Prima vs Prepa (%)',
      'ROI Pública',
      'Empleo Estable con Prestaciones (%)',
      'Formalidad Oficial INEGI (%)',
      'Ocupación (%)',
      'Admisión ANUIES (%)',
      'Titulación ANUIES (%)',
      'Índice Carga Oculta (0-100)',
      'Costos Ocultos Estándar',
      'Costos Ocultos Supervivencia',
      'Riesgo frente a IA (%)',
      'Tipo Exposición IA',
      'Teletrabajo ENOE (%)',
      'Carga Hogar (h/sem)',
      'Cambio Real Post-Pandemia (%)',
      ...PILARES_DATAROI_DEF.map(p => `${p.label} (/100)`)
    ];
    const rows: ValorCeldaExcel[][] = perfilesComparados.map(p => {
      const sinMuestra = Boolean(p.sinMuestraContexto);
      const valReg = <T extends string | number>(v: T): T | string =>
        sinMuestra ? 'Sin muestra en esta región' : v;
      return [
        p.cve,
        p.nombre,
        regionTxt,
        perfilTxt,
        sinMuestra ? 'Sin muestra en esta región' : 'Muestra directa',
        valReg(p.score),
        valReg(p.sueldo),
        valReg(p.canastasBasicas ?? 'N/D'),
        valReg(p.sueldoJoven22_29 ?? 'N/D'),
        valReg(p.primaVsPrepaPct),
        valReg(p.roiPublicaTxt),
        valReg(p.calidadEstablePct),
        valReg(p.formalidadPct),
        valReg(p.ocupacionPct),
        valReg(p.admisionAnuiesPct ?? 'Sin registro'),
        valReg(p.titulacionAnuiesPct ?? 'Sin registro'),
        p.indiceCargaOculta ?? 'N/D',
        p.costosOcultosEstandarTxt ?? 'N/D',
        p.costosOcultosSupervivenciaTxt ?? 'N/D',
        p.riesgoIA,
        p.tipoExposicionIA,
        valReg(p.homeOfficePct),
        valReg(p.hrsHogar),
        valReg(p.cambioRealPct),
        ...PILARES_DATAROI_DEF.map(d =>
          sinMuestra ? 'Sin muestra en esta región' : Math.round(p.pilares[d.key] ?? 0)
        )
      ];
    });
    descargarLibroExcelXLSX(`DataROI_Comparativa_${cvesSeleccionadas.join('_')}.xlsx`, [
      {
        nombre: 'Comparativa Versus',
        cabeceras: headers,
        filas: rows
      }
    ]);
  };

  const exportarCSV = () => {
    if (perfilesComparados.length < 2) return;
    const regionTxt = REGIONES_META[regionActiva].corto;
    const perfilTxt = generoActivo === 0 ? 'Todos' : generoActivo === 1 ? 'Hombres' : 'Mujeres';
    const headers = [
      'Clave_Carrera',
      'Carrera',
      'Region',
      'Perfil',
      'Estatus_Muestra',
      'Score_DataROI',
      'Sueldo_Mensual_MXN',
      'Canastas_Basicas_Urbanas',
      'Sueldo_Joven_22_29_MXN',
      'Prima_vs_Prepa_Pct',
      'ROI_Publica',
      'Empleo_Estable_Prestaciones_Pct',
      'Formalidad_Oficial_INEGI_Pct',
      'Ocupacion_Pct',
      'Admision_ANUIES_Pct',
      'Titulacion_ANUIES_Pct',
      'Indice_Carga_Oculta',
      'Costos_Ocultos_Estandar',
      'Costos_Ocultos_Supervivencia',
      'Riesgo_IA_Pct',
      'Tipo_Exposicion_IA',
      'Teletrabajo_ENOE_Pct',
      'Carga_Hogar_Hrs_Sem',
      'Cambio_Real_PostPandemia_Pct',
      ...PILARES_DATAROI_DEF.map(p => `Pilar_${p.key}`)
    ];
    const rows: ValorCeldaExcel[][] = perfilesComparados.map(p => {
      const sinMuestra = Boolean(p.sinMuestraContexto);
      const valReg = <T extends string | number>(v: T): T | string =>
        sinMuestra ? 'Sin muestra en esta región' : v;
      return [
        p.cve,
        p.nombre,
        regionTxt,
        perfilTxt,
        sinMuestra ? 'Sin muestra en esta región' : 'Muestra directa',
        valReg(p.score),
        valReg(p.sueldo),
        valReg(p.canastasBasicas ?? 'N/D'),
        valReg(p.sueldoJoven22_29 ?? 'N/D'),
        valReg(p.primaVsPrepaPct),
        valReg(p.roiPublicaTxt),
        valReg(p.calidadEstablePct),
        valReg(p.formalidadPct),
        valReg(p.ocupacionPct),
        valReg(p.admisionAnuiesPct ?? 'Sin registro'),
        valReg(p.titulacionAnuiesPct ?? 'Sin registro'),
        p.indiceCargaOculta ?? 'N/D',
        p.costosOcultosEstandarTxt ?? 'N/D',
        p.costosOcultosSupervivenciaTxt ?? 'N/D',
        p.riesgoIA,
        p.tipoExposicionIA,
        valReg(p.homeOfficePct),
        valReg(p.hrsHogar),
        valReg(p.cambioRealPct),
        ...PILARES_DATAROI_DEF.map(d =>
          sinMuestra ? 'Sin muestra en esta región' : Math.round(p.pilares[d.key] ?? 0)
        )
      ];
    });
    descargarCSVEstilizado(`DataROI_Comparativa_${cvesSeleccionadas.join('_')}.csv`, headers, rows);
  };

  return (
    <main className="min-h-screen bg-[#f8fafc] text-slate-900 pb-14 print:min-h-0 print:pb-0">
      <Suspense fallback={null}>
        <CompararQuerySync certificadasSet={certificadasSet} onHydrate={handleHydrate} />
      </Suspense>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Header ejecutivo */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-semibold">
                <Link href="/" className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Catálogo Nacional
                </Link>
                <span>/</span>
                <span className="text-slate-900 font-bold">Comparativa Cara a Cara</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 flex items-center gap-2.5">
                <Scale className="w-6 h-6 text-blue-600 shrink-0" />
                <span>Comparador Ejecutivo de Carreras (Versus)</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl inline-flex flex-wrap items-center gap-1.5">
                <span>
                  Evalúa hasta 3 licenciaturas lado a lado con los 6 pilares DataROI, salarios en {resumen.metaPipeline.etiqueta_pesos_base}
                </span>
                <MicroAyuda termino="inpc" />
                <span>y disponibilidad de datos en cada región.</span>
              </p>
            </div>

            {perfilesComparados.length >= 2 && (
              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copiarEnlace}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {enlaceCopiado ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5 text-slate-600" />}
                  {enlaceCopiado ? 'Enlace copiado' : 'Copiar enlace'}
                </button>
                <button
                  type="button"
                  onClick={exportarPDF}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> PDF Ejecutivo
                </button>
                <button
                  type="button"
                  onClick={exportarExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                </button>
                <button
                  type="button"
                  onClick={exportarCSV}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  CSV
                </button>
              </div>
            )}
          </div>

          {/* Controles contexto + slots */}
          <div className="no-print mt-5 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {cvesSeleccionadas.map((cve, idx) => {
                const info = catalogoMap.get(cve);
                const nom = formatearNombreCarreraEjecutivo(cve, info?.nombre_carrera || cve);
                const pal = PALETA_COLORBLIND[idx] || PALETA_COLORBLIND[0];
                return (
                  <div
                    key={cve}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${pal.pillSoftClass}`}
                  >
                    <MarkerSvg forma={pal.forma} color={pal.hex} size={13} />
                    <span className="truncate max-w-[180px] sm:max-w-[220px]">{nom}</span>
                    <button
                      type="button"
                      onClick={() => toggleCarrera(cve)}
                      aria-label={`Quitar ${nom}`}
                      className="min-w-[32px] min-h-[32px] -my-1 -mr-1 inline-flex items-center justify-center rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectorAbierto(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Editar selección ({cvesSeleccionadas.length}/3)</span>
                {selectorAbierto ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-0.5 min-h-[36px]">
                <MapPin className="w-3.5 h-3.5 text-slate-600" />
                <select
                  aria-label="Región de análisis"
                  value={regionActiva}
                  onChange={e => cambiarRegion(e.target.value as RegionClave)}
                  className="min-h-[34px] py-1 bg-transparent text-xs font-bold text-slate-800 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                >
                  {REGIONES_ORDEN.map(r => (
                    <option key={r} value={r}>
                      {r === 'nacional' ? 'Nacional (México)' : REGIONES_META[r].corto}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
                <Users className="w-3.5 h-3.5 text-slate-600 ml-1.5 mr-0.5" />
                {[
                  { id: 0 as CodigoGenero, label: 'Todos' },
                  { id: 1 as CodigoGenero, label: 'Hombres' },
                  { id: 2 as CodigoGenero, label: 'Mujeres' }
                ].map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => cambiarGenero(g.id)}
                    className={`px-2.5 py-1 min-h-[28px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      generoActivo === g.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Selector interactivo (visible automáticamente si 0–1 carreras o al desplegar) */}
          {selectorAbierto && (
            <div className="no-print mt-4 pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Buscar carrera u oficio"
                    value={busqueda}
                    onChange={e => setBusqueda(e.target.value)}
                    placeholder="Buscar carrera (ej. médico, programación, 061300)..."
                    className="w-full min-h-[38px] pl-9 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 placeholder-slate-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-slate-600">Sugeridas:</span>
                  {SUGERENCIAS_CLAVES.filter(c => certificadasSet.has(c)).map(c => {
                    const info = catalogoMap.get(c);
                    const sel = cvesSeleccionadas.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleCarrera(c)}
                        disabled={!sel && cvesSeleccionadas.length >= 3}
                        className={`px-2.5 py-1 min-h-[28px] rounded-lg font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                          sel
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        {sel ? <Check className="w-3 h-3 inline mr-1" aria-hidden="true" /> : '+ '}
                        {formatearNombreCarreraEjecutivo(c, info?.nombre_carrera || c)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">
                {carrerasFiltradasSelector.map(c => {
                  const cve = padCve(c.cve_carrera);
                  const idx = cvesSeleccionadas.indexOf(cve);
                  const seleccionada = idx >= 0;
                  const pal = seleccionada ? PALETA_COLORBLIND[idx] : null;
                  const deshabilitada = !seleccionada && cvesSeleccionadas.length >= 3;
                  const nombreEj = formatearNombreCarreraEjecutivo(cve, c.nombre_carrera);
                  return (
                    <button
                      key={cve}
                      type="button"
                      onClick={() => toggleCarrera(cve)}
                      disabled={deshabilitada}
                      className={`text-left px-3 py-2 min-h-[36px] rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        seleccionada
                          ? `${pal?.pillSoftClass} font-bold ring-1 ${pal?.ringClass}`
                          : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/30 font-semibold'
                      }`}
                    >
                      <span className="truncate">{nombreEj}</span>
                      <span className="shrink-0 text-[11px] font-mono text-slate-600 flex items-center gap-1">
                        {cve}
                        {seleccionada ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Estado amigable 0 o 1 carrera */}
        {cvesSeleccionadas.length < 2 && (
          <section className="bg-white rounded-2xl border border-dashed border-blue-300 p-8 text-center space-y-3">
            <Scale className="w-8 h-8 text-blue-600 mx-auto" />
            <h2 className="text-lg font-black text-slate-900">
              {cvesSeleccionadas.length === 0
                ? 'Selecciona entre 2 y 3 carreras para iniciar la comparativa'
                : 'Agrega 1 o 2 carreras más para comparar cara a cara'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
              Usa el selector superior o explora el{' '}
              <Link href="/descubrir" className="font-bold text-blue-600 underline">
                Descubridor de Carreras
              </Link>{' '}
              para encontrar las carreras que mejor te convengan con datos de ENOE y ANUIES.
            </p>
          </section>
        )}

        {cargando && cvesSeleccionadas.length >= 2 && (
          <div aria-busy="true" aria-label="Cargando comparativa" className="min-h-[1200px] space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-center gap-3 text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <p className="text-xs font-bold">Cargando datos regionales y los 6 pilares DataROI…</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
              {[0, 1, 2].map(i => (
                <div key={i} className="h-[230px] bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="h-5 w-28 bg-slate-200 rounded" />
                  <div className="h-6 w-3/4 bg-slate-200 rounded" />
                  <div className="grid grid-cols-2 gap-2 pt-3">
                    <div className="h-14 bg-slate-100 rounded-xl" />
                    <div className="h-14 bg-slate-100 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
            <div className="h-[420px] bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-3">
              <div className="h-6 w-64 bg-slate-200 rounded" />
              <div className="h-80 bg-slate-100 rounded-xl" />
            </div>
            <div className="h-[340px] bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-3">
              <div className="h-6 w-72 bg-slate-200 rounded" />
              <div className="h-60 bg-slate-100 rounded-xl" />
            </div>
            <div className="h-[460px] bg-white rounded-2xl border border-slate-200 p-6 animate-pulse" />
          </div>
        )}

        {errorCarga && cvesSeleccionadas.length >= 2 && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-xs font-bold">
            No pudimos cargar los datos comparativos ({errorCarga}). Intenta recargar en unos segundos.
          </div>
        )}

        {/* Vista comparativa activa (2-3 carreras) */}
        {!cargando && !errorCarga && perfilesComparados.length >= 2 && (
          <>
            {/* Tarjetas resumen por slot */}
            <section className={`grid grid-cols-1 ${perfilesComparados.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
              {perfilesComparados.map(p => (
                <article
                  key={p.cve}
                  className="print-avoid-break bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black border ${p.paleta.pillSoftClass}`}>
                        <MarkerSvg forma={p.paleta.forma} color={p.paleta.hex} size={12} />
                        Opción #{p.slotIdx + 1} · {p.cve}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-slate-900 text-white">
                        {p.score}/100
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 leading-snug">
                      <Link href={`/carrera/${p.cve}`} className="hover:text-blue-600 transition-colors">
                        {p.nombre}
                      </Link>
                    </h2>
                    {p.nombreOficial !== p.nombre && (
                      <p className="text-[11px] font-medium text-slate-500 line-clamp-1">{p.nombreOficial}</p>
                    )}

                    {p.sinMuestraContexto && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Sin muestra suficiente en esta región (dato nacional)
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 text-xs">
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold text-slate-600 uppercase">Salario mensual</p>
                      <p className="text-base font-black text-slate-900">{formatoMoneda(p.sueldo)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold text-slate-600 uppercase">ROI Pública</p>
                      <p className="text-base font-black text-slate-900">{p.roiPublicaTxt}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold text-slate-600 uppercase inline-flex items-center gap-1">
                        <span>Empleo Estable</span>
                        <MicroAyuda termino="empleo_estable" />
                      </p>
                      <p className="text-sm font-black text-slate-900">{p.calidadEstablePct.toFixed(1)}%</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold text-slate-600 uppercase inline-flex items-center gap-1">
                        <span>Saturación ANUIES</span>
                        <MicroAyuda termino="saturacion" />
                      </p>
                      <p className="text-sm font-black text-slate-900">{p.saturacionPct}%</p>
                    </div>
                  </div>

                  <Link
                    href={`/carrera/${p.cve}?region=${regionActiva}&genero=${generoActivo === 0 ? 'total' : generoActivo === 1 ? 'hombres' : 'mujeres'}`}
                    className="no-print inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Abrir ficha completa <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </article>
              ))}
            </section>

            {/* Gráfico de 6 Pilares con carriles separados + promedio regional */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-950">
                    Desempeño en los 6 Pilares DataROI (0–100)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {(() => {
                      const formas = perfilesComparados.map(p =>
                        p.paleta.forma === 'circle'
                          ? `${p.nombreCorto} (círculo azul)`
                          : p.paleta.forma === 'square'
                            ? `${p.nombreCorto} (cuadrado carmín)`
                            : `${p.nombreCorto} (diamante naranja)`
                      );
                      const lista =
                        formas.length <= 1
                          ? formas[0] || ''
                          : `${formas.slice(0, -1).join(', ')} y ${formas[formas.length - 1]}`;
                      return `Comparación directa de ${lista} frente a la marca vertical de promedio en ${REGIONES_META[regionActiva].corto}.`;
                    })()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                  {perfilesComparados.map(p => (
                    <span key={p.cve} className="inline-flex items-center gap-1.5 text-slate-800">
                      <MarkerSvg forma={p.paleta.forma} color={p.paleta.hex} size={13} />
                      <span>{p.nombreCorto}</span>
                    </span>
                  ))}
                  {pilaresMediosActivos && (
                    <span className="inline-flex items-center gap-1.5 text-slate-700 pl-2 border-l border-slate-200">
                      <span className="w-0.5 h-3.5 bg-slate-800 inline-block" aria-hidden="true" />
                      <span>Promedio {REGIONES_META[regionActiva].corto}</span>
                    </span>
                  )}
                </div>
              </div>

              {todasSinMuestra ? (
                <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-6 text-center space-y-2">
                  <AlertTriangle className="w-6 h-6 text-amber-600 mx-auto" />
                  <p className="text-xs sm:text-sm font-bold text-amber-900">
                    Ninguna de las carreras seleccionadas alcanza muestra estadística directa para este cruce región/perfil.
                  </p>
                  <p className="text-xs text-amber-800">
                    Cambia a &ldquo;Todo México&rdquo; o selecciona &ldquo;Todos&rdquo; para comparar los 6 pilares completos.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {PILARES_DATAROI_DEF.map(pilar => {
                    const puntos = perfilesComparados.map(p => ({
                      cve: p.cve,
                      nombre: p.nombreCorto,
                      paleta: p.paleta,
                      sinMuestra: p.sinMuestraContexto,
                      valor: Math.max(0, Math.min(100, Math.round(p.pilares[pilar.key as ClavePilarDataROI] ?? 0)))
                    }));
                    const mediaPilarRaw = pilaresMediosActivos?.[pilar.key as ClavePilarDataROI];
                    const mediaPilar =
                      typeof mediaPilarRaw === 'number' && Number.isFinite(mediaPilarRaw)
                        ? Math.max(0, Math.min(100, Math.round(mediaPilarRaw)))
                        : null;

                    return (
                      <div key={pilar.key} className="print-avoid-break rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-slate-900">{pilar.label}</span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                              Peso {pilar.pesoPct}%
                            </span>
                            {mediaPilar !== null && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-800">
                                Promedio regional: {mediaPilar}/100
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          {puntos.map(pt => (
                            <div
                              key={pt.cve}
                              className="flex flex-col sm:grid sm:grid-cols-[156px_1fr_62px] sm:items-center gap-1 sm:gap-2.5"
                            >
                              <div className="flex items-center justify-between gap-2 sm:block min-w-0">
                                <span className="text-[11px] font-bold text-slate-700 truncate block" title={pt.nombre}>
                                  {pt.nombre}
                                </span>
                                <span className="sm:hidden text-xs font-black text-slate-900 tabular-nums shrink-0">
                                  {pt.sinMuestra ? 'Sin dato' : `${pt.valor}/100`}
                                </span>
                              </div>

                              {pt.sinMuestra ? (
                                <div className="h-5 flex items-center text-[11px] font-semibold text-amber-800">
                                  Sin dato suficiente en esta región
                                </div>
                              ) : (
                                <div className="relative h-5 flex items-center px-1.5">
                                  <div className="w-full h-2.5 rounded-full bg-slate-200/90 relative overflow-visible">
                                    <div
                                      className="h-2.5 rounded-full transition-all"
                                      style={{
                                        width: `${pt.valor}%`,
                                        backgroundColor: pt.paleta.hex,
                                        opacity: 0.35
                                      }}
                                    />
                                    {[25, 50, 75].map(tick => (
                                      <div
                                        key={tick}
                                        className="absolute top-0 bottom-0 w-px bg-slate-300/90"
                                        style={{ left: `${tick}%` }}
                                      />
                                    ))}
                                    {mediaPilar !== null && (
                                      <div
                                        title={`Promedio regional: ${mediaPilar}/100`}
                                        className="absolute -top-1.5 -bottom-1.5 w-[2px] bg-slate-800 z-10 pointer-events-none"
                                        style={{ left: `${mediaPilar}%` }}
                                      />
                                    )}
                                    <div
                                      title={`${pt.nombre}: ${pt.valor}/100`}
                                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 transition-all"
                                      style={{ left: `${pt.valor}%` }}
                                    >
                                      <MarkerSvg forma={pt.paleta.forma} color={pt.paleta.hex} size={13} />
                                    </div>
                                  </div>
                                </div>
                              )}

                              <span className="hidden sm:block text-xs font-black text-slate-900 text-right tabular-nums">
                                {pt.sinMuestra ? 'Sin dato' : `${pt.valor}/100`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <div className="grid grid-cols-1 sm:grid-cols-[156px_1fr_62px] gap-2.5 px-3.5">
                    <span className="hidden sm:block" />
                    <div className="flex justify-between text-[11px] font-mono text-slate-600 px-1.5">
                      <span>0</span>
                      <span>25</span>
                      <span>50</span>
                      <span>75</span>
                      <span>100</span>
                    </div>
                    <span className="hidden sm:block" />
                  </div>
                </div>
              )}
            </section>

            {/* Gráfica regional 5 zonas */}
            <section className="print-avoid-break bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-950">
                  Comparativo Salarial por Macro-Región (MXN/mes)
                </h2>
                <p className="text-xs text-slate-600">
                  Sueldo consolidado en las 5 regiones económicas de México según el perfil seleccionado.
                </p>
              </div>
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={datosBarrasRegionales} margin={{ top: 10, right: 12, left: 2, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="region"
                      interval={0}
                      tickFormatter={(val: string) =>
                        val === 'Bajío-Occ.' ? 'Bajío' : val === 'Sur-Sureste' ? 'Sur' : val
                      }
                      tick={{ fontSize: 10.5, fill: '#475569', fontWeight: 700 }}
                    />
                    <YAxis
                      width={46}
                      domain={[0, techoYRegionales]}
                      ticks={ticksYRegionales}
                      tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <RechartsTooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as Record<string, string | number | boolean> | undefined;
                        return (
                          <div className="bg-slate-900/95 text-white p-2.5 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1 max-w-[230px]">
                            <p className="font-black text-blue-300">{String(label || '')}</p>
                            {perfilesComparados.map(car => {
                              const sinDato = Boolean(row?.[`sinDato_${car.cve}`]);
                              const valorNum = Number(row?.[car.cve] || 0);
                              return (
                                <div key={car.cve} className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="inline-flex items-center gap-1.5 text-slate-200 truncate">
                                    <MarkerSvg forma={car.paleta.forma} color={car.paleta.hex} size={10} />
                                    <span className="truncate">{car.nombreCorto}</span>
                                  </span>
                                  <strong className={`font-black shrink-0 ${sinDato ? 'text-amber-300' : 'text-white'}`}>
                                    {sinDato ? 'Sin dato suficiente' : formatoMoneda(valorNum)}
                                  </strong>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }}
                    />
                    <Legend
                      content={() => (
                        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-xs font-bold text-slate-700">
                          {perfilesComparados.map(p => (
                            <span key={p.cve} className="inline-flex items-center gap-1.5">
                              <MarkerSvg forma={p.paleta.forma} color={p.paleta.hex} size={11} />
                              <span>{p.nombreCorto}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    />
                    {perfilesComparados.map(p => (
                      <Bar
                        key={p.cve}
                        dataKey={p.cve}
                        name={p.cve}
                        fill={p.paleta.hex}
                        shape={(barProps: unknown) => {
                          const b = barProps as {
                            x?: number;
                            y?: number;
                            width?: number;
                            height?: number;
                            fill?: string;
                            payload?: Record<string, string | number | boolean>;
                          };
                          const bx = Number(b.x ?? 0);
                          const by = Number(b.y ?? 0);
                          const bw = Math.max(4, Number(b.width ?? 0));
                          const bh = Math.max(0, Number(b.height ?? 0));
                          const sinDato = Boolean(b.payload?.[`sinDato_${p.cve}`]) || bh <= 0;
                          if (sinDato) {
                            const baselineY = by + bh;
                            return (
                              <g>
                                <rect
                                  x={bx + 1}
                                  y={baselineY - 22}
                                  width={Math.max(4, bw - 2)}
                                  height={20}
                                  rx={4}
                                  fill="#F8FAFC"
                                  stroke={b.fill || p.paleta.hex}
                                  strokeWidth={1.2}
                                  strokeDasharray="3 2"
                                />
                                <text
                                  x={bx + bw / 2}
                                  y={baselineY - 9}
                                  textAnchor="middle"
                                  fontSize={8.5}
                                  fontWeight={700}
                                  fill="#64748B"
                                >
                                  {bw < 34 ? '—' : 'Sin dato'}
                                </text>
                              </g>
                            );
                          }
                          return (
                            <rect
                              x={bx}
                              y={by}
                              width={bw}
                              height={bh}
                              rx={6}
                              fill={b.fill || p.paleta.hex}
                            />
                          );
                        }}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {regionesSinMuestraNota.length > 0 && (
                <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 leading-snug">
                  <strong>Nota sobre cobertura regional:</strong>{' '}
                  {regionesSinMuestraNota
                    .map(item => `${item.nombre}: sin dato suficiente en ${item.regiones.join(', ')}`)
                    .join(' · ')}
                  .
                </p>
              )}
            </section>

            {/* Tabla comparativa de ganadores */}
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-slate-100 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h2 className="text-base sm:text-lg font-black text-slate-950">
                  Matriz Ejecutiva de Ganadores por Indicador
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold">
                    <tr>
                      <th className="px-4 py-3">Indicador</th>
                      {perfilesComparados.map(p => (
                        <th key={p.cve} className="px-4 py-3 text-slate-900">
                          <span className="inline-flex items-center gap-1.5">
                            <MarkerSvg forma={p.paleta.forma} color={p.paleta.hex} size={11} />
                            {p.nombreCorto}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      {
                        label: 'Calificación DataROI (0–100)',
                        vals: perfilesComparados.map(p => p.score) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.score} / 100`,
                        mayorMejor: true
                      },
                      {
                        label: 'Sueldo Mensual Consolidado',
                        vals: perfilesComparados.map(p => p.sueldo) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => formatoMoneda(p.sueldo),
                        mayorMejor: true
                      },
                      {
                        label: 'Canastas Básicas Urbanas (INEGI)',
                        vals: perfilesComparados.map(p => p.canastasBasicas) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          p.canastasBasicas !== null ? `${p.canastasBasicas} canastas` : 'Sin dato suficiente',
                        mayorMejor: true
                      },
                      {
                        label: 'Salario Joven (22–29 años)',
                        vals: perfilesComparados.map(p => p.sueldoJoven22_29) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          p.sueldoJoven22_29 !== null ? formatoMoneda(p.sueldoJoven22_29) : 'Sin dato suficiente',
                        mayorMejor: true
                      },
                      {
                        label: 'Prima Salarial vs. Preparatoria',
                        vals: perfilesComparados.map(p => p.primaVsPrepaPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          `${p.primaVsPrepaPct >= 0 ? '+' : ''}${p.primaVsPrepaPct.toFixed(1)}%`,
                        mayorMejor: true
                      },
                      {
                        label: 'Empleo Estable (entre asalariados)',
                        vals: perfilesComparados.map(p => p.calidadEstablePct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.calidadEstablePct.toFixed(1)}%`,
                        mayorMejor: true
                      },
                      {
                        label: 'Formalidad Oficial INEGI',
                        vals: perfilesComparados.map(p => p.formalidadPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.formalidadPct.toFixed(1)}%`,
                        mayorMejor: true
                      },
                      {
                        label: 'Tasa de empleo (personas ocupadas)',
                        vals: perfilesComparados.map(p => p.ocupacionPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.ocupacionPct.toFixed(1)}%`,
                        mayorMejor: true
                      },
                      {
                        label: 'Admisión ANUIES (%)',
                        vals: perfilesComparados.map(p => p.admisionAnuiesPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          p.admisionAnuiesPct !== null ? `${p.admisionAnuiesPct.toFixed(1)}%` : 'Sin registro ANUIES',
                        mayorMejor: true
                      },
                      {
                        label: 'Titulación ANUIES (%)',
                        vals: perfilesComparados.map(p => p.titulacionAnuiesPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          p.titulacionAnuiesPct !== null ? `${p.titulacionAnuiesPct.toFixed(1)}%` : 'Sin registro ANUIES',
                        mayorMejor: true
                      },
                      {
                        label: 'Costos Ocultos (Estándar / Supervivencia)',
                        vals: perfilesComparados.map(p => p.indiceCargaOculta) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          p.costosOcultosEstandarTxt && p.costosOcultosSupervivenciaTxt
                            ? `Est: ${p.costosOcultosEstandarTxt} · Sup: ${p.costosOcultosSupervivenciaTxt} (Carga ${p.indiceCargaOculta}/100)`
                            : 'Sin dato suficiente',
                        mayorMejor: false
                      },
                      {
                        label: 'Exposición frente a IA en México',
                        vals: perfilesComparados.map(p => p.riesgoIA) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => {
                          const etiq =
                            p.tipoExposicionIA === 'resiliente'
                              ? 'Bajo riesgo'
                              : p.tipoExposicionIA === 'automatizacion'
                                ? 'Automatizable'
                                : 'Asistida por IA';
                          return `${etiq} (${p.riesgoIA}/100 riesgo)`;
                        },
                        mayorMejor: false
                      },
                      {
                        label: 'Trabajo desde casa',
                        vals: perfilesComparados.map(p => p.homeOfficePct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.homeOfficePct.toFixed(1)}%`,
                        mayorMejor: true
                      },
                      {
                        label: 'Doble Jornada Hogar (hrs/sem)',
                        vals: perfilesComparados.map(p => p.hrsHogar) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) => `${p.hrsHogar.toFixed(1)} hrs`,
                        mayorMejor: false
                      },
                      {
                        label: 'Tendencia Real Post-Pandemia',
                        vals: perfilesComparados.map(p => p.cambioRealPct) as (number | null)[],
                        fmt: (p: (typeof perfilesComparados)[number]) =>
                          `${p.cambioRealPct >= 0 ? '+' : ''}${p.cambioRealPct.toFixed(1)}%`,
                        mayorMejor: true
                      }
                    ].map(row => {
                      const validos = row.vals.filter((v): v is number => v !== null && Number.isFinite(v));
                      const mejorVal = validos.length > 0 ? (row.mayorMejor ? Math.max(...validos) : Math.min(...validos)) : null;
                      return (
                        <tr key={row.label} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-bold text-slate-700">{row.label}</td>
                          {perfilesComparados.map((p, i) => {
                            const valActual = row.vals[i];
                            const esGanador = mejorVal !== null && valActual !== null && valActual === mejorVal;
                            return (
                              <td
                                key={p.cve}
                                className={`px-4 py-3 font-bold ${
                                  esGanador ? 'text-emerald-700 bg-emerald-50/50' : 'text-slate-700'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  {row.fmt(p)}
                                  {esGanador && <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* Footer dinámico */}
        <footer className="text-center text-[11px] text-slate-600 pt-4 pb-2 space-y-1">
          <p className="font-semibold">
            DataROI México {resumen.metaPipeline.version || DATAROI_VERSION_ACTUAL} · {ventanas.cierreTexto} · Corte {resumen.metaPipeline.etiqueta_corte} · {resumen.metaPipeline.etiqueta_pesos_base}
          </p>
          <p>
            Fuentes oficiales: Microdatos ENOE INEGI y Anuario Estadístico ANUIES.{' '}
            <Link href="/metodologia" className="font-black text-blue-700 hover:text-blue-900 hover:underline">
              Ver metodología completa
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
