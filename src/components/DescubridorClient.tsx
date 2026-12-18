"use client";

import React, { Suspense, useState, useMemo, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  calcularScoreDataROIUniversal,
  obtenerSemaforoScoreDataROI,
  leerEstadoDescubridorGlobal,
  guardarCarrerasCompararGlobal,
  guardarPreferenciasDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  PALETA_SLOTS_VERSUS_ACCESIBLE,
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC,
  ValorCeldaExcel,
  EstiloCeldaExcel
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  REGIONES_META,
  PREPA_FALLBACK_EMERGENCIA,
  META_PIPELINE_FALLBACK,
  EVENTO_DATOS_ACTUALIZADOS,
  DATAROI_VERSION_ACTUAL,
  CodigoGenero,
  RegionClave,
  BenchmarksPrepaMap,
  MetaPipelineInfo,
  VentanasTemporales,
  obtenerCapExDinamico,
  obtenerSemestresDefault,
  calcularAniosRetornoDinamico,
  calcularPercentil,
  etiquetaTendenciaDesdeCodigo,
  numSeguro
} from '@/lib/dataroiEngine';
import type {
  DescubridorCarreraItem,
  DescubridorMediasRegionales
} from '@/lib/dataroiServerData';
import MicroAyuda from '@/components/MicroAyuda';
import {
  Home, ShieldAlert, Scale, ChevronRight, ChevronLeft, Trophy,
  ShieldCheck, Compass, Building, CheckCircle2,
  Briefcase, Medal, Banknote, AlertCircle,
  TrendingUp, TrendingDown, Minus, Activity,
  ArrowUpDown, ChevronDown, ChevronUp, AlertTriangle,
  MapPin, Users, Landmark, RotateCcw, Info, Anchor,
  SlidersHorizontal, Wand2, Check,
  Share2, Download, FileSpreadsheet, Target, Search
} from 'lucide-react';

type ModoEvaluacionRanking = 'calificacion' | 'afinidad';
type CriterioOrden = 'principal_desc' | 'principal_asc' | 'salario_desc' | 'salario_asc';
type ModoVistaFiltros = 'wizard' | 'colapsado' | 'expandido';

const MAX_PRIORIDADES = 5;
const MAX_COMPARAR = 3;

const TABLA_PESOS_EXACTOS: Record<number, number[]> = {
  1: [100],
  2: [60, 40],
  3: [50, 30, 20],
  4: [42, 26, 18, 14],
  5: [36, 24, 18, 12, 10]
};

const ESTADOS_A_MACRO_REGION: { nombre: string; region: Exclude<RegionClave, 'nacional'> }[] = [
  { nombre: 'Aguascalientes', region: 'bajio' },
  { nombre: 'Baja California', region: 'noroeste' },
  { nombre: 'Baja California Sur', region: 'noroeste' },
  { nombre: 'Campeche', region: 'sur' },
  { nombre: 'Chiapas', region: 'sur' },
  { nombre: 'Chihuahua', region: 'norte' },
  { nombre: 'Ciudad de México (CDMX)', region: 'centro' },
  { nombre: 'Coahuila', region: 'norte' },
  { nombre: 'Colima', region: 'bajio' },
  { nombre: 'Durango', region: 'noroeste' },
  { nombre: 'Estado de México', region: 'centro' },
  { nombre: 'Guanajuato', region: 'bajio' },
  { nombre: 'Guerrero', region: 'sur' },
  { nombre: 'Hidalgo', region: 'centro' },
  { nombre: 'Jalisco', region: 'bajio' },
  { nombre: 'Michoacán', region: 'bajio' },
  { nombre: 'Morelos', region: 'centro' },
  { nombre: 'Nayarit', region: 'noroeste' },
  { nombre: 'Nuevo León', region: 'norte' },
  { nombre: 'Oaxaca', region: 'sur' },
  { nombre: 'Puebla', region: 'centro' },
  { nombre: 'Querétaro', region: 'bajio' },
  { nombre: 'Quintana Roo', region: 'sur' },
  { nombre: 'San Luis Potosí', region: 'bajio' },
  { nombre: 'Sinaloa', region: 'noroeste' },
  { nombre: 'Sonora', region: 'noroeste' },
  { nombre: 'Tabasco', region: 'sur' },
  { nombre: 'Tamaulipas', region: 'norte' },
  { nombre: 'Tlaxcala', region: 'centro' },
  { nombre: 'Veracruz', region: 'sur' },
  { nombre: 'Yucatán', region: 'sur' },
  { nombre: 'Zacatecas', region: 'bajio' }
];

function normalizarEstadoTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const COLORES_VERSUS = PALETA_SLOTS_VERSUS_ACCESIBLE;

const ESTILOS_GENERO: Record<CodigoGenero, {
  activoBtn: string;
  activoCard: string;
  iconoActivo: string;
  badgeActivo: string;
}> = {
  0: {
    activoBtn: 'bg-slate-900 text-white shadow-xs',
    activoCard: 'border-slate-800 bg-slate-50/80 ring-2 ring-slate-900/10',
    iconoActivo: 'text-slate-900',
    badgeActivo: 'bg-slate-900 text-white'
  },
  2: {
    activoBtn: 'bg-violet-600 text-white shadow-xs',
    activoCard: 'border-violet-600 bg-violet-50/45 ring-2 ring-violet-600/15',
    iconoActivo: 'text-violet-600',
    badgeActivo: 'bg-violet-600 text-white'
  },
  1: {
    activoBtn: 'bg-blue-600 text-white shadow-xs',
    activoCard: 'border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15',
    iconoActivo: 'text-blue-600',
    badgeActivo: 'bg-blue-600 text-white'
  }
};

const PATHS_CARTOGRAFICOS_MEXICO: Record<Exclude<RegionClave, 'nacional'>, string> = {
  norte: "M 44.1,22.1 L 66.5,20.0 L 64.8,23.8 L 91.5,33.1 L 131.8,46.7 L 166.9,46.5 L 180.9,46.5 L 180.9,38.6 L 211.5,38.6 L 217.9,45.4 L 226.9,51.5 L 237.4,60.0 L 243.3,70.0 L 247.7,80.6 L 256.8,86.4 L 271.4,92.2 L 282.6,77.0 L 297.0,76.6 L 309.4,84.3 L 318.3,97.5 L 324.4,108.8 L 334.8,119.7 L 338.7,133.2 L 343.6,142.3 L 357.4,148.2 L 369.9,152.5 L 376.8,151.9 L 370.0,168.8 L 366.9,182.6 L 365.6,208.4 L 363.9,217.8 L 365.2,222.2 L 344.0,218.7 L 317.5,203.3 L 305.2,180.2 L 266.3,172.5 L 255.7,135.9 L 216.9,157.1 L 176.3,130.1 L 162.0,142.2 L 162.3,140.8 L 153.3,136.4 L 142.9,127.0 L 138.5,113.6 L 129.0,112.0 L 118.8,101.9 L 110.5,92.5 L 109.7,86.5 L 100.2,72.0 L 94.0,57.2 L 94.2,49.8 L 81.5,42.2 L 75.6,43.0 L 65.5,37.7 L 62.7,45.6 L 65.6,54.8 L 67.3,69.2 L 73.4,77.2 L 86.5,90.4 L 89.4,95.0 L 92.1,96.3 L 94.4,103.0 L 97.5,102.7 L 99.9,110.9 L 73.7,110.9 L 75.7,108.7 L 76.4,100.0 L 62.8,86.2 L 52.4,80.9 L 45.9,68.9 L 39.3,56.3 L 31.2,40.9 L 24.0,23.6 L 44.1,22.1 Z",
  noroeste: "M 225.2,256.5 L 231.1,254.6 L 229.2,249.1 L 233.3,244.2 L 233.4,237.5 L 227.4,228.9 L 225.8,221.2 L 219.9,211.5 L 204.4,192.3 L 186.6,177.3 L 178.0,165.3 L 162.9,157.4 L 159.6,152.7 L 162.0,142.2 L 176.3,130.1 L 216.9,157.1 L 255.7,135.9 L 266.3,172.5 L 276.9,184.0 L 259.3,197.5 L 254.0,218.7 L 255.7,245.6 L 227.5,257.2 L 225.5,257.2 L 225.2,256.5 Z M 101.1,115.1 L 106.4,120.0 L 110.2,126.8 L 121.3,136.6 L 127.1,154.5 L 132.4,163.0 L 137.3,172.0 L 138.3,182.1 L 146.8,182.8 L 153.8,191.5 L 160.3,200.1 L 159.8,203.6 L 152.4,210.6 L 149.3,210.5 L 144.6,198.8 L 133.1,187.9 L 120.3,178.5 L 111.3,173.7 L 111.9,159.6 L 109.2,149.1 L 100.8,143.2 L 88.7,134.6 L 86.3,137.1 L 81.9,132.0 L 71.0,127.4 L 60.6,116.2 L 61.9,114.8 L 69.1,115.9 L 73.7,110.9 L 99.9,110.9 L 101.1,115.1 Z",
  bajio: "M 282.6,303.8 L 264.5,297.7 L 257.2,289.0 L 238.2,278.0 L 229.4,265.9 L 225.5,257.2 L 227.5,257.2 L 255.7,245.6 L 254.0,218.7 L 259.3,197.5 L 276.9,184.0 L 266.3,172.5 L 305.2,180.2 L 317.5,203.3 L 344.0,218.7 L 356.3,226.4 L 356.3,239.8 L 333.4,243.7 L 324.6,261.0 L 319.3,278.3 L 317.5,295.7 L 289.5,304.6 L 282.6,303.8 Z",
  centro: "M 356.3,239.8 L 366.9,255.2 L 377.5,272.6 L 379.3,299.5 L 361.6,305.3 L 351.1,303.4 L 336.9,295.7 L 317.5,295.7 L 319.3,278.3 L 324.6,261.0 L 333.4,243.7 L 356.3,239.8 Z",
  sur: "M 367.0,228.3 L 372.4,237.7 L 376.0,252.6 L 387.7,267.0 L 391.8,278.0 L 398.7,287.4 L 417.4,292.5 L 424.7,300.6 L 440.2,295.2 L 453.7,293.3 L 466.9,289.8 L 478.0,286.5 L 489.2,278.7 L 493.4,267.4 L 494.9,251.3 L 497.9,245.6 L 509.9,240.6 L 528.6,236.1 L 544.2,236.8 L 554.9,235.2 L 559.1,239.2 L 558.5,248.5 L 549.1,260.0 L 544.9,271.7 L 548.1,275.0 L 545.5,283.4 L 541.0,298.4 L 536.6,293.4 L 532.9,293.7 L 529.5,294.0 L 523.2,305.6 L 520.0,303.3 L 517.8,304.2 L 518.0,307.1 L 501.7,306.9 L 485.2,306.9 L 485.2,317.7 L 477.2,317.8 L 483.8,324.2 L 490.3,328.6 L 492.3,332.8 L 495.1,334.0 L 494.7,340.5 L 472.0,340.6 L 463.5,356.3 L 466.0,359.9 L 464.0,364.4 L 463.5,370.0 L 443.6,349.3 L 434.5,343.0 L 420.0,338.0 L 410.2,339.4 L 396.0,346.6 L 387.1,348.5 L 374.6,343.5 L 361.4,339.8 L 344.9,331.0 L 331.7,328.3 L 311.7,319.3 L 296.9,310.1 L 292.5,305.0 L 289.5,304.6 L 317.5,295.7 L 336.9,295.7 L 351.1,303.4 L 361.6,305.3 L 379.3,299.5 L 377.5,272.6 L 366.9,255.2 L 356.3,239.8 L 356.3,226.4 L 344.0,218.7 L 365.2,222.2 L 367.0,228.3 Z"
};

const ETIQUETAS_MAPA: { id: Exclude<RegionClave, 'nacional'>; label: string; x: number; y: number; w: number }[] = [
  { id: 'norte', label: 'NORTE', x: 238, y: 107, w: 58 },
  { id: 'noroeste', label: 'NOROESTE', x: 222, y: 185, w: 76 },
  { id: 'bajio', label: 'BAJÍO-OCC.', x: 294, y: 242, w: 78 },
  { id: 'centro', label: 'CENTRO', x: 350, y: 277, w: 62 },
  { id: 'sur', label: 'SUR-SURESTE', x: 432, y: 318, w: 92 }
];

function obtenerEstiloJerarquiaPrioridad(orden?: number) {
  if (!orden) {
    return {
      btn: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70',
      icono: 'bg-slate-100 text-slate-700',
      badge: ''
    };
  }
  if (orden === 1) {
    return {
      btn: 'border-blue-600 bg-blue-50/55 ring-2 ring-blue-600/15 shadow-2xs',
      icono: 'bg-blue-600 text-white',
      badge: 'bg-blue-600 text-white'
    };
  }
  if (orden === 2) {
    return {
      btn: 'border-indigo-600 bg-indigo-50/45 ring-1 ring-indigo-600/15',
      icono: 'bg-indigo-600 text-white',
      badge: 'bg-indigo-600 text-white'
    };
  }
  if (orden === 3) {
    return {
      btn: 'border-teal-600 bg-teal-50/45 ring-1 ring-teal-600/15',
      icono: 'bg-teal-600 text-white',
      badge: 'bg-teal-600 text-white'
    };
  }
  if (orden === 4) {
    return {
      btn: 'border-sky-600 bg-sky-50/45',
      icono: 'bg-sky-600 text-white',
      badge: 'bg-sky-700 text-white'
    };
  }
  return {
    btn: 'border-slate-600 bg-slate-100/75',
    icono: 'bg-slate-800 text-white',
    badge: 'bg-slate-800 text-white'
  };
}

const PREFERENCIAS = [
  { id: 'empleabilidad', label: 'Alta empleabilidad', corto: 'Empleabilidad', icon: <Briefcase className="w-4 h-4" />, desc: 'Bajo desempleo abierto y baja saturación de egresados ANUIES.' },
  { id: 'formalidad', label: 'Empleo estable y prestaciones', corto: 'Empleo estable', icon: <ShieldCheck className="w-4 h-4" />, desc: 'Contrato escrito y fondo de retiro AFORE sin pluriempleo.' },
  { id: 'corporativo', label: 'Empresas y corporativos', corto: 'Corporativo', icon: <Building className="w-4 h-4" />, desc: 'Alta inserción en grandes empresas y corporativos.' },
  { id: 'emprendimiento', label: 'Independencia y PYME', corto: 'Independiente', icon: <Compass className="w-4 h-4" />, desc: 'Ideal para consultorio propio, despacho, agencia o autoempleo.' },
  { id: 'remoto', label: 'Trabajo desde casa', corto: 'Desde casa', icon: <Home className="w-4 h-4" />, desc: 'Observado en domicilio en la ENOE. No incluye esquemas híbridos corporativos.' },
  { id: 'movilidad', label: 'Movilidad social', corto: 'Meritocracia', icon: <Scale className="w-4 h-4" />, desc: 'Contratación sin nepotismo, apertura socioeconómica y salto salarial.' },
  { id: 'equidad', label: 'Equidad laboral', corto: 'Equidad', icon: <CheckCircle2 className="w-4 h-4" />, desc: 'Paridad salarial por sexo y cobertura de licencia parental.' },
  { id: 'ia', label: 'Protección frente a IA', corto: 'Protección IA y tendencia', icon: <ShieldAlert className="w-4 h-4" />, desc: 'Baja exposición a automatización por Inteligencia Artificial.' },
  { id: 'balance', label: 'Estabilidad y arraigo', corto: 'Estabilidad', icon: <Anchor className="w-4 h-4" />, desc: 'Ejercer en tu estado sin migrar y vivir de un solo empleo estable.' },
  { id: 'publico', label: 'Sector público y gremial', corto: 'Sector público', icon: <Landmark className="w-4 h-4" />, desc: 'Plazas en gobierno, educación/salud pública y respaldo sindical.' }
];

const PILARES_CALIFICACION_UNIVERSAL = [
  { id: 'pilar_retorno', label: 'Retorno salarial (25%)', corto: 'Retorno salarial' },
  { id: 'pilar_empleo', label: 'Empleabilidad (20%)', corto: 'Empleabilidad' },
  { id: 'pilar_calidad', label: 'Empleo estable (20%)', corto: 'Empleo estable' },
  { id: 'pilar_merito', label: 'Meritocracia (15%)', corto: 'Meritocracia' },
  { id: 'pilar_futuro', label: 'Protección IA (10%)', corto: 'Protección IA' },
  { id: 'pilar_estabilidad', label: 'Estabilidad (10%)', corto: 'Estabilidad' }
] as const;

const STORAGE_KEY_WIZARD_VISTO_DESC = 'dataroi_wizard_visto_v1';

interface BootstrapSnapshotDesc {
  ready: boolean;
  sessionRaw: string;
  wizardVisto: string;
}

const SERVER_BOOTSTRAP_DESC: BootstrapSnapshotDesc = {
  ready: false,
  sessionRaw: '',
  wizardVisto: ''
};

let cacheBootKey = '';
let cacheBootObj: BootstrapSnapshotDesc | null = null;

function subscribeBootstrapNoop() {
  return () => {};
}

function getSnapshotBootstrapDesc(): BootstrapSnapshotDesc {
  if (typeof window === 'undefined') return SERVER_BOOTSTRAP_DESC;
  let sessionRaw = '';
  let wizardVisto = '';
  try {
    sessionRaw = window.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '';
  } catch {
    sessionRaw = '';
  }
  try {
    wizardVisto = window.localStorage.getItem(STORAGE_KEY_WIZARD_VISTO_DESC) || '';
  } catch {
    wizardVisto = '';
  }
  const key = `${sessionRaw}||${wizardVisto}`;
  if (cacheBootKey === key && cacheBootObj) {
    return cacheBootObj;
  }
  cacheBootKey = key;
  cacheBootObj = { ready: true, sessionRaw, wizardVisto };
  return cacheBootObj;
}

function getServerSnapshotBootstrapDesc(): BootstrapSnapshotDesc {
  return SERVER_BOOTSTRAP_DESC;
}

const VACIO_VERSUS_DESC: string[] = [];
let cacheVersusDescKey = '';
let cacheVersusDescArr: string[] = VACIO_VERSUS_DESC;

function subscribeVersusDesc(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === STORAGE_KEY_DESCUBRIDOR) onStoreChange();
  };
  window.addEventListener(EVENTO_VERSUS_SYNC, onStoreChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENTO_VERSUS_SYNC, onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshotVersusDesc(): string[] {
  if (typeof window === 'undefined') return VACIO_VERSUS_DESC;
  const lista = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
  const key = lista.join(',');
  if (key !== cacheVersusDescKey) {
    cacheVersusDescKey = key;
    cacheVersusDescArr = lista;
  }
  return cacheVersusDescArr;
}

function getServerSnapshotVersusDesc(): string[] {
  return VACIO_VERSUS_DESC;
}

function canonicalizarQueryStr(raw: string): string {
  const params = new URLSearchParams(raw);
  const pares = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
  return new URLSearchParams(pares).toString();
}

function DescubridorQuerySync({
  ultimaQueryInternaRef,
  onExternalQuery
}: {
  ultimaQueryInternaRef: React.RefObject<string | null>;
  onExternalQuery: (queryStr: string) => void;
}) {
  const searchParams = useSearchParams();
  const ultimaProcesadaRef = useRef<string | null>(null);

  useEffect(() => {
    const qs = searchParams.toString();
    const canon = canonicalizarQueryStr(qs);
    if (ultimaProcesadaRef.current === canon) return;
    ultimaProcesadaRef.current = canon;

    if (ultimaQueryInternaRef.current !== null && canon === ultimaQueryInternaRef.current) {
      return;
    }
    if (qs.length > 0) {
      onExternalQuery(qs);
    }
  }, [searchParams, ultimaQueryInternaRef, onExternalQuery]);

  return null;
}

interface DescubridorUiOverrides {
  regionActiva?: RegionClave;
  generoActivo?: CodigoGenero;
  modoEvaluacion?: ModoEvaluacionRanking;
  activos?: string[];
  sueldoMinimo?: number;
  modoVistaFiltros?: ModoVistaFiltros;
}

const IDS_PREFERENCIAS_VALIDAS = new Set(PREFERENCIAS.map(p => p.id));

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

function AnilloScoreDataROIGrande({
  score,
  rank
}: {
  score: number;
  rank?: number;
}) {
  const sem = obtenerSemaforoScoreDataROI(score);
  const scoreEntero = Math.round(score);
  const r = 25;
  const strokeW = 5.2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, scoreEntero));
  const offset = circ - (pct / 100) * circ;

  return (
    <div
      role="img"
      aria-label={`Calificación integral DataROI: ${scoreEntero} de 100 puntos, Grado ${sem.grado}, ${sem.etiqueta}`}
      className="flex items-center gap-3"
    >
      <div className="text-left lg:text-right">
        <span className="block text-[11px] font-bold text-slate-600 leading-tight">
          {rank ? `Calificación (0–100) · #${rank}` : 'Calificación (0–100)'}
        </span>
        <span className={`block text-xs font-black ${sem.textClass} mt-0.5`}>
          Grado {sem.grado} · {sem.etiqueta}
        </span>
      </div>
      <div className="relative w-16 h-16 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-300">
        <svg className="w-16 h-16 -rotate-90 drop-shadow-2xs" viewBox="0 0 62 62" aria-hidden="true">
          <circle cx="31" cy="31" r={r} fill={sem.fillTintHex} stroke={sem.trackHex} strokeWidth={strokeW} />
          <circle
            cx="31"
            cy="31"
            r={r}
            fill="none"
            stroke={sem.colorHex}
            strokeWidth={strokeW}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center leading-none">
          <span className="text-2xl font-black text-slate-900 tracking-tight tabular-nums">{scoreEntero}</span>
        </div>
      </div>
    </div>
  );
}

function BadgeTendencia({ codigo, etiqueta }: { codigo?: string; etiqueta?: string }) {
  if (codigo === 'crecimiento') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" /> {etiqueta || 'En crecimiento'}
      </span>
    );
  }
  if (codigo === 'ajuste') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
        <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" /> {etiqueta || 'En ajuste'}
      </span>
    );
  }
  if (codigo === 'volatil') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
        <Activity className="w-3.5 h-3.5" aria-hidden="true" /> {etiqueta || 'Volátil'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
      <Minus className="w-3.5 h-3.5" aria-hidden="true" /> {etiqueta || 'Estable'}
    </span>
  );
}

const ESCALONES_AZUL_MAPA = ['#DBEAFE', '#B6D5FE', '#84B7FC', '#4E92F7', '#1E40AF'] as const;

function obtenerColorCoropleticoAzul(
  idReg: Exclude<RegionClave, 'nacional'>,
  sueldosMediosRegion?: Record<string, number>
): string {
  const macroIds: Exclude<RegionClave, 'nacional'>[] = ['norte', 'noroeste', 'bajio', 'centro', 'sur'];
  const entradasValidas = macroIds
    .map(r => ({ id: r, val: Number(sueldosMediosRegion?.[r] || 0) }))
    .filter(e => e.val > 0);
  const valActual = Number(sueldosMediosRegion?.[idReg] || 0);

  if (entradasValidas.length === 0 || valActual <= 0) {
    return ESCALONES_AZUL_MAPA[2];
  }

  const ordenadas = [...entradasValidas].sort((a, b) => a.val - b.val);
  const minSal = ordenadas[0].val;
  const maxSal = ordenadas[ordenadas.length - 1].val;
  if (maxSal <= minSal) {
    return ESCALONES_AZUL_MAPA[2];
  }

  const indicesEmpate = ordenadas
    .map((e, i) => (Math.abs(e.val - valActual) < 1 ? i : -1))
    .filter(i => i >= 0);
  const rankMedio =
    indicesEmpate.length > 0
      ? indicesEmpate.reduce((a, b) => a + b, 0) / indicesEmpate.length
      : ordenadas.findIndex(e => e.id === idReg);
  const normRank = ordenadas.length > 1 ? Math.max(0, rankMedio) / (ordenadas.length - 1) : 0.5;
  const idx = Math.min(
    ESCALONES_AZUL_MAPA.length - 1,
    Math.round(normRank * (ESCALONES_AZUL_MAPA.length - 1))
  );
  return ESCALONES_AZUL_MAPA[idx];
}

function calcularQuintilRubro(rankRubro: number, totalViables: number) {
  const total = Math.max(1, totalViables);
  const ratio = rankRubro / total;
  if (rankRubro === 1 || ratio <= 0.2) {
    return { nivel: 5, fillClass: 'bg-emerald-600' };
  }
  if (ratio <= 0.4) {
    return { nivel: 4, fillClass: 'bg-teal-600' };
  }
  if (ratio <= 0.6) {
    return { nivel: 3, fillClass: 'bg-slate-500' };
  }
  if (ratio <= 0.8) {
    return { nivel: 2, fillClass: 'bg-amber-500' };
  }
  return { nivel: 1, fillClass: 'bg-rose-500' };
}

function MapaMexicoMacroRegiones({
  regionActiva,
  regionHover,
  sueldosMediosRegion,
  onSelectRegion,
  onHoverRegion
}: {
  regionActiva: RegionClave;
  regionHover: RegionClave | null;
  sueldosMediosRegion?: Record<string, number>;
  onSelectRegion: (r: RegionClave) => void;
  onHoverRegion: (r: RegionClave | null) => void;
}) {
  const obtenerEstiloPoligono = (idReg: Exclude<RegionClave, 'nacional'>) => {
    const info = REGIONES_META[idReg];
    const esNacional = regionActiva === 'nacional';
    const esActiva = regionActiva === idReg;
    const esHover = regionHover === idReg;

    if (esActiva) {
      return { fill: info.colorHex, stroke: '#FFFFFF', strokeWidth: 2.3, opacity: 1 };
    }
    if (esHover) {
      return {
        fill: esNacional ? '#2563EB' : info.colorHex,
        stroke: '#FFFFFF',
        strokeWidth: 2.3,
        opacity: esNacional ? 1 : 0.9
      };
    }
    if (esNacional) {
      return {
        fill: obtenerColorCoropleticoAzul(idReg, sueldosMediosRegion),
        stroke: '#FFFFFF',
        strokeWidth: 1.9,
        opacity: 1
      };
    }
    return { fill: '#E2E8F0', stroke: '#FFFFFF', strokeWidth: 1.6, opacity: 0.85 };
  };

  return (
    <div className="relative w-full max-w-full overflow-hidden select-none space-y-1.5">
      <svg
        viewBox="15 10 560 368"
        role="group"
        aria-label="Mapa interactivo de las 5 macro-regiones económicas de México"
        className="w-full h-auto drop-shadow-xs"
        onMouseLeave={() => onHoverRegion(null)}
      >
        {(['norte', 'noroeste', 'bajio', 'centro', 'sur'] as const).map((idReg) => {
          const info = REGIONES_META[idReg];
          const estilo = obtenerEstiloPoligono(idReg);
          return (
            <path
              key={idReg}
              d={PATHS_CARTOGRAFICOS_MEXICO[idReg]}
              fill={estilo.fill}
              fillOpacity={estilo.opacity}
              stroke={estilo.stroke}
              strokeWidth={estilo.strokeWidth}
              strokeLinejoin="round"
              tabIndex={0}
              role="button"
              aria-label={`Seleccionar región ${info.nombre} (${info.estados})`}
              aria-pressed={regionActiva === idReg}
              className="cursor-pointer transition-[fill,fill-opacity,stroke] duration-200 outline-none focus:outline-none focus-visible:outline-none focus-visible:stroke-[#0F172A] focus-visible:stroke-[3.2]"
              onClick={() => onSelectRegion(idReg)}
              onMouseEnter={() => onHoverRegion(idReg)}
              onFocus={() => onHoverRegion(idReg)}
              onBlur={() => onHoverRegion(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectRegion(idReg);
                }
              }}
            />
          );
        })}

        {ETIQUETAS_MAPA.map((et) => {
          const activa = regionActiva === et.id || regionHover === et.id;
          return (
            <g
              key={et.id}
              className="pointer-events-none"
              transform={`translate(${et.x}, ${et.y})`}
            >
              <rect
                x={-et.w / 2}
                y={-10}
                width={et.w}
                height={20}
                rx={6}
                fill={activa ? '#0F172A' : '#FFFFFF'}
                fillOpacity={activa ? 0.96 : 0.94}
                stroke={activa ? '#FFFFFF' : '#64748B'}
                strokeWidth={1}
              />
              <text
                x={0}
                y={3.5}
                textAnchor="middle"
                className={`font-black text-[11px] tracking-wider ${
                  activa ? 'fill-white' : 'fill-slate-800'
                }`}
              >
                {et.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="min-h-[20px] flex items-center justify-center gap-2 px-1 text-[10.5px] font-semibold text-slate-600">
        {regionActiva === 'nacional' ? (
          <div className="inline-flex items-center gap-1.5">
            <span>Menor salario</span>
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              {ESCALONES_AZUL_MAPA.map((hex) => (
                <span
                  key={hex}
                  className="w-4 h-2 rounded-[2px] border border-slate-300/70"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
            <span>Mayor salario</span>
          </div>
        ) : (
          <span>
            Región seleccionada: <strong className="text-slate-900">{REGIONES_META[regionActiva].corto}</strong> · clic en otra zona para cambiar
          </span>
        )}
      </div>
    </div>
  );
}

interface BenchmarkRegionDinamicoUI {
  nombre: string;
  corto: string;
  estados: string;
  colorHex: string;
  badgeActivo: string;
  sueldo_prepa: Record<CodigoGenero, number>;
  sueldo_lic: number;
  formalidad_prepa: number;
  formalidad_lic: number;
  estrato_medio: number;
  nepotismo_medio: number;
}

export default function DescubridorClient({
  datos,
  benchmarksPrepa,
  mediasRegionales,
  metaPipeline = META_PIPELINE_FALLBACK,
  ventanas
}: {
  datos: DescubridorCarreraItem[];
  benchmarksPrepa?: BenchmarksPrepaMap;
  mediasRegionales?: DescubridorMediasRegionales;
  metaPipeline?: MetaPipelineInfo;
  ventanas?: VentanasTemporales;
}) {
  const router = useRouter();
  const bootstrapSnap = useSyncExternalStore(
    subscribeBootstrapNoop,
    getSnapshotBootstrapDesc,
    getServerSnapshotBootstrapDesc
  );

  const carrerasCompararCves = useSyncExternalStore(
    subscribeVersusDesc,
    getSnapshotVersusDesc,
    getServerSnapshotVersusDesc
  );

  const [uiOverrides, setUiOverrides] = useState<DescubridorUiOverrides>({});
  const [regionHover, setRegionHover] = useState<RegionClave | null>(null);
  const [orden, setOrden] = useState<CriterioOrden>('principal_desc');
  const [expandedFilterKey, setExpandedFilterKey] = useState<string | null>(null);
  const [pasoWizard, setPasoWizard] = useState<number>(1);
  const [copiadoRanking, setCopiadoRanking] = useState<boolean>(false);
  const [busquedaEstado, setBusquedaEstado] = useState<string>('');

  const ultimaQueryInternaRef = useRef<string | null>(null);
  const legacyCompararRedirigidoRef = useRef<boolean>(false);

  // Recarga automática si entra una nueva ingesta
  useEffect(() => {
    const onDataUpdated = () => router.refresh();
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    return () => {
      window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    };
  }, [router]);

  // Sincronización de parámetros entrantes por URL (desacoplada de nuestro replaceState)
  const handleExternalQuery = useCallback(
    (queryStr: string) => {
      const params = new URLSearchParams(queryStr);
      const regUrl = params.get('region') as RegionClave | null;
      const genUrl = params.get('genero');
      const modoUrl = params.get('modo');
      const sueldoUrl = params.get('sueldo');
      const prioUrl = params.get('prio');
      const compUrl = params.get('comparar');

      const esRegValida = (r: unknown): r is RegionClave =>
        (REGIONES_ORDEN as readonly string[]).includes(String(r));
      const regInicial: RegionClave | undefined = regUrl && esRegValida(regUrl) ? regUrl : undefined;
      const genInicial: CodigoGenero | undefined =
        genUrl === 'mujeres' || genUrl === '2'
          ? 2
          : genUrl === 'hombres' || genUrl === '1'
            ? 1
            : genUrl === 'total' || genUrl === '0'
              ? 0
              : undefined;

      // Enlace heredado /descubrir?comparar=c1,c2 -> redirección one-shot a /comparar sin bucle
      if (compUrl && !legacyCompararRedirigidoRef.current) {
        const cvesDisponibles = new Set(datos.map(d => String(d.cve_carrera).padStart(6, '0')));
        const listaComp = compUrl
          .split(',')
          .map(s => s.trim().padStart(6, '0'))
          .filter(cve => cvesDisponibles.has(cve))
          .slice(0, MAX_COMPARAR);

        if (listaComp.length > 0) {
          guardarCarrerasCompararGlobal(listaComp);
        }

        if (listaComp.length >= 2) {
          legacyCompararRedirigidoRef.current = true;
          try {
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('comparar');
            ultimaQueryInternaRef.current = canonicalizarQueryStr(cleanUrl.searchParams.toString());
            window.history.replaceState(
              window.history.state,
              '',
              cleanUrl.toString().replace(/%2C/gi, ',')
            );
          } catch {
            // ignorar
          }
          const qsDest = new URLSearchParams();
          qsDest.set('cves', listaComp.join(','));
          if (regInicial && regInicial !== 'nacional') qsDest.set('region', regInicial);
          if (genInicial === 1 || genInicial === 2) qsDest.set('genero', String(genInicial));
          router.replace(`/comparar?${qsDest.toString().replace(/%2C/gi, ',')}`);
          return;
        }
      }

      const tieneFiltrosUrl = Boolean(regUrl || genUrl || modoUrl || sueldoUrl || prioUrl);
      if (!tieneFiltrosUrl) return;

      const overrides: DescubridorUiOverrides = {
        modoVistaFiltros: 'colapsado'
      };
      if (regInicial) overrides.regionActiva = regInicial;
      if (genInicial !== undefined) overrides.generoActivo = genInicial;
      if (sueldoUrl && Number(sueldoUrl) >= 4000) {
        overrides.sueldoMinimo = Number(sueldoUrl);
      }
      if (prioUrl && prioUrl !== 'calificacion') {
        const listaPrio = prioUrl
          .split(',')
          .map(s => s.trim())
          .filter(id => IDS_PREFERENCIAS_VALIDAS.has(id))
          .slice(0, MAX_PRIORIDADES);
        if (listaPrio.length > 0) {
          overrides.activos = listaPrio;
          overrides.modoEvaluacion = 'afinidad';
        }
      } else if (modoUrl === 'calificacion' || prioUrl === 'calificacion') {
        overrides.modoEvaluacion = 'calificacion';
      } else if (modoUrl === 'afinidad') {
        overrides.modoEvaluacion = 'afinidad';
      }

      setUiOverrides(prev => ({ ...prev, ...overrides }));
    },
    [datos, router]
  );

  // Estado inicial derivado de sessionStorage + wizardVisto (nunca lee window.location.search en vivo)
  const bootstrapParsed = useMemo(() => {
    const defaults = {
      regionActiva: 'nacional' as RegionClave,
      generoActivo: 0 as CodigoGenero,
      modoEvaluacion: 'calificacion' as ModoEvaluacionRanking,
      activos: [] as string[],
      sueldoMinimo: null as number | null,
      modoVistaFiltros: 'wizard' as ModoVistaFiltros
    };

    if (!bootstrapSnap.ready) return defaults;

    try {
      const parsedSession = bootstrapSnap.sessionRaw ? JSON.parse(bootstrapSnap.sessionRaw) : null;
      const esRegValida = (r: unknown): r is RegionClave => (REGIONES_ORDEN as readonly string[]).includes(String(r));

      if (parsedSession) {
        const regSes: RegionClave = esRegValida(parsedSession.regionActiva) ? parsedSession.regionActiva : 'nacional';
        const genSes: CodigoGenero = parsedSession.generoActivo === 1 || parsedSession.generoActivo === 2 ? parsedSession.generoActivo : 0;
        const activosSes: string[] = Array.isArray(parsedSession.activos) ? parsedSession.activos.slice(0, MAX_PRIORIDADES) : [];
        const modoSes: ModoEvaluacionRanking =
          parsedSession.modoEvaluacion === 'afinidad' && activosSes.length > 0 ? 'afinidad' : 'calificacion';
        const vistaSes: ModoVistaFiltros =
          parsedSession.modoVistaFiltros === 'expandido'
            ? 'expandido'
            : parsedSession.modoVistaFiltros === 'colapsado'
              ? 'colapsado'
              : parsedSession.modoVistaFiltros === 'wizard'
                ? 'wizard'
                : modoSes === 'afinidad' || bootstrapSnap.wizardVisto === '1'
                  ? 'colapsado'
                  : 'wizard';
        return {
          regionActiva: regSes,
          generoActivo: genSes,
          modoEvaluacion: modoSes,
          activos: activosSes,
          sueldoMinimo: typeof parsedSession.sueldoMinimo === 'number' && parsedSession.sueldoMinimo >= 4000
            ? parsedSession.sueldoMinimo
            : null,
          modoVistaFiltros: vistaSes
        };
      }

      return {
        ...defaults,
        modoVistaFiltros: bootstrapSnap.wizardVisto === '1' ? ('colapsado' as ModoVistaFiltros) : ('wizard' as ModoVistaFiltros)
      };
    } catch {
      return defaults;
    }
  }, [bootstrapSnap]);

  const regionActiva: RegionClave = uiOverrides.regionActiva ?? bootstrapParsed.regionActiva;
  const generoActivo: CodigoGenero = uiOverrides.generoActivo ?? bootstrapParsed.generoActivo;
  const modoEvaluacion: ModoEvaluacionRanking = uiOverrides.modoEvaluacion ?? bootstrapParsed.modoEvaluacion;
  const activos: string[] = uiOverrides.activos ?? bootstrapParsed.activos;
  const modoVistaFiltros: ModoVistaFiltros = uiOverrides.modoVistaFiltros ?? bootstrapParsed.modoVistaFiltros;

  // Benchmarks 100% dinámicos: Preparatoria desde Supabase + medias regionales precalculadas en servidor (con fallback equivalente)
  const benchmarksDinamicosPorRegion = useMemo(() => {
    const mapa = {} as Record<RegionClave, BenchmarkRegionDinamicoUI>;

    const calcularParaRegSexo = (regKey: RegionClave, gx: CodigoGenero) => {
      const metaGeo = REGIONES_META[regKey];
      const prepaReg = benchmarksPrepa?.[regKey];
      const sueldoPrepaMap: Record<CodigoGenero, number> = prepaReg?.sueldo_prepa || PREPA_FALLBACK_EMERGENCIA.sueldo_prepa;
      const formPrepa = prepaReg?.formalidad_prepa_pct?.[gx] ?? prepaReg?.formalidad_prepa_pct?.[0] ?? PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct;
      const srvMedias = mediasRegionales?.[regKey]?.[gx];

      if (srvMedias) {
        return {
          nombre: metaGeo.nombre,
          corto: metaGeo.corto,
          estados: metaGeo.estados,
          colorHex: metaGeo.colorHex,
          badgeActivo: metaGeo.badgeActivo,
          sueldo_prepa: sueldoPrepaMap,
          sueldo_lic: srvMedias.sueldo_lic,
          formalidad_prepa: formPrepa,
          formalidad_lic: srvMedias.formalidad_lic,
          estrato_medio: srvMedias.estrato_medio,
          nepotismo_medio: srvMedias.nepotismo_medio
        };
      }

      const celdasValidas = datos
        .map(d => d.perfiles?.[regKey]?.[gx])
        .filter((p): p is NonNullable<typeof p> => Boolean(p && Number(p.sueldo) > 0));

      let sueldoLicDin = 15500;
      let formLicDin = 62.0;
      let estratoDin = 2.80;
      let nepotismoDin = 37.2;

      if (celdasValidas.length > 0) {
        const sumaPesoSueldo = celdasValidas.reduce((acc, p) => acc + Math.max(1, Number(p.vol || 1)), 0);
        sueldoLicDin = Math.round(
          celdasValidas.reduce((acc, p) => acc + Number(p.sueldo) * Math.max(1, Number(p.vol || 1)), 0) / sumaPesoSueldo
        );
        formLicDin = Number(
          (celdasValidas.reduce((acc, p) => acc + Number(p.form || 62) * Math.max(1, Number(p.vol || 1)), 0) / sumaPesoSueldo).toFixed(1)
        );
        estratoDin = Number(
          (celdasValidas.reduce((acc, p) => acc + Number(p.priv || 2.8) * Math.max(1, Number(p.vol || 1)), 0) / sumaPesoSueldo).toFixed(2)
        );
        nepotismoDin = Number(
          (celdasValidas.reduce((acc, p) => acc + Number(p.nep || 37) * Math.max(1, Number(p.vol || 1)), 0) / sumaPesoSueldo).toFixed(1)
        );
      }

      return {
        nombre: metaGeo.nombre,
        corto: metaGeo.corto,
        estados: metaGeo.estados,
        colorHex: metaGeo.colorHex,
        badgeActivo: metaGeo.badgeActivo,
        sueldo_prepa: sueldoPrepaMap,
        sueldo_lic: sueldoLicDin,
        formalidad_prepa: formPrepa,
        formalidad_lic: formLicDin,
        estrato_medio: estratoDin,
        nepotismo_medio: nepotismoDin
      };
    };

    REGIONES_ORDEN.forEach(regKey => {
      mapa[regKey] = calcularParaRegSexo(regKey, generoActivo);
    });

    return mapa;
  }, [datos, generoActivo, benchmarksPrepa, mediasRegionales]);

  const { minSueldoCatalogo, maxSueldoCatalogo, sueldoSugerido, metaAltaDinamica } = useMemo(() => {
    const prepaRef = benchmarksPrepa?.[regionActiva]?.sueldo_prepa?.[generoActivo] ?? benchmarksPrepa?.[regionActiva]?.sueldo_prepa?.[0] ?? 10500;
    const pisoPrepaFloor = Math.floor(prepaRef / 500) * 500;

    const sueldos = datos
      .map(d => Number(d.perfiles?.[regionActiva]?.[generoActivo]?.sueldo || 0))
      .filter(s => s > 0);

    if (sueldos.length === 0) {
      return {
        minSueldoCatalogo: pisoPrepaFloor,
        maxSueldoCatalogo: pisoPrepaFloor + 10000,
        sueldoSugerido: pisoPrepaFloor,
        metaAltaDinamica: pisoPrepaFloor + 6000
      };
    }

    const minReal = Math.min(...sueldos);
    const maxReal = Math.max(...sueldos);
    const minFloor = Math.min(pisoPrepaFloor, Math.floor(minReal / 500) * 500);
    const maxRealFloor = Math.floor(maxReal / 500) * 500;
    const maxSliderTop = Math.ceil(maxReal / 500) * 500 + 500;
    const sugerido = Math.max(minFloor, Math.min(maxRealFloor - 1500, Math.ceil(prepaRef / 500) * 500));

    const p75 = Math.round(calcularPercentil(sueldos, 0.75) / 500) * 500;
    const metaAlta = Math.max(sugerido + 500, Math.min(maxRealFloor, p75));

    return {
      minSueldoCatalogo: minFloor,
      maxSueldoCatalogo: maxSliderTop > minFloor ? maxSliderTop : minFloor + 1000,
      sueldoSugerido: sugerido,
      metaAltaDinamica: metaAlta
    };
  }, [datos, regionActiva, generoActivo, benchmarksPrepa]);

  const sueldoMinimo: number = uiOverrides.sueldoMinimo ?? bootstrapParsed.sueldoMinimo ?? sueldoSugerido;

  const setModoEvaluacion = (next: ModoEvaluacionRanking) => setUiOverrides(prev => ({ ...prev, modoEvaluacion: next }));
  const setActivos = (updater: string[] | ((prev: string[]) => string[])) =>
    setUiOverrides(prev => {
      const base = prev.activos ?? activos;
      const next = typeof updater === 'function' ? updater(base) : updater;
      return { ...prev, activos: next };
    });
  const setSueldoMinimo = (next: number) => setUiOverrides(prev => ({ ...prev, sueldoMinimo: next }));
  const setModoVistaFiltros = (updater: ModoVistaFiltros | ((prev: ModoVistaFiltros) => ModoVistaFiltros)) =>
    setUiOverrides(prev => {
      const base = prev.modoVistaFiltros ?? modoVistaFiltros;
      const next = typeof updater === 'function' ? updater(base) : updater;
      return { ...prev, modoVistaFiltros: next };
    });

  const filterKey = `${regionActiva}|${generoActivo}|${modoEvaluacion}|${sueldoMinimo}|${orden}|${activos.join(',')}`;
  const mostrarTodas = expandedFilterKey === filterKey;

  const irARankingDesdeWizard = () => {
    try {
      localStorage.setItem(STORAGE_KEY_WIZARD_VISTO_DESC, '1');
    } catch {
      // ignore
    }
    setModoVistaFiltros('colapsado');
  };

  const restablecerFiltros = () => {
    const prepaNacionalDefault = benchmarksPrepa?.nacional?.sueldo_prepa?.[0] ?? 10500;
    const sueldoDefaultNacional = Math.ceil(prepaNacionalDefault / 500) * 500;
    setUiOverrides({
      regionActiva: 'nacional',
      generoActivo: 0,
      modoEvaluacion: 'calificacion',
      activos: [],
      sueldoMinimo: sueldoDefaultNacional,
      modoVistaFiltros: 'colapsado'
    });
    setOrden('principal_desc');
    setExpandedFilterKey(null);
    setBusquedaEstado('');
  };

  const tieneFiltrosPersonalizados =
    regionActiva !== 'nacional' ||
    generoActivo !== 0 ||
    modoEvaluacion === 'afinidad' ||
    activos.length > 0 ||
    orden !== 'principal_desc';

  useEffect(() => {
    if (!bootstrapSnap.ready) return;

    // Persistir preferencias sin sobreescribir carrerasCompararCves ni disparar EVENTO_VERSUS_SYNC
    guardarPreferenciasDescubridorGlobal({
      regionActiva,
      generoActivo,
      sueldoMinimo,
      modoEvaluacion,
      activos,
      modoVistaFiltros
    });

    // Mientras el asistente paso a paso está abierto, mantener la URL limpia /descubrir
    if (modoVistaFiltros === 'wizard') return;

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('region', regionActiva);
      url.searchParams.set('genero', generoActivo === 2 ? 'mujeres' : generoActivo === 1 ? 'hombres' : 'total');
      url.searchParams.set('modo', modoEvaluacion);
      if (modoEvaluacion === 'afinidad') {
        url.searchParams.set('sueldo', String(sueldoMinimo));
        if (activos.length > 0) {
          url.searchParams.set('prio', activos.join(','));
        } else {
          url.searchParams.delete('prio');
        }
      } else {
        url.searchParams.delete('prio');
        url.searchParams.delete('sueldo');
      }
      // Nunca escribir ?comparar= en la URL de /descubrir
      url.searchParams.delete('comparar');

      const nextCanon = canonicalizarQueryStr(url.searchParams.toString());
      const curCanon = canonicalizarQueryStr(window.location.search);
      if (nextCanon !== curCanon) {
        ultimaQueryInternaRef.current = nextCanon;
        window.history.replaceState(
          window.history.state,
          '',
          url.toString().replace(/%2C/gi, ',')
        );
      }
    } catch {
      // Ignorar errores en modo privado
    }
  }, [bootstrapSnap.ready, regionActiva, generoActivo, sueldoMinimo, modoEvaluacion, activos, modoVistaFiltros]);

  const cambiarRegionConCalibracion = (nuevaReg: RegionClave) => {
    const prepaRef = benchmarksPrepa?.[nuevaReg]?.sueldo_prepa?.[generoActivo] ?? benchmarksPrepa?.[nuevaReg]?.sueldo_prepa?.[0] ?? 10500;
    setUiOverrides(prev => ({
      ...prev,
      regionActiva: nuevaReg,
      sueldoMinimo: Math.ceil(prepaRef / 500) * 500
    }));
  };

  const cambiarGeneroConCalibracion = (nuevoGen: CodigoGenero) => {
    const prepaRef = benchmarksPrepa?.[regionActiva]?.sueldo_prepa?.[nuevoGen] ?? benchmarksPrepa?.[regionActiva]?.sueldo_prepa?.[0] ?? 10500;
    setUiOverrides(prev => ({
      ...prev,
      generoActivo: nuevoGen,
      sueldoMinimo: Math.ceil(prepaRef / 500) * 500
    }));
  };

  const togglePreferencia = (id: string) => {
    if (modoEvaluacion === 'calificacion') return;
    setActivos(prev => {
      if (prev.includes(id)) return prev.filter(p => p !== id);
      if (prev.length >= MAX_PRIORIDADES) return prev;
      return [...prev, id];
    });
  };

  const toggleCarreraComparar = (e: React.MouseEvent, cve: string) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCarreraComparadorGlobal(cve);
  };

  const pesosPrioridad = useMemo(() => {
    const k = activos.length;
    if (k === 0) return {};
    const listaPct = TABLA_PESOS_EXACTOS[k] || TABLA_PESOS_EXACTOS[5];
    const mapa: Record<string, { orden: number; pesoNorm: number; pesoPct: number }> = {};
    activos.forEach((id, idx) => {
      const pct = listaPct[idx] ?? Math.round(100 / k);
      mapa[id] = {
        orden: idx + 1,
        pesoNorm: pct / 100,
        pesoPct: pct
      };
    });
    return mapa;
  }, [activos]);

  const alertaConflictoEcosistema = useMemo(() => {
    if (modoEvaluacion !== 'afinidad') return false;
    const tieneCorp = activos.includes('corporativo');
    const tieneIndep = activos.includes('emprendimiento');
    const tienePub = activos.includes('publico');
    return (tieneCorp && tieneIndep) || (tieneCorp && tienePub) || (tieneIndep && tienePub);
  }, [modoEvaluacion, activos]);

  const tieneResultadosActivos = modoEvaluacion === 'calificacion' || activos.length > 0;

  const { rankingVisible, listaOrdenadaCompleta, totalFiltradas, totalEnRegion } = useMemo(() => {
    const infoReg = benchmarksDinamicosPorRegion[regionActiva] || benchmarksDinamicosPorRegion.nacional;
    const sueldoPrepaBase = infoReg.sueldo_prepa[generoActivo] || infoReg.sueldo_prepa[0];

    const carrerasValidasEnCelda = datos.filter(
      c => Number(c.perfiles?.[regionActiva]?.[generoActivo]?.sueldo || 0) > 0
    );

    const listaConPerfil = carrerasValidasEnCelda.map(carrera => {
      const p = carrera.perfiles[regionActiva][generoActivo];

      const desempleo = numSeguro(p.desemp, 3.8);
      const satRaw = numSeguro(p.sat, 100);
      const saturacion = satRaw > 5 ? satRaw : numSeguro(carrera.perfiles?.nacional?.[0]?.sat, 100);

      const pSgmm = numSeguro(p.sgmm, 7);
      const pMicro = numSeguro(p.micro, 0);
      const pPyme = numSeguro(p.pyme, 0);
      const pCorp = numSeguro(p.corp, 0);
      const pHomeOffice = numSeguro(p.ho, 0);
      const sueldoEsp = numSeguro(p.sueldo, 0);

      const tasaCalidadOIT = numSeguro(p.oit, 60);
      const rawFormalidad = tasaCalidadOIT + pSgmm * 0.001;
      const tasaFormalidadTotal = numSeguro(p.form, tasaCalidadOIT);

      const rawCorporativo = pCorp + pSgmm * 0.001;
      const sumaIndepPyme = Number((pMicro + pPyme).toFixed(1));
      const rawEmprendimiento = sumaIndepPyme + pMicro * 0.001;
      const rawRemoto = pHomeOffice;
      const rawMovilidad = numSeguro(p.merito, 50);

      const materno = numSeguro(p.mat, 23);
      const brechaSal = numSeguro(p.brecha, 12);
      const paridadSalarialPct = Math.max(60, Math.round(100 - brechaSal));
      const rawEquidad = materno * 0.50 + paridadSalarialPct * 0.50;

      const rawIA = Math.max(0, 100 - numSeguro(p.ia, 40));
      const pctEmpleoUnico = numSeguro(p.unico, 94);
      const pctArraigoLocal = numSeguro(p.arr, 85);
      const rawPublico = numSeguro(p.gob, 0) * 0.65 + numSeguro(p.sind, 0) * 0.35;

      const premioVsPrepaPct = sueldoPrepaBase > 0 && sueldoEsp > 0
        ? Number((((sueldoEsp - sueldoPrepaBase) / sueldoPrepaBase) * 100).toFixed(1))
        : 0;

      const evalUniversal = calcularScoreDataROIUniversal({
        Prima_vs_Prepa_Pct: premioVsPrepaPct,
        Desempleo_Abierto_Pct: Number(desempleo.toFixed(1)),
        Saturacion_ANUIES_Pct: Math.round(saturacion),
        Empleo_Calidad_OIT_Pct: tasaCalidadOIT,
        Formalidad_Total_Pct: tasaFormalidadTotal,
        Meritocracia_Pct: rawMovilidad,
        Blindaje_IA_Pct: rawIA,
        Cambio_Real_PostPandemia_Pct: numSeguro(p.cambio ?? carrera.cambio_real_pct, 0),
        Tendencia_Codigo: p.tend || carrera.tendencia_codigo || 'estable',
        Empleo_Unico_Pct: pctEmpleoUnico,
        Arraigo_Local_Pct: pctArraigoLocal
      });

      const rawEmpleabilidad = evalUniversal.pilares.empleabilidad + Math.max(0, 20 - desempleo) * 0.0001;
      const rawBalance = evalUniversal.pilares.estabilidadVida + pctEmpleoUnico * 0.0001;
      const tendEtiqueta = etiquetaTendenciaDesdeCodigo(p.tend || carrera.tendencia_codigo);

      return {
        ...carrera,
        perfilActivo: { ...p, sat: saturacion, tendEtiqueta },
        sueldo_esperado: sueldoEsp,
        premioVsPrepaPct,
        tasaCalidadOIT,
        tasaFormalidadTotal,
        paridadSalarialPct,
        pctEmpleoUnico,
        pctArraigoLocal,
        scoreDataROI: evalUniversal.score,
        pilaresScoreUniversal: evalUniversal.pilares,
        crudos: {
          empleabilidad: rawEmpleabilidad,
          formalidad: rawFormalidad,
          corporativo: rawCorporativo,
          emprendimiento: rawEmprendimiento,
          remoto: rawRemoto,
          movilidad: rawMovilidad,
          equidad: rawEquidad,
          ia: rawIA,
          balance: rawBalance,
          publico: rawPublico,
          pilar_retorno: evalUniversal.pilares.retornoSalarial + premioVsPrepaPct * 0.0001,
          pilar_empleo: rawEmpleabilidad,
          pilar_calidad: evalUniversal.pilares.calidadOIT + tasaCalidadOIT * 0.0001,
          pilar_merito: evalUniversal.pilares.meritocracia + rawMovilidad * 0.0001,
          pilar_futuro: evalUniversal.pilares.blindajeFuturo + rawIA * 0.0001,
          pilar_estabilidad: rawBalance
        } as Record<string, number>
      };
    });

    const totalUniversoReg = listaConPerfil.length;

    const todasDims = [
      'empleabilidad', 'formalidad', 'corporativo', 'emprendimiento', 'remoto',
      'movilidad', 'equidad', 'ia', 'balance', 'publico',
      'pilar_retorno', 'pilar_empleo', 'pilar_calidad', 'pilar_merito', 'pilar_futuro', 'pilar_estabilidad'
    ] as const;

    const scoresPorDim: Record<string, Record<string, number>> = {};
    const rankPorDim: Record<string, Record<string, number>> = {};

    if (totalUniversoReg > 0) {
      todasDims.forEach(dim => {
        scoresPorDim[dim] = {};
        rankPorDim[dim] = {};

        const ordenadosPorRubro = [...listaConPerfil].sort((a, b) => {
          const diff = b.crudos[dim] - a.crudos[dim];
          if (Math.abs(diff) > 0.0001) return diff;
          return b.sueldo_esperado - a.sueldo_esperado;
        });

        const valores = listaConPerfil.map(c => c.crudos[dim]);
        const minV = Math.min(...valores);
        const maxV = Math.max(...valores);
        const rango = maxV > minV ? maxV - minV : 1;

        ordenadosPorRubro.forEach((item, index) => {
          const posRank = index + 1;
          rankPorDim[dim][item.cve_carrera] = posRank;

          const val = item.crudos[dim];
          const minMaxScore = ((val - minV) / rango) * 100;
          const pctRankScore = totalUniversoReg > 1 ? ((totalUniversoReg - posRank) / (totalUniversoReg - 1)) * 100 : 80;
          const hibrido = (minMaxScore * 0.65 + pctRankScore * 0.35) * 0.996;
          scoresPorDim[dim][item.cve_carrera] = Math.max(10, hibrido);
        });
      });
    }

    const filtroSueldo = modoEvaluacion === 'calificacion'
      ? listaConPerfil
      : listaConPerfil.filter(c => c.sueldo_esperado >= sueldoMinimo);

    const totalViables = filtroSueldo.length;

    if (!tieneResultadosActivos || totalViables === 0) {
      return {
        rankingVisible: [],
        listaOrdenadaCompleta: [],
        totalFiltradas: totalViables,
        totalEnRegion: totalUniversoReg
      };
    }

    const calculados = filtroSueldo.map((carrera) => {
      const p = carrera.perfilActivo;
      let matchScoreExacto = 0;
      const desglosePrioridades: {
        idPref: string;
        orden: number;
        label: string;
        datoReal: string;
        datoCorto: string;
        score: number;
        rankRubro: number;
        totalViables: number;
      }[] = [];

      const sinContactosPct = Math.max(10, Math.round(100 - numSeguro(p.nep, 37)));
      const tendTexto = p.tendEtiqueta || 'Estable';

      const datoRealPorDim: Record<string, string> = {
        empleabilidad: `Desempleo ${numSeguro(p.desemp, 0).toFixed(1)}% · Saturación ${numSeguro(p.sat, 100)}%`,
        formalidad: `${Math.round(carrera.tasaCalidadOIT)}% en empleo estable y prestaciones`,
        corporativo: `${numSeguro(p.corp, 0).toFixed(1)}% en grandes corporativos`,
        emprendimiento: `${(numSeguro(p.micro, 0) + numSeguro(p.pyme, 0)).toFixed(1)}% en independiente y PYME`,
        remoto: `${numSeguro(p.ho, 0).toFixed(1)}% en domicilio (ENOE)`,
        movilidad: `${Math.round(carrera.crudos.movilidad)}% mérito (${sinContactosPct}% sin contactos · estrato ${numSeguro(p.priv, 2.80).toFixed(2)})`,
        equidad: `${carrera.paridadSalarialPct}% paridad salarial · ${numSeguro(p.mat, 23).toFixed(0)}% lic. parental`,
        ia: `${(100 - numSeguro(p.ia, 40)).toFixed(0)}% protección ante IA`,
        balance: `${Math.round(carrera.pctEmpleoUnico)}% empleo único · ${Math.round(carrera.pctArraigoLocal)}% arraigo local`,
        publico: `${numSeguro(p.gob, 0).toFixed(1)}% gobierno · ${numSeguro(p.sind, 0).toFixed(1)}% sindicato`,
        pilar_retorno: `${formatoMoneda(carrera.sueldo_esperado)}/mes (${Math.round(carrera.premioVsPrepaPct) >= 0 ? `+${Math.round(carrera.premioVsPrepaPct)}%` : `${Math.round(carrera.premioVsPrepaPct)}%`} vs. Prepa)`,
        pilar_empleo: `Desempleo ${numSeguro(p.desemp, 0).toFixed(1)}% · Sat. ${Math.round(numSeguro(p.sat, 100))}%`,
        pilar_calidad: `${Math.round(carrera.tasaCalidadOIT)}% estable · ${Math.round(carrera.tasaFormalidadTotal)}% formal INEGI`,
        pilar_merito: `${Math.round(carrera.crudos.movilidad)}% mérito · ${sinContactosPct}% sin contactos`,
        pilar_futuro: `${(100 - numSeguro(p.ia, 40)).toFixed(0)}% protección IA · ${tendTexto}`,
        pilar_estabilidad: `${Math.round(carrera.pctEmpleoUnico)}% empleo único · ${Math.round(carrera.pctArraigoLocal)}% arraigo`
      };

      const datoCortoPorDim: Record<string, string> = {
        empleabilidad: `Desemp ${numSeguro(p.desemp, 0).toFixed(1)}% / Sat ${numSeguro(p.sat, 100)}%`,
        formalidad: `${carrera.tasaCalidadOIT}% Empleo estable`,
        corporativo: `${numSeguro(p.corp, 0).toFixed(1)}% Corp`,
        emprendimiento: `${(numSeguro(p.micro, 0) + numSeguro(p.pyme, 0)).toFixed(1)}% Indep+PYME`,
        remoto: `${numSeguro(p.ho, 0).toFixed(1)}% Desde casa (ENOE)`,
        movilidad: `${carrera.crudos.movilidad.toFixed(1)}% Mérito`,
        equidad: `${carrera.paridadSalarialPct}% Paridad / ${numSeguro(p.mat, 23).toFixed(0)}% Parental`,
        ia: `${(100 - numSeguro(p.ia, 40)).toFixed(0)}% Protección IA`,
        balance: `${carrera.pctEmpleoUnico}% Único / ${carrera.pctArraigoLocal}% Arraigo`,
        publico: `${numSeguro(p.gob, 0).toFixed(1)}% Gob / ${numSeguro(p.sind, 0).toFixed(1)}% Sind`,
        pilar_retorno: `${formatoMoneda(carrera.sueldo_esperado)} (${carrera.premioVsPrepaPct >= 0 ? `+${carrera.premioVsPrepaPct}%` : `${carrera.premioVsPrepaPct}%`})`,
        pilar_empleo: `Desemp ${numSeguro(p.desemp, 0).toFixed(1)}% / Sat ${numSeguro(p.sat, 100)}%`,
        pilar_calidad: `${carrera.tasaCalidadOIT}% Empleo estable`,
        pilar_merito: `${carrera.crudos.movilidad.toFixed(1)}% Mérito`,
        pilar_futuro: `${(100 - numSeguro(p.ia, 40)).toFixed(0)}% IA · ${tendTexto}`,
        pilar_estabilidad: `${carrera.pctEmpleoUnico}% Único / ${carrera.pctArraigoLocal}% Arraigo`
      };

      if (modoEvaluacion === 'calificacion') {
        matchScoreExacto = carrera.scoreDataROI;

        PILARES_CALIFICACION_UNIVERSAL.forEach((pilarMeta, idx) => {
          const scorePilar =
            pilarMeta.id === 'pilar_retorno' ? carrera.pilaresScoreUniversal.retornoSalarial :
            pilarMeta.id === 'pilar_empleo' ? carrera.pilaresScoreUniversal.empleabilidad :
            pilarMeta.id === 'pilar_calidad' ? carrera.pilaresScoreUniversal.calidadOIT :
            pilarMeta.id === 'pilar_merito' ? carrera.pilaresScoreUniversal.meritocracia :
            pilarMeta.id === 'pilar_futuro' ? carrera.pilaresScoreUniversal.blindajeFuturo :
            carrera.pilaresScoreUniversal.estabilidadVida;

          const posRubro = rankPorDim[pilarMeta.id]?.[carrera.cve_carrera] ?? totalUniversoReg;
          desglosePrioridades.push({
            idPref: pilarMeta.id,
            orden: idx + 1,
            label: pilarMeta.label,
            datoReal: datoRealPorDim[pilarMeta.id] || '',
            datoCorto: datoCortoPorDim[pilarMeta.id] || '',
            score: Math.round(scorePilar),
            rankRubro: posRubro,
            totalViables: totalUniversoReg
          });
        });
      } else {
        activos.forEach((idPref) => {
          const infoPeso = pesosPrioridad[idPref];
          const scoreDim = scoresPorDim[idPref]?.[carrera.cve_carrera] ?? 50;
          const posRubro = rankPorDim[idPref]?.[carrera.cve_carrera] ?? totalUniversoReg;
          matchScoreExacto += scoreDim * (infoPeso?.pesoNorm || 1 / activos.length);

          const prefMeta = PREFERENCIAS.find(pr => pr.id === idPref);
          desglosePrioridades.push({
            idPref,
            orden: infoPeso?.orden || 1,
            label: prefMeta?.corto || idPref,
            datoReal: datoRealPorDim[idPref] || '',
            datoCorto: datoCortoPorDim[idPref] || '',
            score: Math.round(scoreDim),
            rankRubro: posRubro,
            totalViables: totalUniversoReg
          });
        });
      }

      return {
        ...carrera,
        matchScoreExacto,
        desglosePrioridades
      };
    });

    const ordenadosPorExactitud = [...calculados].sort((a, b) => {
      if (Math.abs(b.matchScoreExacto - a.matchScoreExacto) > 0.001) {
        return b.matchScoreExacto - a.matchScoreExacto;
      }
      if (modoEvaluacion === 'afinidad' && activos[0]) {
        const diffPrio1 = (b.crudos[activos[0]] ?? 0) - (a.crudos[activos[0]] ?? 0);
        if (Math.abs(diffPrio1) > 0.0001) return diffPrio1;
      }
      return b.sueldo_esperado - a.sueldo_esperado;
    });

    const rankingMaestro = ordenadosPorExactitud.map((item, idx) => ({
      ...item,
      matchScore: modoEvaluacion === 'calificacion' ? item.scoreDataROI : Number(item.matchScoreExacto.toFixed(1)),
      rankAfinidad: idx + 1
    }));

    const listaOrdenada = [...rankingMaestro]
      .sort((a, b) => {
        if (orden === 'principal_desc') return a.rankAfinidad - b.rankAfinidad;
        if (orden === 'principal_asc') return b.rankAfinidad - a.rankAfinidad;
        if (orden === 'salario_desc') {
          if (b.sueldo_esperado !== a.sueldo_esperado) return b.sueldo_esperado - a.sueldo_esperado;
          return a.rankAfinidad - b.rankAfinidad;
        }
        if (orden === 'salario_asc') {
          if (a.sueldo_esperado !== b.sueldo_esperado) return a.sueldo_esperado - b.sueldo_esperado;
          return a.rankAfinidad - b.rankAfinidad;
        }
        return 0;
      })
      .map((item, idx) => ({
        ...item,
        posicionListaActual: idx + 1
      }));

    const visibles = mostrarTodas ? listaOrdenada : listaOrdenada.slice(0, 10);

    return {
      rankingVisible: visibles,
      listaOrdenadaCompleta: listaOrdenada,
      totalFiltradas: rankingMaestro.length,
      totalEnRegion: listaConPerfil.length
    };
  }, [
    datos,
    activos,
    modoEvaluacion,
    tieneResultadosActivos,
    pesosPrioridad,
    sueldoMinimo,
    orden,
    mostrarTodas,
    regionActiva,
    generoActivo,
    benchmarksDinamicosPorRegion
  ]);

  const sueldosMediosRegion = useMemo(() => {
    const mapa: Record<string, number> = {};
    REGIONES_ORDEN.forEach(reg => {
      mapa[reg] = benchmarksDinamicosPorRegion[reg]?.sueldo_lic || 0;
    });
    return mapa;
  }, [benchmarksDinamicosPorRegion]);

  const estadosCoincidentes = useMemo(() => {
    const q = normalizarEstadoTexto(busquedaEstado);
    if (!q) return [];
    return ESTADOS_A_MACRO_REGION.filter(e => normalizarEstadoTexto(e.nombre).includes(q)).slice(0, 6);
  }, [busquedaEstado]);

  const carrerasRestantes = Math.max(0, totalFiltradas - 10);
  const regionMostradaEnTarjeta: RegionClave = regionHover || regionActiva;
  const esVistaPreviaMapa = Boolean(regionHover && regionHover !== regionActiva);
  const infoRegionTarjeta = benchmarksDinamicosPorRegion[regionMostradaEnTarjeta] || benchmarksDinamicosPorRegion.nacional;
  const infoRegActiva = benchmarksDinamicosPorRegion[regionActiva] || benchmarksDinamicosPorRegion.nacional;
  const sueldoPrepaActual = infoRegActiva.sueldo_prepa[generoActivo];
  const diferenciaSliderVsPrepaPct = sueldoPrepaActual > 0
    ? Math.round(((sueldoMinimo - sueldoPrepaActual) / sueldoPrepaActual) * 100)
    : 0;

  const pctSliderSueldo = Math.min(
    100,
    Math.max(0, ((sueldoMinimo - minSueldoCatalogo) / Math.max(500, maxSueldoCatalogo - minSueldoCatalogo)) * 100)
  );

  const queryGeneroParam = generoActivo === 2 ? 'mujeres' : generoActivo === 1 ? 'hombres' : 'total';
  const etiquetaGeneroCorto = generoActivo === 2 ? 'Solo mujeres' : generoActivo === 1 ? 'Solo hombres' : 'Total general';
  const etiquetaCorte = metaPipeline.etiqueta_corte;
  const rangoTexto = ventanas?.rangoTexto || `${metaPipeline.anio_inicio}–${metaPipeline.ultimo_anio}`;

  const compartirRankingLink = async () => {
    const url = window.location.href.replace(/%2C/gi, ',');
    if (navigator.share) {
      try {
        await navigator.share({
          title: `DataROI (${etiquetaCorte}) | Ranking en ${infoRegActiva.corto} (${etiquetaGeneroCorto})`,
          text: `Consulta el ranking de carreras en ${infoRegActiva.nombre} con DataROI.`,
          url
        });
        return;
      } catch {
        // Fallback al portapapeles
      }
    }
    await navigator.clipboard.writeText(url);
    setCopiadoRanking(true);
    setTimeout(() => setCopiadoRanking(false), 2200);
  };

  const construirTablasRanking = () => {
    const colsRubrosCabeceras: string[] = [];
    if (modoEvaluacion === 'calificacion') {
      PILARES_CALIFICACION_UNIVERSAL.forEach((p, idx) => {
        const nomLimpio = p.corto.replace(/\s+/g, '_');
        colsRubrosCabeceras.push(`Pilar${idx + 1}_${nomLimpio}_Lugar`);
        colsRubrosCabeceras.push(`Pilar${idx + 1}_${nomLimpio}_Dato`);
      });
    } else {
      activos.forEach((idPref, idx) => {
        const prefMeta = PREFERENCIAS.find(pr => pr.id === idPref);
        const nomLimpio = (prefMeta?.corto || idPref).replace(/\s+/g, '_');
        colsRubrosCabeceras.push(`Prio${idx + 1}_${nomLimpio}_Lugar`);
        colsRubrosCabeceras.push(`Prio${idx + 1}_${nomLimpio}_Dato`);
      });
    }

    const cabeceras = [
      'Lugar_Ranking',
      'CVE_Carrera',
      'Nombre_Carrera',
      modoEvaluacion === 'calificacion' ? 'Score_DataROI_0_100' : 'Afinidad_Personal_Pct',
      ...(modoEvaluacion === 'afinidad' ? ['Score_DataROI_0_100'] : ['Grado_Viabilidad_DataROI']),
      'Salario_Mensual_MXN',
      'Prima_vs_Prepa_Pct',
      'Tendencia_Real',
      'ROI_Univ_Publica_Anios',
      'ROI_Univ_Privada_Anios',
      'Empleo_Estable_Prestaciones_Pct',
      'Formalidad_Oficial_INEGI_Pct',
      'Desempleo_Abierto_Pct',
      'Saturacion_ANUIES_Pct',
      'Meritocracia_Pct',
      'Proteccion_IA_Pct',
      ...colsRubrosCabeceras
    ];

    const numRubros = modoEvaluacion === 'calificacion' ? PILARES_CALIFICACION_UNIVERSAL.length : activos.length;

    const filas: ValorCeldaExcel[][] = listaOrdenadaCompleta.map((c) => {
      const pos = c.rankAfinidad;
      const estiloPodioIdentificador: EstiloCeldaExcel | undefined =
        pos === 1 ? 'gold' : pos === 2 ? 'silver' : pos === 3 ? 'bronze' : undefined;

      const celdaId = (v: string | number): ValorCeldaExcel =>
        estiloPodioIdentificador ? { v, s: estiloPodioIdentificador } : { v, s: 'bold' };

      const sem = obtenerSemaforoScoreDataROI(c.scoreDataROI);
      const roiPub = calcularAniosRetornoDinamico({
        sueldoCarrera: c.sueldo_esperado,
        sueldoPrepa: sueldoPrepaActual,
        cve: c.cve_carrera,
        escenario: 'publica',
        semestres: obtenerSemestresDefault(c.cve_carrera, c.semestres_default),
        capexMxn: c.capex_mxn,
        costoOperativoMxn: c.costo_operativo_estandar_mxn ?? null,
        costosRoi: metaPipeline.costos_roi
      });
      const roiPriv = calcularAniosRetornoDinamico({
        sueldoCarrera: c.sueldo_esperado,
        sueldoPrepa: sueldoPrepaActual,
        cve: c.cve_carrera,
        escenario: 'privada_media',
        semestres: obtenerSemestresDefault(c.cve_carrera, c.semestres_default),
        capexMxn: c.capex_mxn,
        costoOperativoMxn: c.costo_operativo_estandar_mxn ?? null,
        costosRoi: metaPipeline.costos_roi
      });

      const celdasPrioridades: ValorCeldaExcel[] = [];
      for (let idx = 0; idx < numRubros; idx++) {
        const itemP = (c.desglosePrioridades || []).find(d => d.orden === idx + 1);
        if (itemP) {
          let estiloRubro: EstiloCeldaExcel | undefined = undefined;
          if (itemP.rankRubro === 1) {
            estiloRubro = 'gold';
          } else if (itemP.rankRubro === 2) {
            estiloRubro = 'silver';
          } else if (itemP.rankRubro === 3) {
            estiloRubro = 'bronze';
          }

          celdasPrioridades.push(
            estiloRubro
              ? { v: `#${itemP.rankRubro} de ${itemP.totalViables}`, s: estiloRubro }
              : `#${itemP.rankRubro} de ${itemP.totalViables}`
          );
          celdasPrioridades.push(itemP.datoCorto || itemP.datoReal);
        } else {
          celdasPrioridades.push('-', '-');
        }
      }

      return [
        celdaId(`#${pos}`),
        celdaId(c.cve_carrera),
        celdaId(c.nombre_carrera),
        celdaId(Math.round(c.matchScore)),
        modoEvaluacion === 'afinidad'
          ? { v: Math.round(c.scoreDataROI), s: sem.grado === 'A' ? 'winner' : sem.grado === 'C' ? 'warning' : 'bold' }
          : { v: `Grado ${sem.grado} · ${sem.etiqueta}`, s: sem.grado === 'A' ? 'winner' : sem.grado === 'C' ? 'warning' : 'default' },
        { v: c.sueldo_esperado, s: 'bold' },
        c.premioVsPrepaPct,
        c.perfilActivo?.tendEtiqueta || 'Estable',
        roiPub ?? 'Sin retorno positivo',
        roiPriv ?? 'Sin retorno positivo',
        c.tasaCalidadOIT,
        c.tasaFormalidadTotal,
        Number(numSeguro(c.perfilActivo?.desemp, 3.2).toFixed(1)),
        numSeguro(c.perfilActivo?.sat, 92),
        Number((c.crudos?.movilidad ?? 50).toFixed(1)),
        100 - numSeguro(c.perfilActivo?.ia, 40),
        ...celdasPrioridades
      ];
    });

    return { cabeceras, filas };
  };

  const corteSlug = etiquetaCorte.replace(/\s+/g, '_');

  const exportarRankingExcel = async () => {
    if (listaOrdenadaCompleta.length === 0) return;
    const { descargarLibroExcelXLSX } = await import('@/lib/exportWriters');
    const { cabeceras, filas } = construirTablasRanking();

    const filasParametros: ValorCeldaExcel[][] = [
      ['Corte oficial activo', etiquetaCorte, `Serie histórica ENOE ${rangoTexto} (${metaPipeline.etiqueta_pesos_base})`],
      ['Macrorregión económica', infoRegActiva.nombre, infoRegActiva.estados],
      ['Filtro por sexo', etiquetaGeneroCorto, `Sueldo solo preparatoria: ${formatoMoneda(sueldoPrepaActual)} / mes`],
      [
        'Modo de evaluación activo',
        modoEvaluacion === 'calificacion'
          ? 'Calificación integral DataROI (0 a 100 pts)'
          : `Afinidad personal (${activos.length} prioridades seleccionadas)`,
        modoEvaluacion === 'calificacion'
          ? 'Evalúa los 6 pilares DataROI (25% Retorno, 20% Empleo, 20% Empleo estable, 15% Mérito, 10% Protección IA, 10% Estabilidad)'
          : 'Pondera según tus prioridades personales elegidas en orden de importancia (suma 100%)'
      ],
      [
        'Carreras Evaluadas en la Región',
        `${totalFiltradas} de ${totalEnRegion} licenciaturas`,
        modoEvaluacion === 'calificacion'
          ? 'Todas las licenciaturas con muestra estadística certificada en la región y género'
          : `Filtradas por piso salarial mínimo de ${formatoMoneda(sueldoMinimo)} / mes`
      ],
      ...(modoEvaluacion === 'afinidad'
        ? activos.map((idPref, idx) => {
            const prefMeta = PREFERENCIAS.find(pr => pr.id === idPref);
            const infoPeso = pesosPrioridad[idPref];
            return [
              `Prioridad #${idx + 1} (${infoPeso?.pesoPct || 0}% de peso)`,
              prefMeta?.label || idPref,
              prefMeta?.desc || ''
            ];
          })
        : [])
    ];

    descargarLibroExcelXLSX(
      `DataROI_Ranking_${regionActiva}_${queryGeneroParam}_${modoEvaluacion === 'calificacion' ? 'ScoreDataROI' : 'Afinidad'}_${corteSlug}.xlsx`,
      [
        {
          nombre: '1_Ranking_DataROI',
          cabeceras,
          filas
        },
        {
          nombre: '2_Parametros_Evaluacion',
          cabeceras: ['Parametro_de_Decision', 'Valor_Seleccionado', 'Explicacion_y_Referencia'],
          filas: filasParametros
        }
      ]
    );
  };

  const exportarRankingCSV = async () => {
    if (listaOrdenadaCompleta.length === 0) return;
    const { descargarCSVEstilizado } = await import('@/lib/exportWriters');
    const { cabeceras, filas } = construirTablasRanking();
    descargarCSVEstilizado(
      `DataROI_Ranking_${regionActiva}_${queryGeneroParam}_${modoEvaluacion === 'calificacion' ? 'ScoreDataROI' : 'Afinidad'}_${corteSlug}.csv`,
      cabeceras,
      filas
    );
  };

  const totalPasosWizardDinamico = modoEvaluacion === 'calificacion' && pasoWizard <= 3 ? 3 : 4;

  return (
    <div className="max-w-6xl mx-auto pb-20">
      <Suspense fallback={null}>
        <DescubridorQuerySync
          ultimaQueryInternaRef={ultimaQueryInternaRef}
          onExternalQuery={handleExternalQuery}
        />
      </Suspense>

      {/* CABECERA CONECTADA CON LA BARRA SUPERIOR GLOBAL */}
      <div className="no-print mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl md:text-4xl font-black text-slate-900 tracking-tight">
              Descubridor y ranking regional
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-extrabold">
              Corte {etiquetaCorte}
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-600 mt-1">
            Evalúa las licenciaturas por su <strong>calificación integral DataROI (0–100)</strong> o personaliza tu búsqueda con hasta <strong>5 prioridades de afinidad</strong>.
          </p>
        </div>

        <nav aria-label="Controles de configuración del descubridor" className="flex flex-wrap items-center gap-2 shrink-0">
          {modoVistaFiltros !== 'wizard' && (
            <>
              {tieneFiltrosPersonalizados && (
                <button
                  type="button"
                  onClick={restablecerFiltros}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white border border-slate-200 hover:border-rose-300 hover:text-rose-700 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restablecer filtros
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setPasoWizard(1);
                  setModoVistaFiltros('wizard');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Guía paso a paso
              </button>

              <button
                type="button"
                aria-expanded={modoVistaFiltros === 'expandido'}
                onClick={() => setModoVistaFiltros(prev => (prev === 'colapsado' ? 'expandido' : 'colapsado'))}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-bold border transition-colors active:scale-95 cursor-pointer ${
                  modoVistaFiltros === 'expandido'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                {modoVistaFiltros === 'expandido' ? 'Contraer panel' : 'Configurar región y prioridades'}
              </button>
            </>
          )}
        </nav>
      </div>

      {/* MODO 1: ASISTENTE PASO A PASO */}
      {modoVistaFiltros === 'wizard' && (
        <div className="no-print bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 max-w-3xl mx-auto mb-8 animate-in fade-in duration-200">
          
          <div className="flex items-center justify-between gap-2 mb-4">
            <span className="text-xs font-black uppercase tracking-wider text-blue-600">
              Paso {pasoWizard} de {totalPasosWizardDinamico}
              {pasoWizard === 3 && modoEvaluacion === 'calificacion' ? ' · Paso final' : ''}
            </span>
            <button
              onClick={irARankingDesdeWizard}
              className="text-xs font-bold text-slate-600 hover:text-slate-900 min-h-[36px] px-2 transition-colors cursor-pointer"
            >
              Saltar guía e ir al ranking {'→'}
            </button>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-6">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                pasoWizard === 3 && modoEvaluacion === 'calificacion'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-500'
              }`}
              style={{ width: `${(pasoWizard / totalPasosWizardDinamico) * 100}%` }}
            />
          </div>

          {/* PASO 1: MACRO-REGIÓN */}
          {pasoWizard === 1 && (
            <div key="paso1" className="animate-in fade-in slide-in-from-right-4 duration-200">
              <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-1">
                1. ¿En qué región de México planeas ejercer?
              </h2>
              <p className="text-xs md:text-sm text-slate-600 mb-4">
                Haz clic o usa el teclado sobre cualquier zona del mapa para explorar tu región, o mantén <strong>Todo México</strong> para el promedio nacional.
              </p>

              <div className="mb-3 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Buscar por estado de México"
                    value={busquedaEstado}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBusquedaEstado(val);
                      const q = normalizarEstadoTexto(val);
                      if (q.length >= 3) {
                        const matchExacto = ESTADOS_A_MACRO_REGION.find(est => normalizarEstadoTexto(est.nombre) === q);
                        if (matchExacto) {
                          cambiarRegionConCalibracion(matchExacto.region);
                        }
                      }
                    }}
                    placeholder="¿En qué estado vives? (ej. Jalisco, Tabasco, Nuevo León)"
                    className="w-full pl-8 pr-3 py-2 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder-slate-500 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
                {estadosCoincidentes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" aria-label="Estados coincidentes">
                    {estadosCoincidentes.map(est => (
                      <button
                        key={est.nombre}
                        type="button"
                        onClick={() => {
                          cambiarRegionConCalibracion(est.region);
                          setBusquedaEstado(est.nombre);
                        }}
                        className="px-2.5 py-1 min-h-[28px] rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] font-bold text-blue-800 cursor-pointer"
                      >
                        {est.nombre} → {REGIONES_META[est.region].corto}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Botones de selección de región">
                {REGIONES_ORDEN.map((idReg) => {
                  const meta = benchmarksDinamicosPorRegion[idReg];
                  const activa = regionActiva === idReg;
                  return (
                    <button
                      key={idReg}
                      aria-pressed={activa}
                      onClick={() => cambiarRegionConCalibracion(idReg)}
                      onMouseEnter={() => setRegionHover(idReg)}
                      onMouseLeave={() => setRegionHover(null)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors active:scale-95 cursor-pointer ${
                        activa
                          ? meta.badgeActivo
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {meta.corto}
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 max-w-lg mx-auto">
                <MapaMexicoMacroRegiones
                  regionActiva={regionActiva}
                  regionHover={regionHover}
                  sueldosMediosRegion={sueldosMediosRegion}
                  onSelectRegion={cambiarRegionConCalibracion}
                  onHoverRegion={setRegionHover}
                />
              </div>

              <div
                className={`mt-4 p-4 rounded-2xl border text-xs space-y-2.5 transition-colors ${
                  esVistaPreviaMapa ? 'bg-blue-50/40 border-blue-300/90' : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-sm text-slate-900">{infoRegionTarjeta.nombre}</span>
                      {esVistaPreviaMapa && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 text-[10.5px] font-bold">
                          Vista previa · clic para fijar
                        </span>
                      )}
                    </div>
                    <span className="text-slate-600 text-[11px] block mt-0.5">{infoRegionTarjeta.estados}</span>
                  </div>
                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg font-black tabular-nums">
                    Media licenciatura: {formatoMoneda(infoRegionTarjeta.sueldo_lic)}/mes
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/60">
                    <span className="text-[11px] text-slate-600 block">Sueldo solo preparatoria en la región:</span>
                    <strong className="text-slate-900 font-black">{formatoMoneda(infoRegionTarjeta.sueldo_prepa[generoActivo])} / mes</strong>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/60">
                    <span className="text-[11px] text-slate-600 block">Salto de formalidad laboral:</span>
                    <strong className="text-slate-900 font-black tabular-nums">
                      {Number(infoRegionTarjeta.formalidad_prepa).toFixed(1)}% Prepa {'→'} {Number(infoRegionTarjeta.formalidad_lic).toFixed(1)}% Licenciatura
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PASO 2: FILTRO POR SEXO */}
          {pasoWizard === 2 && (
            <div key="paso2" className="animate-in fade-in slide-in-from-right-4 duration-200">
              <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-1">
                2. ¿Con qué filtro por sexo deseas analizar los datos?
              </h2>
              <p className="text-xs md:text-sm text-slate-600 mb-5">
                Puedes consultar el mercado general o filtrar las muestras exclusivas de mujeres u hombres profesionistas en {infoRegActiva.corto}.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {([
                  {
                    id: 0 as CodigoGenero,
                    titulo: 'Total general',
                    sub: 'Muestra consolidada de hombres y mujeres en la región.',
                    prepa: infoRegActiva.sueldo_prepa[0]
                  },
                  {
                    id: 2 as CodigoGenero,
                    titulo: 'Solo mujeres',
                    sub: 'Sueldos, formalidad y brechas reales observadas en mujeres.',
                    prepa: infoRegActiva.sueldo_prepa[2]
                  },
                  {
                    id: 1 as CodigoGenero,
                    titulo: 'Solo hombres',
                    sub: 'Sueldos, formalidad e inserción observada en hombres.',
                    prepa: infoRegActiva.sueldo_prepa[1]
                  }
                ]).map((op) => {
                  const act = generoActivo === op.id;
                  const estGen = ESTILOS_GENERO[op.id];
                  return (
                    <button
                      key={op.id}
                      aria-pressed={act}
                      onClick={() => cambiarGeneroConCalibracion(op.id)}
                      className={`text-left p-4 rounded-2xl border-2 transition-colors active:scale-95 cursor-pointer flex flex-col justify-between ${
                        act
                          ? estGen.activoCard
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Users className={`w-5 h-5 ${act ? estGen.iconoActivo : 'text-slate-600'}`} aria-hidden="true" />
                          {act && (
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${estGen.badgeActivo}`}>
                              Seleccionado
                            </span>
                          )}
                        </div>
                        <h3 className="font-black text-base text-slate-900 mb-1">{op.titulo}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{op.sub}</p>
                      </div>
                      <div className="mt-4 pt-2.5 border-t border-slate-200/70 text-[11px] text-slate-600">
                        Base Prepa aquí: <strong className="text-slate-900">{formatoMoneda(op.prepa)}/mes</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PASO 3: SELECCIÓN DE MODO EN 2 TIEMPOS */}
          {pasoWizard === 3 && (
            <div key="paso3" className="animate-in fade-in slide-in-from-right-4 duration-200">
              <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-1">
                3. ¿Cómo deseas evaluar las carreras en {infoRegActiva.corto}?
              </h2>
              <p className="text-xs md:text-sm text-slate-600 mb-5">
                Selecciona una de las dos modalidades y pulsa el botón inferior derecho para continuar.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  aria-pressed={modoEvaluacion === 'calificacion'}
                  onClick={() => setModoEvaluacion('calificacion')}
                  className={`text-left p-5 rounded-2xl border-2 transition-colors active:scale-98 cursor-pointer flex flex-col justify-between ${
                    modoEvaluacion === 'calificacion'
                      ? 'border-emerald-600 bg-emerald-50/45 ring-2 ring-emerald-600/15 shadow-xs'
                      : 'border-slate-200 hover:border-emerald-300 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2.5 rounded-xl transition-colors ${
                        modoEvaluacion === 'calificacion' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        <Trophy className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Visión integral
                        </span>
                        {modoEvaluacion === 'calificacion' && (
                          <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-700 text-white">
                            Seleccionado
                          </span>
                        )}
                      </div>
                    </div>
                    <h3 className="text-lg font-black text-slate-900 mb-1.5">
                      Ranking general por calificación DataROI (0–100)
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Clasifica las <strong>{totalEnRegion} carreras</strong> de {infoRegActiva.corto} según su desempeño en los <strong>6 pilares DataROI</strong> (retorno salarial, empleabilidad, empleo estable, mérito, protección IA y estabilidad) con semáforo verde, amarillo y rojo.
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-emerald-200/70 flex items-center justify-between text-xs font-bold text-emerald-800">
                    <span>No requiere configurar prioridades individuales</span>
                    <span className="font-black">3 de 3 pasos</span>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={modoEvaluacion === 'afinidad'}
                  onClick={() => setModoEvaluacion('afinidad')}
                  className={`text-left p-5 rounded-2xl border-2 transition-colors active:scale-98 cursor-pointer flex flex-col justify-between ${
                    modoEvaluacion === 'afinidad'
                      ? 'border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15 shadow-xs'
                      : 'border-slate-200 hover:border-blue-300 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2.5 rounded-xl transition-colors ${
                        modoEvaluacion === 'afinidad' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        <Target className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                          A tu medida (% de afinidad)
                        </span>
                        {modoEvaluacion === 'afinidad' && (
                          <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-blue-600 text-white">
                            Seleccionado
                          </span>
                        )}
                      </div>
                    </div>
                    <h3 className="text-lg font-black text-slate-900 mb-1.5">
                      Descubridor por afinidad personal (tus 5 prioridades)
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      En el siguiente paso fijarás tu meta salarial mínima y elegirás de <strong>1 a 5 prioridades</strong> específicas (ej. <em>Trabajo desde casa</em>, <em>Sector público</em>, <em>Independencia</em> o <em>Corporativo</em>) para encontrar las carreras que mejor se adaptan a ti.
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-blue-700">
                    <span>Continúa al paso 4 para elegir tus prioridades</span>
                    <span className="font-black">4 pasos en total</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* PASO 4: PISO SALARIAL + 5 PRIORIDADES */}
          {pasoWizard === 4 && (
            <div key="paso4" className="animate-in fade-in slide-in-from-right-4 duration-200">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Banknote className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    Piso salarial mensual mínimo en {infoRegActiva.corto}:
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-black text-emerald-700">{formatoMoneda(sueldoMinimo)}/mes</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {diferenciaSliderVsPrepaPct >= 0 ? `+${diferenciaSliderVsPrepaPct}%` : `${diferenciaSliderVsPrepaPct}%`} vs. Prepa
                    </span>
                  </div>
                </div>
                <div className="min-h-[32px] flex items-center">
                  <input
                    type="range"
                    aria-label="Piso salarial mensual mínimo esperado"
                    min={minSueldoCatalogo}
                    max={maxSueldoCatalogo}
                    step="500"
                    value={sueldoMinimo}
                    onChange={(e) => setSueldoMinimo(Number(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, #059669 0%, #059669 ${pctSliderSueldo}%, #E2E8F0 ${pctSliderSueldo}%, #E2E8F0 100%)`
                    }}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-600 mt-1 font-mono">
                  <span>Mín: {formatoMoneda(minSueldoCatalogo)}</span>
                  <span>Prepa: {formatoMoneda(sueldoPrepaActual)} · Cumplen: {totalFiltradas}/{totalEnRegion} carreras</span>
                  <span>Máx: {formatoMoneda(maxSueldoCatalogo)}+</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2.5 pt-2.5 border-t border-slate-200/70">
                  <span className="text-[10.5px] font-bold text-slate-700">Preajustes rápidos:</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSueldoMinimo(Math.ceil(sueldoPrepaActual / 500) * 500)}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white border border-slate-200 hover:border-emerald-500 text-slate-700 active:scale-95 transition-colors cursor-pointer"
                    >
                      Igualar Prepa ({formatoMoneda(Math.ceil(sueldoPrepaActual / 500) * 500)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSueldoMinimo(Math.round(infoRegActiva.sueldo_lic / 500) * 500)}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white border border-slate-200 hover:border-emerald-500 text-slate-700 active:scale-95 transition-colors cursor-pointer"
                    >
                      Media lic. ({formatoMoneda(Math.round(infoRegActiva.sueldo_lic / 500) * 500)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSueldoMinimo(metaAltaDinamica)}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 active:scale-95 transition-colors cursor-pointer"
                    >
                      Meta alta P75 ({formatoMoneda(metaAltaDinamica)})
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-lg md:text-xl font-black text-slate-900 mb-0.5">
                    Elige de 1 a {MAX_PRIORIDADES} prioridades en orden de importancia ({activos.length}/{MAX_PRIORIDADES})
                  </h2>
                  <p className="text-xs text-slate-600">
                    La primera que elijas tendrá el mayor peso en tu ecuación de afinidad. Todas suman exactamente 100%.
                  </p>
                </div>
                {activos.length > 0 && (
                  <button
                    onClick={() => setActivos([])}
                    className="text-xs font-bold text-slate-700 hover:text-rose-700 px-2.5 py-1 rounded-lg bg-slate-100 cursor-pointer shrink-0"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              {alertaConflictoEcosistema && (
                <div className="mb-3 flex items-center gap-2 bg-amber-50 border border-amber-200 px-3.5 py-2.5 rounded-xl text-xs text-amber-900 animate-in fade-in duration-150">
                  <Info className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Nota de balance:</strong> Seleccionaste sectores empleadores opuestos (ej. <em>Corporativo</em> e <em>Independiente/Gobierno</em>). El ranking buscará carreras híbridas.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-3">
                {PREFERENCIAS.map((pref) => {
                  const isActive = activos.includes(pref.id);
                  const infoPeso = pesosPrioridad[pref.id];
                  const bloqueadaPorTope = !isActive && activos.length >= MAX_PRIORIDADES;
                  const estilo = obtenerEstiloJerarquiaPrioridad(infoPeso?.orden);

                  return (
                    <button
                      key={pref.id}
                      aria-pressed={isActive}
                      onClick={() => togglePreferencia(pref.id)}
                      disabled={bloqueadaPorTope}
                      className={`text-left p-3 rounded-xl border-2 transition-colors active:scale-98 flex items-start gap-3 ${
                        bloqueadaPorTope
                          ? 'border-slate-100 bg-slate-50/50 opacity-45 cursor-not-allowed'
                          : `${estilo.btn} cursor-pointer`
                      }`}
                    >
                      <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${estilo.icono}`}>
                        {pref.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="font-black text-xs md:text-sm text-slate-900 truncate">{pref.label}</h3>
                          {isActive && infoPeso && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${estilo.badge}`}>
                              #{infoPeso.orden} · {infoPeso.pesoPct}%
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-tight mt-0.5">{pref.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PIE DE NAVEGACIÓN DEL WIZARD */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            {pasoWizard > 1 ? (
              <button
                onClick={() => setPasoWizard(p => p - 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 active:scale-95 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Anterior
              </button>
            ) : (
              <div />
            )}

            {pasoWizard < 3 ? (
              <button
                onClick={() => setPasoWizard(p => p + 1)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs md:text-sm font-black text-white shadow-xs active:scale-95 transition-colors cursor-pointer"
              >
                Siguiente paso <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : pasoWizard === 3 ? (
              modoEvaluacion === 'calificacion' ? (
                <button
                  onClick={irARankingDesdeWizard}
                  className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs md:text-sm font-black text-white shadow-sm active:scale-95 transition-colors cursor-pointer"
                >
                  <Trophy className="w-4 h-4" aria-hidden="true" />
                  Abrir ranking general DataROI (0–100) <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  onClick={() => setPasoWizard(4)}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 min-h-[36px] rounded-xl bg-blue-600 hover:bg-blue-700 text-xs md:text-sm font-black text-white shadow-xs active:scale-95 transition-colors cursor-pointer"
                >
                  Siguiente paso: elegir prioridades <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )
            ) : (
              <button
                disabled={activos.length === 0}
                onClick={() => {
                  setModoEvaluacion('afinidad');
                  irARankingDesdeWizard();
                }}
                className={`inline-flex items-center gap-2 px-6 py-2.5 min-h-[36px] rounded-xl text-xs md:text-sm font-black transition-colors active:scale-95 ${
                  activos.length > 0
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer'
                    : 'bg-slate-200 text-slate-600 cursor-not-allowed'
                }`}
              >
                <Target className="w-4 h-4" aria-hidden="true" />
                {activos.length > 0 ? `Ver mis ${totalFiltradas} carreras por afinidad` : 'Elige al menos 1 prioridad'}
              </button>
            )}
          </div>

        </div>
      )}

      {/* MODO 2: CINTA COMPACTA COLAPSADA */}
      {modoVistaFiltros === 'colapsado' && (
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200" role="group" aria-label="Modo de evaluación">
              <button
                aria-pressed={modoEvaluacion === 'calificacion'}
                onClick={() => setModoEvaluacion('calificacion')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                  modoEvaluacion === 'calificacion'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Calificación DataROI (0–100)
              </button>
              <button
                aria-pressed={modoEvaluacion === 'afinidad'}
                onClick={() => {
                  setModoEvaluacion('afinidad');
                  if (activos.length === 0) {
                    setModoVistaFiltros('expandido');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                  modoEvaluacion === 'afinidad'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Target className="w-3.5 h-3.5" aria-hidden="true" />
                Por afinidad ({activos.length}/{MAX_PRIORIDADES})
              </button>
            </div>

            <button
              onClick={() => setModoVistaFiltros('expandido')}
              title="Clic para cambiar la macrorregión"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-xs font-bold text-slate-800 border border-slate-200/80 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>{infoRegActiva.corto}</span>
            </button>

            <button
              onClick={() => setModoVistaFiltros('expandido')}
              title="Clic para cambiar el filtro por sexo"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${ESTILOS_GENERO[generoActivo].activoBtn}`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{etiquetaGeneroCorto}</span>
            </button>

            {modoEvaluacion === 'afinidad' && (
              <>
                <button
                  onClick={() => setModoVistaFiltros('expandido')}
                  title="Clic para ajustar el piso salarial"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 text-xs font-black text-emerald-800 border border-emerald-200 transition-colors cursor-pointer"
                >
                  <Banknote className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Mín. {formatoMoneda(sueldoMinimo)}/mes</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5 pl-1 border-l border-slate-200">
                  {activos.map(idPref => {
                    const meta = PREFERENCIAS.find(p => p.id === idPref);
                    const peso = pesosPrioridad[idPref];
                    const estP = obtenerEstiloJerarquiaPrioridad(peso?.orden);
                    return (
                      <button
                        key={idPref}
                        onClick={() => setModoVistaFiltros('expandido')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${estP.badge}`}
                      >
                        <span className="font-black">#{peso?.orden}</span> {meta?.corto} ({peso?.pesoPct}%)
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {tieneFiltrosPersonalizados && (
            <button
              type="button"
              onClick={restablecerFiltros}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-xl text-xs font-bold text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restablecer filtros
            </button>
          )}
        </div>
      )}

      {/* MODO 3: PANEL EXPANDIDO DE 2 COLUMNAS */}
      {modoVistaFiltros === 'expandido' && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5 animate-in fade-in duration-200 mb-7">
          
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <h2 className="font-black text-sm text-slate-900">1. Macrorregión económica</h2>
                </div>
                <span className="hidden sm:inline text-[11px] font-bold text-slate-600">Clic en mapa o botones</span>
              </div>

              <div className="mb-2.5 space-y-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Buscar por estado de México en panel de filtros"
                    value={busquedaEstado}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBusquedaEstado(val);
                      const q = normalizarEstadoTexto(val);
                      if (q.length >= 3) {
                        const matchExacto = ESTADOS_A_MACRO_REGION.find(est => normalizarEstadoTexto(est.nombre) === q);
                        if (matchExacto) {
                          cambiarRegionConCalibracion(matchExacto.region);
                        }
                      }
                    }}
                    placeholder="¿En qué estado vives? (ej. Jalisco, Tabasco…)"
                    className="w-full pl-8 pr-2.5 py-1.5 min-h-[34px] rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder-slate-500 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                </div>
                {estadosCoincidentes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {estadosCoincidentes.map(est => (
                      <button
                        key={est.nombre}
                        type="button"
                        onClick={() => {
                          cambiarRegionConCalibracion(est.region);
                          setBusquedaEstado(est.nombre);
                        }}
                        className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10.5px] font-bold text-blue-800 cursor-pointer"
                      >
                        {est.nombre} → {REGIONES_META[est.region].corto}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {REGIONES_ORDEN.map((idReg) => {
                  const meta = benchmarksDinamicosPorRegion[idReg];
                  const activa = regionActiva === idReg;
                  return (
                    <button
                      key={idReg}
                      aria-pressed={activa}
                      onClick={() => cambiarRegionConCalibracion(idReg)}
                      onMouseEnter={() => setRegionHover(idReg)}
                      onMouseLeave={() => setRegionHover(null)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors active:scale-95 cursor-pointer ${
                        activa
                          ? meta.badgeActivo
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {meta.corto}
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-50/80 rounded-xl p-1.5 border border-slate-100">
                <MapaMexicoMacroRegiones
                  regionActiva={regionActiva}
                  regionHover={regionHover}
                  sueldosMediosRegion={sueldosMediosRegion}
                  onSelectRegion={cambiarRegionConCalibracion}
                  onHoverRegion={setRegionHover}
                />
              </div>

              <div
                className={`mt-2.5 pt-2.5 border-t text-xs transition-colors ${
                  esVistaPreviaMapa ? 'border-blue-200' : 'border-slate-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 font-bold text-slate-900 mb-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span>{infoRegionTarjeta.nombre}</span>
                    {esVistaPreviaMapa && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 text-[10px] font-bold">
                        Vista previa · clic para fijar
                      </span>
                    )}
                  </div>
                  <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-black text-[11px] tabular-nums">
                    Media licenciatura: {formatoMoneda(infoRegionTarjeta.sueldo_lic)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug mb-2">{infoRegionTarjeta.estados}</p>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-200/60">
                  <div>
                    <span className="text-slate-600 block">Base Prepa regional:</span>
                    <strong className="text-slate-800">{formatoMoneda(infoRegionTarjeta.sueldo_prepa[generoActivo])} / mes</strong>
                  </div>
                  <div>
                    <span className="text-slate-600 block">Salto de formalidad laboral:</span>
                    <strong className="text-slate-800 tabular-nums">
                      {Number(infoRegionTarjeta.formalidad_prepa).toFixed(1)}% Prepa {'→'} {Number(infoRegionTarjeta.formalidad_lic).toFixed(1)}% Lic.
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div>
                <span className="font-black text-sm text-slate-900 flex items-center gap-2 mb-2">
                  <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  2. Filtro por sexo
                </span>
                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  {([
                    { id: 0 as CodigoGenero, label: 'Total general' },
                    { id: 2 as CodigoGenero, label: 'Solo mujeres' },
                    { id: 1 as CodigoGenero, label: 'Solo hombres' }
                  ]).map((op) => {
                    const act = generoActivo === op.id;
                    return (
                      <button
                        key={op.id}
                        aria-pressed={act}
                        onClick={() => cambiarGeneroConCalibracion(op.id)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors active:scale-95 cursor-pointer ${
                          act ? ESTILOS_GENERO[op.id].activoBtn : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {op.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {modoEvaluacion === 'afinidad' && (
                <div className="pt-3.5 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      3. Piso salarial mensual
                    </span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      diferenciaSliderVsPrepaPct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {diferenciaSliderVsPrepaPct >= 0
                        ? `Piso: +${diferenciaSliderVsPrepaPct}% sobre Prepa`
                        : `Piso: ${diferenciaSliderVsPrepaPct}% vs. Prepa`}
                    </span>
                  </div>

                  <div className="text-2xl font-black text-emerald-700 my-1.5">
                    {formatoMoneda(sueldoMinimo)}
                    <span className="text-xs font-bold text-slate-600 ml-1">/ mes mínimo</span>
                  </div>

                  <div className="min-h-[32px] flex items-center">
                    <input
                      type="range"
                      aria-label="Piso salarial mensual mínimo"
                      min={minSueldoCatalogo}
                      max={maxSueldoCatalogo}
                      step="500"
                      value={sueldoMinimo}
                      onChange={(e) => setSueldoMinimo(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #047857 0%, #047857 ${pctSliderSueldo}%, #E2E8F0 ${pctSliderSueldo}%, #E2E8F0 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-emerald-700"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600 mt-1.5 font-mono">
                    <span>{formatoMoneda(minSueldoCatalogo)}</span>
                    <span>Ref. Prepa: {formatoMoneda(sueldoPrepaActual)}</span>
                    <span>{formatoMoneda(maxSueldoCatalogo)}+</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2.5 pt-2.5 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-slate-600">Preajustes:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSueldoMinimo(Math.ceil(sueldoPrepaActual / 500) * 500)}
                        className="px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold bg-slate-50 border border-slate-200 hover:border-emerald-600 text-slate-700 active:scale-95 cursor-pointer"
                      >
                        Prepa ({formatoMoneda(Math.ceil(sueldoPrepaActual / 500) * 500)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSueldoMinimo(Math.round(infoRegActiva.sueldo_lic / 500) * 500)}
                        className="px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold bg-slate-50 border border-slate-200 hover:border-emerald-600 text-slate-700 active:scale-95 cursor-pointer"
                      >
                        Media lic. ({formatoMoneda(Math.round(infoRegActiva.sueldo_lic / 500) * 500)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSueldoMinimo(metaAltaDinamica)}
                        className="px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 active:scale-95 cursor-pointer"
                      >
                        P75 ({formatoMoneda(metaAltaDinamica)})
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 block">
                    Método de evaluación
                  </span>
                  <h2 className="font-black text-base text-slate-900">
                    {modoEvaluacion === 'calificacion'
                      ? 'Ranking general por calificación DataROI (0–100)'
                      : `Descubridor por afinidad personal (${activos.length}/${MAX_PRIORIDADES} prioridades)`}
                  </h2>
                </div>

                <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    aria-pressed={modoEvaluacion === 'calificacion'}
                    onClick={() => setModoEvaluacion('calificacion')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                      modoEvaluacion === 'calificacion'
                        ? 'bg-emerald-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    Calificación (0–100)
                  </button>
                  <button
                    aria-pressed={modoEvaluacion === 'afinidad'}
                    onClick={() => setModoEvaluacion('afinidad')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                      modoEvaluacion === 'afinidad'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Target className="w-3.5 h-3.5" aria-hidden="true" />
                    Por afinidad (% de afinidad)
                  </button>
                </div>
              </div>

              {modoEvaluacion === 'calificacion' ? (
                <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <Trophy className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="block font-black text-sm mb-1">
                        Modo calificación integral DataROI (0–100) activo
                      </strong>
                      <p className="text-slate-700 leading-relaxed">
                        Evalúa todas las licenciaturas certificadas bajo los <strong>6 pilares DataROI fijos</strong> sin filtros personales ni piso salarial excluyente.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800">25% · Retorno salarial</div>
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800">20% · Empleabilidad</div>
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800 inline-flex items-center gap-1">
                      <span>20% · Empleo estable</span>
                      <MicroAyuda termino="empleo_estable" />
                    </div>
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800">15% · Meritocracia</div>
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800">10% · Protección IA y tendencia</div>
                    <div className="bg-white/90 px-3 py-2 rounded-xl border border-emerald-200/80 font-bold text-slate-800">10% · Estabilidad de vida</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-600">
                      ¿Prefieres ponderar sueldo mínimo y prioridades personales?
                    </span>
                    <button
                      type="button"
                      onClick={() => setModoEvaluacion('afinidad')}
                      className="px-4 py-2 min-h-[36px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs active:scale-95 transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <Target className="w-3.5 h-3.5" aria-hidden="true" />
                      Cambiar a modo por afinidad
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {alertaConflictoEcosistema && (
                    <div className="mb-3 flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl text-xs text-amber-900">
                      <Info className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>Nota de balance:</strong> Seleccionaste sectores empleadores opuestos (ej. <em>Corporativo</em> e <em>Independiente/Gobierno</em>). El ranking buscará carreras híbridas.
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold text-slate-700 flex items-center gap-1.5">
                      Prioridades para el modo por afinidad ({activos.length}/{MAX_PRIORIDADES} activas):
                    </span>
                    {activos.length > 0 && (
                      <button
                        onClick={() => setActivos([])}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-rose-700 min-h-[28px] px-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" /> Limpiar prioridades
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {PREFERENCIAS.map((pref) => {
                      const estaGuardada = activos.includes(pref.id);
                      const infoPeso = pesosPrioridad[pref.id];
                      const bloqueadaPorTope = !estaGuardada && activos.length >= MAX_PRIORIDADES;
                      const estilo = obtenerEstiloJerarquiaPrioridad(estaGuardada ? infoPeso?.orden : undefined);

                      return (
                        <button
                          key={pref.id}
                          type="button"
                          aria-pressed={estaGuardada}
                          onClick={() => togglePreferencia(pref.id)}
                          disabled={bloqueadaPorTope}
                          className={`text-left p-3 min-h-[36px] rounded-xl border-2 transition-colors duration-150 flex flex-col justify-between relative ${
                            bloqueadaPorTope
                              ? 'border-slate-100 bg-slate-50/50 opacity-45 cursor-not-allowed'
                              : `${estilo.btn} cursor-pointer`
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 w-full mb-1">
                            <div className={`p-1.5 rounded-lg shrink-0 transition-colors ${estilo.icono}`}>
                              {pref.icon}
                            </div>

                            {estaGuardada && infoPeso && (
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-black tracking-wide shrink-0 ${estilo.badge}`}>
                                {`Prioridad #${infoPeso.orden} · ${infoPeso.pesoPct}%`}
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="font-black text-xs md:text-sm text-slate-900 mb-0.5 leading-snug">
                              {pref.label}
                            </h3>
                            <p className="text-[11px] text-slate-600 leading-tight hidden sm:block">
                              {pref.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-600">
                {modoEvaluacion === 'calificacion'
                  ? `Evaluando las ${totalFiltradas} carreras certificadas con la Calificación DataROI (0–100).`
                  : activos.length === 0
                    ? 'Selecciona al menos 1 prioridad o cambia a Calificación (0–100).'
                    : `Ponderación exacta del 100% distribuida en ${activos.length} ${activos.length === 1 ? 'criterio' : 'criterios'}.`}
              </span>
              {tieneResultadosActivos && (
                <button
                  type="button"
                  onClick={() => setModoVistaFiltros('colapsado')}
                  className="px-4 py-1.5 min-h-[36px] rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                >
                  Listo · Ver ranking {'↑'}
                </button>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ZONA DE RESULTADOS DEL RANKING */}
      {tieneResultadosActivos && modoVistaFiltros !== 'wizard' && (
        <div className="animate-in fade-in duration-200">
          
          <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-5 gap-4">
            <div className="min-w-0">
              <h2 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
                {modoEvaluacion === 'calificacion' ? (
                  <>
                    <Trophy className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                    Ranking general por calificación DataROI en {infoRegActiva.corto} ({etiquetaGeneroCorto})
                  </>
                ) : (
                  <>
                    <Target className="w-5 h-5 text-blue-600" aria-hidden="true" />
                    Ranking por afinidad personal en {infoRegActiva.corto} ({etiquetaGeneroCorto})
                  </>
                )}
              </h2>
              <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>
                  {modoEvaluacion === 'calificacion'
                    ? `Evaluación de las ${totalFiltradas} carreras en los 6 pilares universales (0–100), con opción de comparar hasta ${MAX_COMPARAR} cara a cara.`
                    : `Posición competitiva según tus prioridades (#lugar / ${totalFiltradas}), con opción de comparar hasta ${MAX_COMPARAR} carreras cara a cara.`}
                </span>
                <span className="inline-flex items-center gap-1">· Equipo y materiales <MicroAyuda termino="capex" /> · Saturación <MicroAyuda termino="anuies" /></span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={compartirRankingLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
              >
                {copiadoRanking ? <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" /> : <Share2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />}
                {copiadoRanking ? 'Enlace copiado' : 'Compartir'}
              </button>

              <button
                type="button"
                onClick={exportarRankingExcel}
                title="Descargar libro de Excel (.xlsx) con 2 hojas"
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-2xs active:scale-95 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                Excel (2 hojas)
              </button>

              <button
                type="button"
                onClick={exportarRankingCSV}
                title="Descargar tabla en formato CSV limpio"
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                CSV
              </button>

              <span aria-live="polite" className="text-xs font-bold text-slate-700 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                Evaluando <strong>{totalFiltradas}</strong> carreras
              </span>

              <div className="flex items-center gap-2 bg-white px-3 py-1.5 min-h-[36px] rounded-xl border border-slate-200 shadow-2xs min-w-0 max-w-full">
                <ArrowUpDown className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Criterio de ordenamiento del ranking"
                  value={orden}
                  onChange={(e) => setOrden(e.target.value as CriterioOrden)}
                  className="bg-transparent border-none text-xs md:text-sm font-bold text-slate-800 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer pr-2 min-w-0 max-w-full truncate"
                >
                  <option value="principal_desc">
                    {modoEvaluacion === 'calificacion' ? 'Mayor calificación DataROI' : 'Mayor afinidad personal'}
                  </option>
                  <option value="principal_asc">
                    {modoEvaluacion === 'calificacion' ? 'Menor calificación DataROI' : 'Menor afinidad personal'}
                  </option>
                  <option value="salario_desc">Mayor salario mensual</option>
                  <option value="salario_asc">Menor salario mensual</option>
                </select>
              </div>
            </div>
          </div>

          {carrerasCompararCves.length >= MAX_COMPARAR && (
            <div
              role="status"
              aria-live="polite"
              className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Scale className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Mesa Versus llena (3/3).</strong> Quita una carrera desde el botón <strong>Versus</strong> arriba o en alguna tarjeta para agregar otra.
                </span>
              </span>
              <Link
                href={`/comparar?cves=${carrerasCompararCves.join(',')}${regionActiva !== 'nacional' ? `&region=${regionActiva}` : ''}${generoActivo !== 0 ? `&genero=${generoActivo}` : ''}`}
                className="font-black text-blue-700 hover:underline whitespace-nowrap"
              >
                Ir a comparar 3 carreras →
              </Link>
            </div>
          )}

          {rankingVisible.length === 0 ? (
            <div className="text-center py-14 bg-rose-50/60 rounded-2xl border-2 border-dashed border-rose-200">
              <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
              <h3 className="text-lg font-black text-rose-900">Ninguna carrera supera ese piso salarial en esta región</h3>
              <p className="text-xs text-rose-700 mt-1 max-w-md mx-auto">
                En <strong>{infoRegActiva.nombre}</strong> ninguna carrera con muestra sólida para este perfil supera los <strong>{formatoMoneda(sueldoMinimo)}</strong>.
              </p>
              <button
                onClick={() => setModoVistaFiltros('expandido')}
                className="mt-4 px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Ajustar piso salarial
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {rankingVisible.map((carrera) => {
                const esOrdenSalarial = orden === 'salario_desc' || orden === 'salario_asc';
                const isGold = carrera.rankAfinidad === 1;
                const isSilver = carrera.rankAfinidad === 2;
                const isBronze = carrera.rankAfinidad === 3;
                const isPodium = isGold || isSilver || isBronze;

                const semScore = obtenerSemaforoScoreDataROI(carrera.scoreDataROI);
                const isEnRiesgo =
                  (totalFiltradas > 5 && carrera.rankAfinidad > totalFiltradas - 3) ||
                  (modoEvaluacion === 'calificacion' && semScore.grado === 'C');

                const idxSlotVersus = carrerasCompararCves.indexOf(carrera.cve_carrera);
                const enComparador = idxSlotVersus !== -1;
                const topeComparador = !enComparador && carrerasCompararCves.length >= MAX_COMPARAR;
                const slotEstilo = enComparador ? COLORES_VERSUS[idxSlotVersus] || COLORES_VERSUS[0] : null;

                const capexInfo = obtenerCapExDinamico(carrera.cve_carrera, carrera.capex_mxn);
                const primaEntero = Math.round(carrera.premioVsPrepaPct);
                const afinidadEntero = Math.round(carrera.matchScore);
                const numPrincipalBadge = esOrdenSalarial ? carrera.posicionListaActual : carrera.rankAfinidad;

                let borderClass = "border-slate-200 hover:border-blue-400 hover:shadow-[0_18px_35px_-12px_rgba(37,99,235,0.16)]";
                let badgeColor = "bg-slate-100 text-slate-700";
                let badgeContent = (
                  <div className="flex flex-col items-center leading-none">
                    <span className="font-black text-sm">#{numPrincipalBadge}{esOrdenSalarial ? ' $' : ''}</span>
                    {esOrdenSalarial && (
                      <span className="text-[9.5px] font-bold text-slate-600 mt-0.5">
                        Rank #{carrera.rankAfinidad}
                      </span>
                    )}
                  </div>
                );

                if (isGold) {
                  borderClass = "border-amber-400 shadow-sm ring-2 ring-amber-400/20 hover:shadow-[0_20px_38px_-12px_rgba(245,158,11,0.25)]";
                  badgeColor = "bg-amber-100 text-amber-800";
                  badgeContent = (
                    <div className="flex flex-col items-center leading-none">
                      <Trophy className="w-5 h-5 text-amber-600 mb-0.5" aria-hidden="true" />
                      <span className="text-[11px] font-black">
                        {esOrdenSalarial ? `#${numPrincipalBadge} $` : '#1'}
                      </span>
                    </div>
                  );
                } else if (isSilver) {
                  borderClass = "border-slate-300 shadow-xs ring-2 ring-slate-300/30 hover:shadow-md";
                  badgeColor = "bg-slate-200 text-slate-800";
                  badgeContent = (
                    <div className="flex flex-col items-center leading-none">
                      <Medal className="w-5 h-5 text-slate-600 mb-0.5" aria-hidden="true" />
                      <span className="text-[11px] font-black">
                        {esOrdenSalarial ? `#${numPrincipalBadge} $` : '#2'}
                      </span>
                    </div>
                  );
                } else if (isBronze) {
                  borderClass = "border-orange-300 shadow-xs ring-2 ring-orange-300/20 hover:shadow-md";
                  badgeColor = "bg-orange-100 text-orange-900";
                  badgeContent = (
                    <div className="flex flex-col items-center leading-none">
                      <Medal className="w-5 h-5 text-orange-600 mb-0.5" aria-hidden="true" />
                      <span className="text-[11px] font-black">
                        {esOrdenSalarial ? `#${numPrincipalBadge} $` : '#3'}
                      </span>
                    </div>
                  );
                } else if (isEnRiesgo) {
                  borderClass = "border-rose-200 hover:border-rose-400 bg-rose-50/10 hover:shadow-[0_18px_35px_-12px_rgba(225,29,72,0.18)]";
                  badgeColor = "bg-rose-50 text-rose-700 border border-rose-200";
                  badgeContent = (
                    <div className="flex flex-col items-center leading-none">
                      <AlertTriangle className="w-4 h-4 text-rose-500 mb-0.5" aria-hidden="true" />
                      <span className="text-[11px] font-black">
                        {esOrdenSalarial ? `#${numPrincipalBadge} $` : `#${carrera.rankAfinidad}`}
                      </span>
                    </div>
                  );
                }

                return (
                  <Link
                    key={carrera.cve_carrera}
                    href={`/carrera/${carrera.cve_carrera}?region=${regionActiva}&genero=${queryGeneroParam}`}
                    className={`cv-card-auto print-avoid-break block bg-gradient-to-b from-white via-white to-slate-50/75 p-5 rounded-2xl border-2 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 group relative overflow-hidden tabular-nums ${borderClass}`}
                  >
                    <div
                      className={`absolute bottom-0 left-0 h-1 opacity-25 ${
                        isGold ? 'bg-amber-500' : isEnRiesgo ? 'bg-rose-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${afinidadEntero}%` }}
                    />

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      
                      <div className="flex items-start gap-4 flex-1">
                        <div className={`flex items-center justify-center w-14 h-14 shrink-0 rounded-xl font-black ${badgeColor}`}>
                          {badgeContent}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              title={carrera.nombre_oficial_inegi || carrera.nombre_carrera}
                              className={`font-black tracking-tight group-hover:text-blue-600 transition-colors ${isPodium ? 'text-lg md:text-xl text-slate-900' : 'text-base md:text-lg text-slate-800'}`}
                            >
                              {carrera.nombre_carrera}
                            </h3>
                            {isPodium && orden !== 'principal_desc' && (
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                Top #{carrera.rankAfinidad}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 mt-1 mb-3">
                            <span className={`text-sm font-black ${
                              esOrdenSalarial
                                ? 'bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-lg border border-emerald-200'
                                : 'text-emerald-700'
                            }`}>
                              {formatoMoneda(carrera.sueldo_esperado)} / mes
                            </span>

                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              primaEntero >= 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                              {primaEntero >= 0 ? `+${primaEntero}%` : `${primaEntero}%`} vs. Prepa
                            </span>

                            <BadgeTendencia
                              codigo={carrera.perfilActivo?.tend || carrera.tendencia_codigo}
                              etiqueta={carrera.perfilActivo?.tendEtiqueta || 'Estable'}
                            />

                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${capexInfo.clase}`}>
                              {capexInfo.corto}
                            </span>

                            {modoEvaluacion === 'afinidad' && (
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${semScore.bgBadgeClass}`}>
                                Calificación: Grado {semScore.grado} ({semScore.etiqueta})
                              </span>
                            )}
                            {modoEvaluacion === 'calificacion' && carrera.premioVsPrepaPct <= 0 && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md border bg-rose-50 text-rose-700 border-rose-200 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                Prima negativa vs. Prepa
                              </span>
                            )}
                          </div>

                          {(() => {
                            const esAfinidad5 =
                              modoEvaluacion === 'afinidad' && carrera.desglosePrioridades.length === 5;
                            const numItems = carrera.desglosePrioridades.length;
                            const gridClass =
                              modoEvaluacion === 'calificacion'
                                ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 pt-2.5 border-t border-slate-100'
                                : esAfinidad5
                                  ? 'grid grid-cols-1 sm:grid-cols-6 gap-2.5 pt-2.5 border-t border-slate-100'
                                  : numItems === 1
                                    ? 'grid grid-cols-1 gap-2.5 pt-2.5 border-t border-slate-100'
                                    : numItems === 2 || numItems === 4
                                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100'
                                      : 'grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2.5 border-t border-slate-100';

                            return (
                              <div className={gridClass}>
                                {carrera.desglosePrioridades.map((item) => {
                                  const esOroRubro = item.rankRubro === 1;
                                  const esPlataRubro = item.rankRubro === 2;
                                  const esBronceRubro = item.rankRubro === 3;
                                  const esRezagoFuerte =
                                    item.totalViables > 6 &&
                                    (item.rankRubro > item.totalViables - 3 ||
                                      item.rankRubro / item.totalViables > 0.85);
                                  const quintil = calcularQuintilRubro(item.rankRubro, item.totalViables);
                                  const estiloPrio = obtenerEstiloJerarquiaPrioridad(item.orden);

                                  let cellStyle = 'bg-white border border-slate-200/80';
                                  let rankBadgeStyle = 'bg-slate-100 text-slate-700 border border-slate-200/80';
                                  let rankIcon = null;

                                  if (esOroRubro) {
                                    cellStyle = 'bg-amber-50/75 border border-amber-300/90';
                                    rankBadgeStyle = 'bg-amber-100 text-amber-900 border border-amber-300';
                                    rankIcon = <Trophy className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />;
                                  } else if (esPlataRubro) {
                                    cellStyle = 'bg-slate-100/85 border border-slate-300';
                                    rankBadgeStyle = 'bg-slate-200 text-slate-900 border border-slate-300';
                                    rankIcon = <Medal className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />;
                                  } else if (esBronceRubro) {
                                    cellStyle = 'bg-orange-50/70 border border-orange-300/85';
                                    rankBadgeStyle = 'bg-orange-100 text-orange-900 border border-orange-300';
                                    rankIcon = <Medal className="w-3 h-3 text-orange-600 shrink-0" aria-hidden="true" />;
                                  } else if (esRezagoFuerte) {
                                    cellStyle = 'bg-rose-50/65 border border-rose-200/90';
                                    rankBadgeStyle = 'bg-rose-100 text-rose-800 border border-rose-200';
                                    rankIcon = <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" aria-hidden="true" />;
                                  }

                                  const colSpanClass = esAfinidad5
                                    ? item.orden <= 2
                                      ? 'sm:col-span-3'
                                      : 'sm:col-span-2'
                                    : '';

                                  return (
                                    <div
                                      key={item.orden}
                                      className={`px-2.5 py-2 rounded-xl flex flex-col justify-between gap-1.5 ${cellStyle} ${colSpanClass}`}
                                    >
                                      <div className="flex items-center justify-between gap-1.5 text-[11px]">
                                        <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-800 leading-tight min-w-0">
                                          {modoEvaluacion === 'afinidad' && (
                                            <span
                                              aria-label={`Prioridad ${item.orden}`}
                                              className={`w-4 h-4 rounded-full text-[10px] font-black inline-flex items-center justify-center shrink-0 tabular-nums ${estiloPrio.badge}`}
                                            >
                                              {item.orden}
                                            </span>
                                          )}
                                          <span className="truncate">{item.label}</span>
                                        </span>
                                        <span
                                          title={`Posición #${item.rankRubro} de ${item.totalViables} carreras en ${item.label}`}
                                          className={`inline-flex items-center gap-1 font-black px-1.5 py-0.5 rounded text-[10px] shrink-0 tabular-nums ${rankBadgeStyle}`}
                                        >
                                          {rankIcon}
                                          <span>#{item.rankRubro}/{item.totalViables}</span>
                                        </span>
                                      </div>

                                      <div className="flex items-end justify-between gap-2">
                                        <span className="text-[11px] text-slate-600 font-semibold leading-snug min-w-0">
                                          {item.datoReal}
                                        </span>
                                        <span
                                          role="img"
                                          aria-label={`Nivel ${quintil.nivel} de 5 · Posición #${item.rankRubro} de ${item.totalViables}`}
                                          title={`Nivel ${quintil.nivel} de 5 · Posición #${item.rankRubro} de ${item.totalViables}`}
                                          className="inline-flex items-center gap-[2px] shrink-0 pb-0.5"
                                        >
                                          {[1, 2, 3, 4, 5].map(bloque => (
                                            <span
                                              key={bloque}
                                              aria-hidden="true"
                                              className={`w-[5px] h-2.5 rounded-[1.5px] ${
                                                bloque <= quintil.nivel ? quintil.fillClass : 'bg-slate-200/90'
                                              }`}
                                            />
                                          ))}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:flex-col lg:items-end lg:justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                        {modoEvaluacion === 'calificacion' ? (
                          <AnilloScoreDataROIGrande score={carrera.scoreDataROI} rank={carrera.rankAfinidad} />
                        ) : (
                          <div className="text-left lg:text-right">
                            <p className="text-[11px] text-slate-600 font-black uppercase tracking-wider mb-0.5">
                              Afinidad (#{carrera.rankAfinidad})
                            </p>
                            <p className={`font-black leading-none ${isPodium ? 'text-3xl md:text-4xl' : 'text-2xl md:text-3xl'} ${
                              isEnRiesgo ? 'text-rose-600' : 'text-blue-600'
                            }`}>
                              {afinidadEntero}%
                            </p>
                          </div>
                        )}

                        <div className="no-print flex items-center gap-2">
                          <button
                            type="button"
                            aria-pressed={enComparador}
                            onClick={(e) => toggleCarreraComparar(e, carrera.cve_carrera)}
                            disabled={topeComparador}
                            title={
                              topeComparador
                                ? 'Mesa Versus llena (3/3). Quita una carrera desde Versus para agregar esta.'
                                : enComparador
                                  ? 'Quitar esta carrera de la mesa Versus'
                                  : 'Agregar esta carrera a la mesa Versus'
                            }
                            aria-label={
                              topeComparador
                                ? `Mesa Versus llena (3 de 3). Quita una carrera para agregar ${carrera.nombre_carrera}.`
                                : undefined
                            }
                            className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-colors active:scale-95 inline-flex items-center gap-1.5 ${
                              enComparador && slotEstilo
                                ? `${slotEstilo.btnClass} cursor-pointer`
                                : topeComparador
                                  ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-blue-500 hover:text-blue-600 shadow-2xs cursor-pointer'
                            }`}
                          >
                            {enComparador ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Scale className="w-3.5 h-3.5" aria-hidden="true" />}
                            {enComparador
                              ? `${slotEstilo?.simbolo || '●'} En Versus #${idxSlotVersus + 1}`
                              : topeComparador
                                ? 'Versus 3/3'
                                : '+ Comparar'}
                          </button>

                          <div className="bg-slate-100 p-2 rounded-full group-hover:bg-blue-600 transition-colors">
                            <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-white group-hover:translate-x-0.5 transition-[transform,color]" aria-hidden="true" />
                          </div>
                        </div>
                      </div>

                    </div>
                  </Link>
                );
              })}

              {carrerasRestantes > 0 && (
                <div className="no-print pt-5 text-center">
                  <button
                    onClick={() => setExpandedFilterKey(mostrarTodas ? null : filterKey)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border-2 border-slate-200 hover:border-blue-600 hover:text-blue-600 font-bold text-xs md:text-sm text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
                  >
                    {mostrarTodas ? (
                      <>
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        Contraer lista y volver al Top 10
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        Mostrar las {carrerasRestantes} carreras restantes
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <footer className="mt-8 rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-center text-[11px] text-slate-600 leading-relaxed flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4">
        <span>DataROI México {metaPipeline.version || DATAROI_VERSION_ACTUAL} · Corte {etiquetaCorte} · {metaPipeline.etiqueta_pesos_base}. Fuentes oficiales: Microdatos ENOE (INEGI) y Anuario Estadístico ANUIES.</span>
        <Link href="/metodologia" className="font-black text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap">
          Ver metodología y fuentes
        </Link>
      </footer>

    </div>
  );
}