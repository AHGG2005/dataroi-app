"use client";

import React, { useEffect, useState, useMemo, useRef, useDeferredValue, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  obtenerSemaforoScoreDataROI,
  leerEstadoDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  PALETA_SLOTS_VERSUS_ACCESIBLE,
  EVENTO_VERSUS_SYNC,
  ValorCeldaExcel
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  REGIONES_META,
  EVENTO_DATOS_ACTUALIZADOS,
  META_PIPELINE_FALLBACK,
  DATAROI_VERSION_ACTUAL,
  ANIO_ESTUDIO_COSTOS,
  CodigoGenero,
  RegionClave,
  MetaPipelineInfo,
  VentanasTemporales,
  calcularVentanasTemporales,
  calcularPercentil,
  coincideBusquedaCiudadana
} from '@/lib/dataroiEngine';
import type { LaboratorioFilaItem, LaboratorioPayload } from '@/lib/dataroiServerData';
import MicroAyuda from '@/components/MicroAyuda';
import {
  FlaskConical, Search, Microscope, ArrowUpDown, Download,
  FileSpreadsheet, MapPin, Users, ChevronRight,
  ChevronDown, ChevronUp, TrendingUp, TrendingDown, Filter,
  Crosshair, X, ArrowUpLeft, ArrowUpRight, ArrowDownLeft, ArrowDownRight
} from 'lucide-react';

const LaboratorioScatterChart = dynamic(
  () => import('@/components/charts/LaboratorioScatterChart'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center text-xs text-slate-600 font-bold bg-slate-50 rounded-xl animate-pulse">
        Cargando plano de dispersión…
      </div>
    )
  }
);

const VACIO_CVES_VERSUS: string[] = [];
let cacheCvesVersusKey = '';
let cacheCvesVersusList: string[] = VACIO_CVES_VERSUS;

function subscribeVersusStore(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENTO_VERSUS_SYNC, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(EVENTO_VERSUS_SYNC, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

function getSnapshotVersusStore(): string[] {
  if (typeof window === 'undefined') return VACIO_CVES_VERSUS;
  try {
    const lista = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
    const key = lista.join(',');
    if (key !== cacheCvesVersusKey) {
      cacheCvesVersusKey = key;
      cacheCvesVersusList = lista;
    }
    return cacheCvesVersusList;
  } catch {
    return VACIO_CVES_VERSUS;
  }
}

function getServerSnapshotVersusStore(): string[] {
  return VACIO_CVES_VERSUS;
}

type FiltroCuadrante = 'todos' | 'q1_sup_izq' | 'q2_sup_der' | 'q3_inf_izq' | 'q4_inf_der';

const COLORES_SLOTS_VERSUS = PALETA_SLOTS_VERSUS_ACCESIBLE;

type GrupoVariableCruda = 'salario_empleo' | 'condiciones_trabajo' | 'barreras_sociedad';

const GRUPOS_VARIABLES_META: { id: GrupoVariableCruda; label: string }[] = [
  { id: 'salario_empleo', label: 'Salario y empleo' },
  { id: 'condiciones_trabajo', label: 'Condiciones de trabajo' },
  { id: 'barreras_sociedad', label: 'Barreras y sociedad' }
];

interface VariableCrudaMeta {
  id: string;
  grupo: GrupoVariableCruda;
  nombre: string;
  corto: string;
  unidad: 'MXN' | '%' | 'estrato' | 'hrs' | 'personas' | 'pts';
  mejorAlto: boolean;
  pasoInterpretacion: number;
  descripcion: string;
}

const CATALOGO_VARIABLES_CRUDAS: VariableCrudaMeta[] = [
  { id: 'sueldo_mensual', grupo: 'salario_empleo', nombre: 'Salario mensual promedio (MXN)', corto: 'Salario mensual', unidad: 'MXN', mejorAlto: true, pasoInterpretacion: 1000, descripcion: 'Ingreso mensual promedio observado en microdatos ENOE (pesos constantes del corte activo).' },
  { id: 'sueldo_joven_22_29', grupo: 'salario_empleo', nombre: 'Salario joven 22–29 años (MXN)', corto: 'Salario joven 22–29', unidad: 'MXN', mejorAlto: true, pasoInterpretacion: 1000, descripcion: 'Ingreso mensual promedio observado en ENOE para recién egresados de 22 a 29 años.' },
  { id: 'prima_prepa_pct', grupo: 'salario_empleo', nombre: 'Prima salarial vs. preparatoria (%)', corto: 'Prima vs. Prepa', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Diferencial porcentual del salario universitario sobre el sueldo base de bachillerato en la región.' },
  { id: 'calidad_oit_pct', grupo: 'salario_empleo', nombre: 'Empleo estable con prestaciones (%)', corto: 'Empleo estable', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados con contrato escrito y fondo de retiro AFORE sin pluriempleo, acotado por la formalidad oficial INEGI.' },
  { id: 'formalidad_pct', grupo: 'salario_empleo', nombre: 'Formalidad oficial INEGI (%)', corto: 'Formalidad INEGI', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Tasa oficial de formalidad laboral del INEGI que incluye subordinados con prestaciones y empleo independiente formal.' },
  { id: 'tasa_desempleo', grupo: 'salario_empleo', nombre: 'Tasa de desempleo abierto (%)', corto: 'Desempleo abierto', unidad: '%', mejorAlto: false, pasoInterpretacion: 1, descripcion: 'Porcentaje de la PEA universitaria activa que se encuentra desocupada buscando trabajo.' },
  { id: 'saturacion_pct', grupo: 'salario_empleo', nombre: 'Índice de saturación ANUIES (%)', corto: 'Saturación ANUIES', unidad: '%', mejorAlto: false, pasoInterpretacion: 20, descripcion: 'Presión de egresados frente a las plazas laborales disponibles (tasa de reemplazo 3.0% + expansión).' },
  { id: 'tasa_admision_pct', grupo: 'salario_empleo', nombre: 'Tasa de admisión ANUIES (%)', corto: 'Admisión ANUIES', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje de aspirantes aceptados respecto al total de solicitudes en anuarios ANUIES.' },
  { id: 'tasa_titulacion_pct', grupo: 'salario_empleo', nombre: 'Tasa de titulación ANUIES (%)', corto: 'Titulación ANUIES', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje de titulados respecto al total de egresados anuales en anuarios ANUIES.' },
  { id: 'riesgo_ia_score', grupo: 'salario_empleo', nombre: 'Riesgo frente a IA en México (%)', corto: 'Riesgo IA', unidad: '%', mejorAlto: false, pasoInterpretacion: 10, descripcion: 'Puntaje de exposición algorítmica calibrado sobre 7 factores laborales en México.' },
  { id: 'blindaje_ia_pct', grupo: 'salario_empleo', nombre: 'Protección frente a IA (%)', corto: 'Protección IA', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Complemento (100 menos riesgo frente a IA) evaluado sobre 7 factores del mercado laboral en México.' },
  { id: 'pct_contrato', grupo: 'condiciones_trabajo', nombre: 'Cobertura de contrato escrito (%)', corto: 'Contrato escrito', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados que cuentan con contrato escrito estable.' },
  { id: 'pct_aguinaldo', grupo: 'condiciones_trabajo', nombre: 'Cobertura de aguinaldo de ley (%)', corto: 'Aguinaldo', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados que reciben aguinaldo anual conforme a la ley.' },
  { id: 'pct_afore', grupo: 'condiciones_trabajo', nombre: 'Cobertura de fondo de retiro AFORE (%)', corto: 'Fondo AFORE', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados con cotización activa para pensión o retiro (SAR/AFORE).' },
  { id: 'pct_sgmm', grupo: 'condiciones_trabajo', nombre: 'Seguro de gastos médicos mayores (%)', corto: 'Seguro médico (SGMM)', unidad: '%', mejorAlto: true, pasoInterpretacion: 5, descripcion: 'Porcentaje entre trabajadores asalariados con prestación de seguro médico privado pagado por el empleador.' },
  { id: 'pct_sindicato', grupo: 'condiciones_trabajo', nombre: 'Afiliación sindical o gremial (%)', corto: 'Sindicalización', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados afiliados a un sindicato o colegio gremial.' },
  { id: 'pct_materno', grupo: 'condiciones_trabajo', nombre: 'Licencia materna / paterna (%)', corto: 'Lic. parental', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje entre trabajadores asalariados con acceso efectivo a incapacidad y licencia por maternidad o paternidad.' },
  { id: 'pct_corp', grupo: 'condiciones_trabajo', nombre: 'Inserción en grandes corporativos (%)', corto: 'Gran corporativo', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje que labora en empresas grandes y corporativos (>100 empleados).' },
  { id: 'pct_pyme', grupo: 'condiciones_trabajo', nombre: 'Inserción en sector PYME (%)', corto: 'Sector PYME', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje que ejerce en pequeñas y medianas empresas (6 a 100 empleados).' },
  { id: 'pct_micro', grupo: 'condiciones_trabajo', nombre: 'Práctica independiente y microempresa (%)', corto: 'Independiente / Micro', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje en consultorio propio, despacho independiente, freelance o microempresa.' },
  { id: 'pct_gobierno', grupo: 'condiciones_trabajo', nombre: 'Administración pública y gobierno (%)', corto: 'Sector gobierno', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje que labora en instituciones gubernamentales y sector público.' },
  { id: 'pct_home_office', grupo: 'condiciones_trabajo', nombre: 'Trabajo desde casa (%)', corto: 'Desde casa', unidad: '%', mejorAlto: true, pasoInterpretacion: 5, descripcion: 'Porcentaje observado que trabaja desde su domicilio en la ENOE. No incluye esquemas híbridos corporativos.' },
  { id: 'pct_matricula_publica', grupo: 'condiciones_trabajo', nombre: 'Oferta en universidad pública ANUIES (%)', corto: 'Matrícula pública', unidad: '%', mejorAlto: true, pasoInterpretacion: 10, descripcion: 'Porcentaje de la matrícula registrada en instituciones públicas según ANUIES.' },
  { id: 'indice_privilegio', grupo: 'barreras_sociedad', nombre: 'Índice de estrato de origen (1–4)', corto: 'Estrato origen', unidad: 'estrato', mejorAlto: false, pasoInterpretacion: 0.5, descripcion: 'Estrato socioeconómico promedio del hogar de origen en escala INEGI de 1.0 a 4.0.' },
  { id: 'pct_nepotismo', grupo: 'barreras_sociedad', nombre: 'Ingreso por contactos / conocidos (%)', corto: 'Contactos / gremio', unidad: '%', mejorAlto: false, pasoInterpretacion: 10, descripcion: 'Porcentaje de profesionistas que consiguieron su empleo mediante familiares o conocidos.' },
  { id: 'pct_pluriempleo', grupo: 'barreras_sociedad', nombre: 'Tasa de pluriempleo / segundo trabajo (%)', corto: 'Pluriempleo', unidad: '%', mejorAlto: false, pasoInterpretacion: 5, descripcion: 'Porcentaje que requiere tener dos o más empleos simultáneos.' },
  { id: 'pct_desarraigo', grupo: 'barreras_sociedad', nombre: 'Migración laboral fuera del estado (%)', corto: 'Migración laboral', unidad: '%', mejorAlto: false, pasoInterpretacion: 5, descripcion: 'Porcentaje que tuvo que emigrar de su entidad federativa para poder ejercer.' },
  { id: 'hrs_hogar', grupo: 'barreras_sociedad', nombre: 'Trabajo doméstico no remunerado (hrs/sem)', corto: 'Hrs. hogar', unidad: 'hrs', mejorAlto: false, pasoInterpretacion: 5, descripcion: 'Horas semanales dedicadas a labores domésticas y de cuidado no remuneradas.' },
  { id: 'indice_carga_oculta', grupo: 'barreras_sociedad', nombre: `Índice de carga de gastos ${ANIO_ESTUDIO_COSTOS} (0–100)`, corto: 'Carga de gastos', unidad: 'pts', mejorAlto: false, pasoInterpretacion: 10, descripcion: `Intensidad de gastos operativos fuera de colegiatura (equipo, instrumental, software y prácticas) en México (${ANIO_ESTUDIO_COSTOS}).` }
];

const PRESETS_CORRELACION = [
  { label: 'Gastos extra vs. salario', x: 'indice_carga_oculta', y: 'sueldo_mensual' },
  { label: 'Estrato vs. salario', x: 'indice_privilegio', y: 'sueldo_mensual' },
  { label: 'Riesgo IA vs. salario', x: 'riesgo_ia_score', y: 'sueldo_mensual' },
  { label: 'SGMM vs. salario', x: 'pct_sgmm', y: 'sueldo_mensual' },
  { label: 'Contactos vs. empleo estable', x: 'pct_nepotismo', y: 'calidad_oit_pct' },
  { label: 'Saturación vs. desempleo', x: 'saturacion_pct', y: 'tasa_desempleo' },
  { label: 'Desde casa vs. salario', x: 'pct_home_office', y: 'sueldo_mensual' }
];

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

function truncarPorPalabra(texto: string, maxLen = 22): string {
  const limpio = String(texto || '').trim();
  if (limpio.length <= maxLen) return limpio;
  const palabras = limpio.split(/\s+/);
  let acc = '';
  for (const pal of palabras) {
    const sig = acc ? `${acc} ${pal}` : pal;
    if (sig.length > maxLen - 1) break;
    acc = sig;
  }
  if (!acc) return `${palabras[0].slice(0, maxLen - 1)}…`;
  acc = acc.replace(/\s+(?:y|e|o|u|de|del|la|las|el|los|en|con|para|por|a)$/i, '');
  return `${acc}…`;
}

function formatearValorVariable(val: number | null | undefined, unidad: VariableCrudaMeta['unidad']): string {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return 'N/D';
  const num = Number(val);
  if (unidad === 'MXN') return formatoMoneda(num);
  if (unidad === 'estrato') return `${num.toFixed(2)} / 4`;
  if (unidad === 'hrs') return `${num.toFixed(1)} hrs`;
  if (unidad === 'pts') return `${Math.round(num)} pts`;
  if (unidad === 'personas') return Math.round(num).toLocaleString('es-MX');
  return `${num.toFixed(1)}%`;
}

function formatearTickEje(val: number, unidad: VariableCrudaMeta['unidad']): string {
  if (!Number.isFinite(val)) return '';
  if (unidad === 'MXN') {
    if (Math.abs(val) >= 1000) {
      const k = val / 1000;
      return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `$${Math.round(val)}`;
  }
  if (unidad === 'estrato') return val.toFixed(1);
  if (unidad === 'hrs') return `${Math.round(val)}h`;
  if (unidad === 'pts') return `${Math.round(val)}`;
  if (unidad === 'personas') return `${Math.round(val / 1000)}k`;
  return `${Math.round(val)}%`;
}

function formatearDiferencialMedia(diff: number, unidad: VariableCrudaMeta['unidad']): string {
  if (!Number.isFinite(diff)) return '0';
  const signo = diff > 0 ? '+' : diff < 0 ? '-' : '';
  const absVal = Math.abs(diff);
  if (unidad === 'MXN') return `${signo}${formatoMoneda(absVal)}`;
  if (unidad === 'estrato') return `${signo}${absVal.toFixed(2)} pts`;
  if (unidad === 'hrs') return `${signo}${absVal.toFixed(1)} hrs`;
  if (unidad === 'pts') return `${signo}${Math.round(absVal)} pts`;
  if (unidad === 'personas') return `${signo}${Math.round(absVal).toLocaleString('es-MX')}`;
  return `${signo}${absVal.toFixed(1)}%`;
}

function calcularTicksLimpios(
  minRaw: number,
  maxRaw: number,
  unidad: VariableCrudaMeta['unidad']
): { dominio: [number, number]; ticks: number[] } {
  const safeMin = Number.isFinite(minRaw) ? minRaw : 0;
  const safeMax = Number.isFinite(maxRaw) && maxRaw > safeMin ? maxRaw : safeMin + 10;
  const span = Math.max(0.2, safeMax - safeMin);

  let step = 10;
  if (unidad === 'MXN') {
    const rough = span / 5;
    const candidatos = [1000, 2000, 2500, 5000, 10000, 20000];
    step = candidatos.find(c => span / c <= 6 && rough <= c * 1.2) || Math.ceil(rough / 5000) * 5000;
  } else if (unidad === 'estrato') {
    step = span <= 1.6 ? 0.5 : 0.5;
  } else if (unidad === 'personas') {
    const rough = span / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1000, rough))));
    step = Math.max(5000, Math.ceil(rough / mag) * mag);
  } else {
    const rough = span / 5;
    const candidatos = [1, 2, 5, 10, 15, 20, 25, 50];
    step = candidatos.find(c => c >= rough) || Math.ceil(rough / 25) * 25;
  }

  let domMin = Math.floor(safeMin / step) * step;
  if (unidad === 'estrato') domMin = Math.max(1, Number(domMin.toFixed(1)));
  else if (domMin < 0 && safeMin >= 0) domMin = 0;

  let domMax = Math.ceil(safeMax / step) * step;
  if (unidad === 'estrato') domMax = Math.min(4, Number(domMax.toFixed(1)));
  if (domMax <= domMin) domMax = domMin + step;

  const ticks: number[] = [];
  for (let t = domMin; t <= domMax + step * 0.01 && ticks.length < 8; t += step) {
    ticks.push(unidad === 'estrato' ? Number(t.toFixed(1)) : Math.round(t));
  }
  return { dominio: [domMin, domMax], ticks };
}

function calcularRegresionLinealOLS(xs: number[], ys: number[]) {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) {
    return { r: 0, r2Pct: 0, slope: 0, intercept: 0, minX: 0, maxX: 1 };
  }
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  const r = den > 0 ? Number((num / den).toFixed(2)) : 0;
  const slope = denX > 0 ? num / denX : 0;
  const intercept = meanY - slope * meanX;
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  return {
    r,
    r2Pct: Math.round(r * r * 100),
    slope,
    intercept,
    minX,
    maxX
  };
}

export interface LaboratorioClientProps {
  initialData: LaboratorioPayload;
  versionCorte: string;
}

export default function LaboratorioClient({ initialData, versionCorte }: LaboratorioClientProps) {
  const [regionActiva, setRegionActiva] = useState<RegionClave>('nacional');
  const [generoActivo, setGeneroActivo] = useState<CodigoGenero>(0);
  const [busquedaTabla, setBusquedaTabla] = useState<string>('');
  const busquedaTablaDiferida = useDeferredValue(busquedaTabla);
  const [carreraDestacadaCve, setCarreraDestacadaCve] = useState<string>('');
  const [carreraTocadaCve, setCarreraTocadaCve] = useState<string | null>(null);
  const [soloStem, setSoloStem] = useState<boolean>(false);
  const [filtroCuadrante, setFiltroCuadrante] = useState<FiltroCuadrante>('todos');

  const [varRankingId, setVarRankingId] = useState<string>('sueldo_mensual');
  const [ordenDesc, setOrdenDesc] = useState<boolean>(true);
  const [mostrarTodasTabla, setMostrarTodasTabla] = useState<boolean>(false);

  const [ejeXId, setEjeXId] = useState<string>('indice_privilegio');
  const [ejeYId, setEjeYId] = useState<string>('sueldo_mensual');

  const [filasActivas, setFilasActivas] = useState<LaboratorioFilaItem[]>(() => initialData.filasActivas || []);
  const [mediaVariables, setMediaVariables] = useState<Record<string, number>>(() => initialData.mediaVariables || {});
  const [ventanas, setVentanas] = useState<VentanasTemporales>(() =>
    initialData.ventanas || calcularVentanasTemporales([], initialData.metaPipeline || META_PIPELINE_FALLBACK)
  );
  const [censoGeneroPorStem, setCensoGeneroPorStem] = useState<{
    all: { pctMujeresReg: number; pctHombresReg: number; sueldoMedioHombres: number; sueldoMedioMujeres: number; brechaGeneroPct: number };
    stem: { pctMujeresReg: number; pctHombresReg: number; sueldoMedioHombres: number; sueldoMedioMujeres: number; brechaGeneroPct: number };
  }>(() => initialData.censoGeneroPorStem || {
    all: { pctMujeresReg: 50, pctHombresReg: 50, sueldoMedioHombres: 0, sueldoMedioMujeres: 0, brechaGeneroPct: 0 },
    stem: { pctMujeresReg: 50, pctHombresReg: 50, sueldoMedioHombres: 0, sueldoMedioMujeres: 0, brechaGeneroPct: 0 }
  });
  const [metaPipeline, setMetaPipeline] = useState<MetaPipelineInfo>(() => initialData.metaPipeline || META_PIPELINE_FALLBACK);
  const [loading, setLoading] = useState<boolean>(false);
  const cvesVersus = useSyncExternalStore(
    subscribeVersusStore,
    getSnapshotVersusStore,
    getServerSnapshotVersusStore
  );
  const cacheCeldasRef = useRef<Record<string, LaboratorioPayload>>({ nacional_0: initialData });
  const regionRef = useRef<RegionClave>('nacional');
  const generoRef = useRef<CodigoGenero>(0);
  const reqIdRef = useRef<number>(0);

  const aplicarPayload = useCallback((payload: LaboratorioPayload) => {
    setMetaPipeline(payload.metaPipeline || META_PIPELINE_FALLBACK);
    setVentanas(payload.ventanas || calcularVentanasTemporales([], META_PIPELINE_FALLBACK));
    setFilasActivas(payload.filasActivas || []);
    setMediaVariables(payload.mediaVariables || {});
    if (payload.censoGeneroPorStem) {
      setCensoGeneroPorStem(payload.censoGeneroPorStem);
    }
    setLoading(false);
  }, []);

  const cargarCelda = useCallback(async (reg: RegionClave, gen: CodigoGenero, forceNoStore = false) => {
    const keyCelda = `${reg}_${gen}`;
    const cached = cacheCeldasRef.current[keyCelda];
    if (!forceNoStore && cached) {
      aplicarPayload(cached);
      return;
    }

    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        region: reg,
        sexo: String(gen),
        corte: versionCorte
      });
      if (forceNoStore) qs.set('v', String(Date.now()));
      const res = await fetch(
        `/api/datos/laboratorio?${qs.toString()}`,
        forceNoStore ? { cache: 'no-store' } : undefined
      );
      if (!res.ok) return;
      const payload: LaboratorioPayload = await res.json();
      if (reqId !== reqIdRef.current || !payload) return;
      cacheCeldasRef.current[keyCelda] = payload;
      aplicarPayload(payload);
    } catch {
      // Sin impacto crítico
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [aplicarPayload, versionCorte]);

  useEffect(() => {
    const onDataUpdated = () => {
      cacheCeldasRef.current = {};
      void cargarCelda(regionRef.current, generoRef.current, true);
    };
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    return () => window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
  }, [cargarCelda]);

  const cambiarRegion = (reg: RegionClave) => {
    setRegionActiva(reg);
    regionRef.current = reg;
    setFiltroCuadrante('todos');
    setCarreraTocadaCve(null);
    void cargarCelda(reg, generoActivo);
  };

  const cambiarGenero = (gen: CodigoGenero) => {
    setGeneroActivo(gen);
    generoRef.current = gen;
    setFiltroCuadrante('todos');
    setCarreraTocadaCve(null);
    void cargarCelda(regionActiva, gen);
  };

  const cambiarEjeX = (id: string) => {
    setEjeXId(id);
    setFiltroCuadrante('todos');
    setCarreraTocadaCve(null);
  };

  const cambiarEjeY = (id: string) => {
    setEjeYId(id);
    setFiltroCuadrante('todos');
    setCarreraTocadaCve(null);
  };

  const aplicarPreset = (x: string, y: string) => {
    setEjeXId(x);
    setEjeYId(y);
    setFiltroCuadrante('todos');
    setCarreraTocadaCve(null);
  };

  const handleToggleComparar = (cve: string) => {
    toggleCarreraComparadorGlobal(cve);
  };

  const censoDemografico = useMemo(() => {
    const generoBranch = soloStem ? censoGeneroPorStem.stem : censoGeneroPorStem.all;
    const loteFiltroStem = soloStem ? filasActivas.filter(f => f.is_stem) : filasActivas;
    const encuestadosTotalFiltro = loteFiltroStem.reduce((a, b) => a + b.n_encuestados, 0);
    const peaTotalFiltro = loteFiltroStem.reduce((a, b) => a + b.pea_activa, 0);

    const carrerasStem = filasActivas.filter(f => f.is_stem);
    const carrerasNoStem = filasActivas.filter(f => !f.is_stem);
    const peaStem = carrerasStem.reduce((a, b) => a + Math.max(1, b.pea_activa), 0);
    const peaNoStem = carrerasNoStem.reduce((a, b) => a + Math.max(1, b.pea_activa), 0);
    const sueldoMedioStem =
      peaStem > 0 ? Math.round(carrerasStem.reduce((a, b) => a + b.sueldo_mensual * Math.max(1, b.pea_activa), 0) / peaStem) : 0;
    const sueldoMedioNoStem =
      peaNoStem > 0
        ? Math.round(carrerasNoStem.reduce((a, b) => a + b.sueldo_mensual * Math.max(1, b.pea_activa), 0) / peaNoStem)
        : 0;
    const premioStemPct =
      sueldoMedioNoStem > 0 ? Number((((sueldoMedioStem - sueldoMedioNoStem) / sueldoMedioNoStem) * 100).toFixed(1)) : 0;

    return {
      encuestadosTotalFiltro,
      peaTotalFiltro,
      pctMujeresReg: generoBranch.pctMujeresReg,
      pctHombresReg: generoBranch.pctHombresReg,
      sueldoMedioHombres: generoBranch.sueldoMedioHombres,
      sueldoMedioMujeres: generoBranch.sueldoMedioMujeres,
      brechaGeneroPct: generoBranch.brechaGeneroPct,
      sueldoMedioStem,
      sueldoMedioNoStem,
      premioStemPct
    };
  }, [filasActivas, soloStem, censoGeneroPorStem]);

  const metaVarRanking = CATALOGO_VARIABLES_CRUDAS.find(v => v.id === varRankingId) || CATALOGO_VARIABLES_CRUDAS[0];
  const metaEjeX = CATALOGO_VARIABLES_CRUDAS.find(v => v.id === ejeXId) || CATALOGO_VARIABLES_CRUDAS.find(v => v.id === 'indice_privilegio')!;
  const metaEjeY = CATALOGO_VARIABLES_CRUDAS.find(v => v.id === ejeYId) || CATALOGO_VARIABLES_CRUDAS[0];

  const filasUniversoPlano = useMemo(() => {
    return soloStem ? filasActivas.filter(f => f.is_stem) : filasActivas;
  }, [filasActivas, soloStem]);

  const esFinito = (val: unknown): val is number =>
    val !== null && val !== undefined && Number.isFinite(Number(val));

  const filasPlanoValidasXY = useMemo(() => {
    return filasUniversoPlano.filter(f => esFinito(f[ejeXId]) && esFinito(f[ejeYId]));
  }, [filasUniversoPlano, ejeXId, ejeYId]);

  const mediaXActual = mediaVariables[ejeXId] ?? 0;
  const mediaYActual = mediaVariables[ejeYId] ?? 0;

  const conteoCuadrantes = useMemo(() => {
    let q1 = 0, q2 = 0, q3 = 0, q4 = 0;
    filasPlanoValidasXY.forEach(f => {
      const vx = Number(f[ejeXId]);
      const vy = Number(f[ejeYId]);
      if (vx < mediaXActual && vy >= mediaYActual) q1++;
      else if (vx >= mediaXActual && vy >= mediaYActual) q2++;
      else if (vx < mediaXActual && vy < mediaYActual) q3++;
      else q4++;
    });
    return { q1, q2, q3, q4 };
  }, [filasPlanoValidasXY, ejeXId, ejeYId, mediaXActual, mediaYActual]);

  const filasPlanoVisibles = useMemo(() => {
    return filasPlanoValidasXY.filter(f => {
      if (filtroCuadrante === 'todos') return true;
      const vx = Number(f[ejeXId]);
      const vy = Number(f[ejeYId]);
      if (filtroCuadrante === 'q1_sup_izq') return vx < mediaXActual && vy >= mediaYActual;
      if (filtroCuadrante === 'q2_sup_der') return vx >= mediaXActual && vy >= mediaYActual;
      if (filtroCuadrante === 'q3_inf_izq') return vx < mediaXActual && vy < mediaYActual;
      if (filtroCuadrante === 'q4_inf_der') return vx >= mediaXActual && vy < mediaYActual;
      return true;
    });
  }, [filasPlanoValidasXY, filtroCuadrante, ejeXId, ejeYId, mediaXActual, mediaYActual]);

  const filasTablaBase = useMemo(() => {
    return filtroCuadrante === 'todos' ? filasUniversoPlano : filasPlanoVisibles;
  }, [filtroCuadrante, filasUniversoPlano, filasPlanoVisibles]);

  const filasTablaFiltradasYOrdenadas = useMemo(() => {
    const filtradas = filasTablaBase.filter(f =>
      coincideBusquedaCiudadana(busquedaTablaDiferida, [f.nombre_carrera, f.nombre_oficial, f.cve_carrera])
    );

    return [...filtradas].sort((a, b) => {
      const aFin = esFinito(a[varRankingId]);
      const bFin = esFinito(b[varRankingId]);
      if (!aFin && !bFin) return b.sueldo_mensual - a.sueldo_mensual;
      if (!aFin) return 1;
      if (!bFin) return -1;
      const va = Number(a[varRankingId]);
      const vb = Number(b[varRankingId]);
      if (va !== vb) return ordenDesc ? vb - va : va - vb;
      return b.sueldo_mensual - a.sueldo_mensual;
    });
  }, [filasTablaBase, busquedaTablaDiferida, varRankingId, ordenDesc]);

  const carrerasOrdenAlfabetico = useMemo(() => {
    return [...filasUniversoPlano].sort((a, b) => a.nombre_carrera.localeCompare(b.nombre_carrera, 'es'));
  }, [filasUniversoPlano]);

  const regresionOLS = useMemo(() => {
    const xs = filasPlanoValidasXY.map(f => Number(f[ejeXId]));
    const ys = filasPlanoValidasXY.map(f => Number(f[ejeYId]));
    return calcularRegresionLinealOLS(xs, ys);
  }, [filasPlanoValidasXY, ejeXId, ejeYId]);

  const puntosLineaOLS = useMemo(() => {
    if (filasPlanoValidasXY.length < 3 || regresionOLS.minX === regresionOLS.maxX) return [];
    return [
      { [ejeXId]: regresionOLS.minX, [ejeYId]: Number((regresionOLS.intercept + regresionOLS.slope * regresionOLS.minX).toFixed(2)) },
      { [ejeXId]: regresionOLS.maxX, [ejeYId]: Number((regresionOLS.intercept + regresionOLS.slope * regresionOLS.maxX).toFixed(2)) }
    ];
  }, [filasPlanoValidasXY.length, regresionOLS, ejeXId, ejeYId]);

  const { dominioX, dominioY, ticksX, ticksY } = useMemo(() => {
    if (filasPlanoVisibles.length === 0) {
      return {
        dominioX: [0, 100] as [number, number],
        dominioY: [0, 100] as [number, number],
        ticksX: [0, 25, 50, 75, 100],
        ticksY: [0, 25, 50, 75, 100]
      };
    }
    const xs = filasPlanoVisibles.map(f => Number(f[ejeXId] || 0));
    const ys = filasPlanoVisibles.map(f => Number(f[ejeYId] || 0));

    const minX = Math.min(...xs, mediaXActual);
    const maxX = Math.max(...xs, mediaXActual);
    const minY = Math.min(...ys, mediaYActual);
    const maxY = Math.max(...ys, mediaYActual);

    const spanX = Math.max(0.2, maxX - minX);
    const spanY = Math.max(0.2, maxY - minY);

    const resX = calcularTicksLimpios(minX - spanX * 0.08, maxX + spanX * 0.08, metaEjeX.unidad);
    const resY = calcularTicksLimpios(minY - spanY * 0.1, maxY + spanY * 0.1, metaEjeY.unidad);

    return {
      dominioX: resX.dominio,
      dominioY: resY.dominio,
      ticksX: resX.ticks,
      ticksY: resY.ticks
    };
  }, [filasPlanoVisibles, ejeXId, ejeYId, mediaXActual, mediaYActual, metaEjeX.unidad, metaEjeY.unidad]);

  const mapaEtiquetasPlano = useMemo(() => {
    const mapa = new Map<string, { dx: number; dy: number; anchor: 'middle' | 'start' | 'end'; texto: string; destacada: boolean }>();
    if (filasPlanoVisibles.length === 0) return mapa;

    const spanX = Math.max(0.001, dominioX[1] - dominioX[0]);
    const spanY = Math.max(0.001, dominioY[1] - dominioY[0]);

    const porY = [...filasPlanoVisibles].sort((a, b) => Number(b[ejeYId] || 0) - Number(a[ejeYId] || 0));
    const porX = [...filasPlanoVisibles].sort((a, b) => Number(b[ejeXId] || 0) - Number(a[ejeXId] || 0));

    const candidatosOrdenados: LaboratorioFilaItem[] = [];
    const seen = new Set<string>();
    const agregar = (item: LaboratorioFilaItem | undefined) => {
      if (item && !seen.has(item.cve_carrera)) {
        seen.add(item.cve_carrera);
        candidatosOrdenados.push(item);
      }
    };

    const claveFoco = carreraTocadaCve || carreraDestacadaCve;
    if (claveFoco) {
      agregar(filasPlanoVisibles.find(f => f.cve_carrera === claveFoco));
    }
    agregar(porY[0]);
    agregar(porX[0]);
    agregar(porY[porY.length - 1]);
    agregar(porX[porX.length - 1]);

    const colocadas: { nx: number; ny: number }[] = [];
    const maxEtiquetas = claveFoco ? 3 : 2;

    candidatosOrdenados.forEach(item => {
      if (colocadas.length >= maxEtiquetas && item.cve_carrera !== claveFoco) return;
      const vx = Number(item[ejeXId] || 0);
      const vy = Number(item[ejeYId] || 0);
      const nx = (vx - dominioX[0]) / spanX;
      const ny = (vy - dominioY[0]) / spanY;
      const esDestacada = item.cve_carrera === claveFoco;

      const choca = !esDestacada && colocadas.some(prev => Math.hypot(nx - prev.nx, ny - prev.ny) < 0.25);
      if (choca) return;

      colocadas.push({ nx, ny });

      let anchor: 'middle' | 'start' | 'end' = 'middle';
      let dx = 0;
      let dy = -11;

      if (nx < 0.19) {
        anchor = 'start';
        dx = 9;
        dy = 3;
      } else if (nx > 0.81) {
        anchor = 'end';
        dx = -9;
        dy = 3;
      } else if (ny > 0.84) {
        anchor = 'middle';
        dx = 0;
        dy = 17;
      }

      const texto = truncarPorPalabra(item.nombre_carrera, 22);

      mapa.set(item.cve_carrera, { dx, dy, anchor, texto, destacada: esDestacada });
    });

    return mapa;
  }, [filasPlanoVisibles, ejeXId, ejeYId, dominioX, dominioY, carreraDestacadaCve, carreraTocadaCve]);

  const filaTocadaObj = useMemo(() => {
    const targetCve = carreraTocadaCve || carreraDestacadaCve;
    if (!targetCve) return null;
    return filasPlanoVisibles.find(f => f.cve_carrera === targetCve) || null;
  }, [filasPlanoVisibles, carreraTocadaCve, carreraDestacadaCve]);

  const radarCorrelacionesContraY = useMemo(() => {
    if (filasUniversoPlano.length < 4) return { positivas: [], negativas: [] };

    const esParTautologico = (idX: string, idY: string) => {
      if (idX === idY) return true;
      if ((idX === 'sueldo_mensual' && idY === 'prima_prepa_pct') || (idX === 'prima_prepa_pct' && idY === 'sueldo_mensual')) return true;
      if ((idX === 'sueldo_mensual' && idY === 'sueldo_joven_22_29') || (idX === 'sueldo_joven_22_29' && idY === 'sueldo_mensual')) return true;
      if ((idX === 'prima_prepa_pct' && idY === 'sueldo_joven_22_29') || (idX === 'sueldo_joven_22_29' && idY === 'prima_prepa_pct')) return true;
      if ((idX === 'blindaje_ia_pct' && idY === 'riesgo_ia_score') || (idX === 'riesgo_ia_score' && idY === 'blindaje_ia_pct')) return true;
      const compsCalidadOit = new Set(['pct_contrato', 'pct_aguinaldo', 'pct_afore', 'pct_pluriempleo']);
      if (idY === 'calidad_oit_pct' && compsCalidadOit.has(idX)) return true;
      if (idX === 'calidad_oit_pct' && compsCalidadOit.has(idY)) return true;
      return false;
    };

    const lista = CATALOGO_VARIABLES_CRUDAS
      .filter(v => !esParTautologico(v.id, ejeYId))
      .map(v => {
        const pares = filasUniversoPlano.filter(f => esFinito(f[v.id]) && esFinito(f[ejeYId]));
        if (pares.length < 4) return { ...v, r: 0 };
        const xs = pares.map(f => Number(f[v.id]));
        const ys = pares.map(f => Number(f[ejeYId]));
        const { r } = calcularRegresionLinealOLS(xs, ys);
        return { ...v, r };
      });

    const positivas = [...lista].filter(x => x.r > 0.05).sort((a, b) => b.r - a.r).slice(0, 4);
    const negativas = [...lista].filter(x => x.r < -0.05).sort((a, b) => a.r - b.r).slice(0, 4);
    return { positivas, negativas };
  }, [filasUniversoPlano, ejeYId]);

  const estadisticosTabla = useMemo(() => {
    const validasTabla = filasTablaFiltradasYOrdenadas.filter(f => esFinito(f[varRankingId]));
    if (validasTabla.length === 0) {
      return { p10: 0, p50: 0, p90: 0, min: 0, max: 0, mediaStem: 0, mediaNoStem: 0 };
    }
    const valsAsc = validasTabla.map(f => Number(f[varRankingId])).sort((a, b) => a - b);

    const stemRows = filasActivas.filter(f => f.is_stem && esFinito(f[varRankingId]));
    const noStemRows = filasActivas.filter(f => !f.is_stem && esFinito(f[varRankingId]));
    const peaStem = stemRows.reduce((a, b) => a + Math.max(1, b.pea_activa), 0);
    const peaNoStem = noStemRows.reduce((a, b) => a + Math.max(1, b.pea_activa), 0);

    const mediaStem = peaStem > 0
      ? stemRows.reduce((a, b) => a + Number(b[varRankingId]) * Math.max(1, b.pea_activa), 0) / peaStem
      : 0;
    const mediaNoStem = peaNoStem > 0
      ? noStemRows.reduce((a, b) => a + Number(b[varRankingId]) * Math.max(1, b.pea_activa), 0) / peaNoStem
      : 0;

    return {
      p10: calcularPercentil(valsAsc, 0.10),
      p50: calcularPercentil(valsAsc, 0.50),
      p90: calcularPercentil(valsAsc, 0.90),
      min: valsAsc[0],
      max: valsAsc[valsAsc.length - 1],
      mediaStem,
      mediaNoStem
    };
  }, [filasTablaFiltradasYOrdenadas, filasActivas, varRankingId]);

  const maxValorVariableRanking = useMemo(() => {
    const validas = filasTablaFiltradasYOrdenadas.filter(f => esFinito(f[varRankingId]));
    if (validas.length === 0) return 100;
    return Math.max(...validas.map(f => Math.abs(Number(f[varRankingId]))), 1);
  }, [filasTablaFiltradasYOrdenadas, varRankingId]);

  const filasTablaVisibles = mostrarTodasTabla ? filasTablaFiltradasYOrdenadas : filasTablaFiltradasYOrdenadas.slice(0, 12);
  const queryGeneroParam = generoActivo === 2 ? 'mujeres' : generoActivo === 1 ? 'hombres' : 'total';
  const etiquetaGeneroCorto = generoActivo === 2 ? 'Solo mujeres' : generoActivo === 1 ? 'Solo hombres' : 'Total general';

  const textoPendienteOLS = useMemo(() => {
    const deltaY = regresionOLS.slope * metaEjeX.pasoInterpretacion;
    const magnitudY = formatearValorVariable(Math.abs(deltaY), metaEjeY.unidad);
    const esCeroRedondeado = /^[$]?0(\.0+)?[%a-zA-Z\s]*$/.test(magnitudY);
    const signo = esCeroRedondeado ? '+' : deltaY >= 0 ? '+' : '-';
    const pasoXTexto =
      metaEjeX.unidad === 'MXN'
        ? `+$${metaEjeX.pasoInterpretacion.toLocaleString('es-MX')}`
        : metaEjeX.unidad === 'estrato'
          ? `+${metaEjeX.pasoInterpretacion} pts`
          : metaEjeX.unidad === 'pts'
            ? `+${metaEjeX.pasoInterpretacion} pts`
            : metaEjeX.unidad === 'hrs'
              ? `+${metaEjeX.pasoInterpretacion} hrs`
              : `+${metaEjeX.pasoInterpretacion}%`;
    return `Cada ${pasoXTexto} en ${metaEjeX.corto} se asocia con ${signo}${magnitudY} en ${metaEjeY.corto}`;
  }, [regresionOLS.slope, metaEjeX, metaEjeY]);

  const etiquetaFuerzaCorrelacion = useMemo(() => {
    const abs = Math.abs(regresionOLS.r);
    const dir = regresionOLS.r >= 0 ? 'positiva' : 'inversa';
    if (abs >= 0.55) return { texto: `Fuerte ${dir}`, clase: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' };
    if (abs >= 0.30) return { texto: `Moderada ${dir}`, clase: 'bg-blue-500/20 text-blue-300 border-blue-400/40' };
    if (abs >= 0.15) return { texto: `Débil ${dir}`, clase: 'bg-amber-500/20 text-amber-300 border-amber-400/40' };
    return { texto: 'Sin relación lineal', clase: 'bg-slate-700 text-slate-300 border-slate-600' };
  }, [regresionOLS.r]);

  const colSecundaria1 = varRankingId === 'sueldo_mensual'
    ? { id: 'prima_prepa_pct', label: 'Prima vs. Prepa', unidad: '%' as const }
    : { id: 'sueldo_mensual', label: 'Salario mensual', unidad: 'MXN' as const };

  const colSecundaria2 = varRankingId === 'calidad_oit_pct'
    ? { id: 'saturacion_pct', label: 'Saturación ANUIES', unidad: '%' as const }
    : { id: 'calidad_oit_pct', label: 'Empleo estable', unidad: '%' as const };

  const corteSlug = metaPipeline.etiqueta_corte.replace(/\s+/g, '_');

  const exportarBaseCrudaExcel = async () => {
    if (filasTablaFiltradasYOrdenadas.length === 0) return;
    const { descargarLibroExcelXLSX } = await import('@/lib/exportWriters');
    const cabeceras = [
      'Posicion',
      'CVE_Carrera',
      'Nombre_Carrera',
      'Es_STEM',
      'Muestra_ENOE_INEGI',
      'Poblacion_Mercado_Laboral',
      'Calificacion_DataROI_0_100',
      ...CATALOGO_VARIABLES_CRUDAS.map(v => v.corto.replace(/\s+/g, '_'))
    ];

    const filas: ValorCeldaExcel[][] = filasTablaFiltradasYOrdenadas.map((f, idx) => [
      idx + 1,
      f.cve_carrera,
      { v: f.nombre_carrera, s: 'bold' },
      f.is_stem ? 'Sí' : 'No',
      f.n_encuestados,
      f.pea_activa,
      { v: f.score_dataroi, s: f.score_dataroi >= 70 ? 'winner' : f.score_dataroi < 56 ? 'warning' : 'bold' },
      ...CATALOGO_VARIABLES_CRUDAS.map(v => (esFinito(f[v.id]) ? Number(f[v.id]) : 'N/D'))
    ]);

    descargarLibroExcelXLSX(
      `DataROI_Laboratorio_${regionActiva}_${queryGeneroParam}_${corteSlug}.xlsx`,
      [
        {
          nombre: '1_Matriz_29_Variables_Crudas',
          cabeceras,
          filas
        },
        {
          nombre: '2_Diccionario_Variables',
          cabeceras: ['Clave_Variable', 'Nombre_Indicador', 'Media_Regional_Ponderada', 'Descripcion_Metodologica_INEGI_ANUIES'],
          filas: [
            ['corte_activo', { v: `Corte Oficial ${metaPipeline.etiqueta_corte}`, s: 'section' }, ventanas.rangoTexto, metaPipeline.etiqueta_pesos_base],
            ...CATALOGO_VARIABLES_CRUDAS.map(v => [
              v.id,
              { v: v.nombre, s: 'bold' as const },
              formatearValorVariable(mediaVariables[v.id] ?? 0, v.unidad),
              v.descripcion
            ])
          ]
        }
      ]
    );
  };

  const exportarBaseCrudaCSV = async () => {
    if (filasTablaFiltradasYOrdenadas.length === 0) return;
    const { descargarCSVEstilizado } = await import('@/lib/exportWriters');
    const cabeceras = [
      'Posicion',
      'CVE_Carrera',
      'Nombre_Carrera',
      'Es_STEM',
      'Muestra_ENOE_INEGI',
      'Poblacion_Mercado_Laboral',
      'Calificacion_DataROI_0_100',
      ...CATALOGO_VARIABLES_CRUDAS.map(v => v.id)
    ];
    const filas: ValorCeldaExcel[][] = filasTablaFiltradasYOrdenadas.map((f, idx) => [
      idx + 1,
      f.cve_carrera,
      f.nombre_carrera,
      f.is_stem ? 'Sí' : 'No',
      f.n_encuestados,
      f.pea_activa,
      f.score_dataroi,
      ...CATALOGO_VARIABLES_CRUDAS.map(v => (esFinito(f[v.id]) ? Number(f[v.id]) : 'N/D'))
    ]);
    descargarCSVEstilizado(`DataROI_Laboratorio_${regionActiva}_${queryGeneroParam}_${corteSlug}.csv`, cabeceras, filas);
  };

  const rFormateado = `${regresionOLS.r > 0 ? '+' : ''}${regresionOLS.r.toFixed(2)}`;
  const regionLabelCorto = regionActiva === 'nacional' ? 'Nacional' : REGIONES_META[regionActiva].corto;

  return (
    <div className="max-w-7xl mx-auto p-4 md:px-8 md:py-4 space-y-4 pb-16">
      
      {/* CABECERA COMPACTA + CENSO DEMOGRÁFICO REACTIVO */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-3xl p-4 md:p-5 shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10.5px] font-extrabold uppercase tracking-wider">
                <FlaskConical className="w-3 h-3" aria-hidden="true" /> Indicadores ENOE y ANUIES · Corte {metaPipeline.etiqueta_corte}
              </span>
              <span className="text-[11px] font-bold text-slate-300">
                {REGIONES_META[regionActiva].nombre} · {etiquetaGeneroCorto}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight">
              Laboratorio de variables, empleo y correlaciones
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={exportarBaseCrudaExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-black text-xs transition-colors cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" /> Excel (29 variables)
            </button>
            <button
              onClick={exportarBaseCrudaCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 active:scale-95 text-white font-bold text-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" /> CSV de datos
            </button>
          </div>
        </div>

        {/* CINTA DE CENSO DEMOGRÁFICO Y BRECHAS ESTRUCTURALES EN VIVO */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3.5 pt-3.5 border-t border-slate-800/90 text-xs min-h-[104px]" aria-busy="true">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="bg-slate-800/85 border border-slate-700/80 ring-1 ring-white/5 rounded-2xl p-3 min-h-[86px] space-y-2 animate-pulse">
                <div className="h-2.5 w-28 bg-slate-700 rounded" />
                <div className="h-5 w-32 bg-slate-600 rounded" />
                <div className="h-2.5 w-40 bg-slate-700/80 rounded" />
              </div>
            ))}
          </div>
        ) : (
        <div aria-live="polite" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3.5 pt-3.5 border-t border-slate-800/90 text-xs min-h-[104px] tabular-nums">
          
          <div className="bg-slate-800/85 border border-slate-700/80 ring-1 ring-white/5 rounded-2xl p-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Personas encuestadas en la muestra
            </span>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <strong className="text-lg font-black text-white tabular-nums">
                {censoDemografico.encuestadosTotalFiltro.toLocaleString('es-MX')} enc.
              </strong>
              <span className="text-[11px] font-bold text-emerald-400 whitespace-nowrap">
                {filasUniversoPlano.length} carreras
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5">
              Encuestados en ENOE INEGI ({ventanas.rangoTexto})
            </span>
          </div>

          <div className="bg-slate-800/85 border border-slate-700/80 ring-1 ring-white/5 rounded-2xl p-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Personas en el mercado laboral
            </span>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <strong className="text-lg font-black text-sky-400 tabular-nums">
                {censoDemografico.peaTotalFiltro.toLocaleString('es-MX')}
              </strong>
              <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
                profesionistas
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5">
              Población activa en {regionLabelCorto}
            </span>
          </div>

          <div className="bg-slate-800/85 border border-slate-700/80 ring-1 ring-white/5 rounded-2xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span className="truncate">Género ({regionLabelCorto})</span>
              <span className="text-violet-300 font-black whitespace-nowrap shrink-0">
                {censoDemografico.pctMujeresReg}% M · {censoDemografico.pctHombresReg}% H
              </span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden flex my-1.5 border border-slate-700">
              <div
                style={{ width: `${censoDemografico.pctMujeresReg}%` }}
                className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-[width] duration-500"
                title={`Mujeres: ${censoDemografico.pctMujeresReg}%`}
              />
              <div
                style={{ width: `${censoDemografico.pctHombresReg}%` }}
                className="h-full bg-gradient-to-r from-blue-500 to-sky-400 transition-[width] duration-500"
                title={`Hombres: ${censoDemografico.pctHombresReg}%`}
              />
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-300">
              <span className="truncate">M: {formatoMoneda(censoDemografico.sueldoMedioMujeres)} · H: {formatoMoneda(censoDemografico.sueldoMedioHombres)}</span>
              <strong className="text-amber-300 font-black whitespace-nowrap shrink-0">Brecha: {censoDemografico.brechaGeneroPct}%</strong>
            </div>
          </div>

          <div className="bg-slate-800/85 border border-slate-700/80 ring-1 ring-white/5 rounded-2xl p-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Diferencia salarial STEM vs. otras
            </span>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <strong className="text-lg font-black text-emerald-400 tabular-nums">
                {censoDemografico.premioStemPct >= 0 ? `+${censoDemografico.premioStemPct}%` : `${censoDemografico.premioStemPct}%`}
              </strong>
              <span className="text-[11px] font-bold text-indigo-300 whitespace-nowrap">
                Prima STEM
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 truncate">
              STEM: {formatoMoneda(censoDemografico.sueldoMedioStem)} vs Otras: {formatoMoneda(censoDemografico.sueldoMedioNoStem)}
            </span>
          </div>

        </div>
        )}
      </div>

      {/* BARRA DE FILTROS DEMOGRÁFICOS */}
      <div className="bg-white px-4 py-2.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black text-slate-800 flex items-center gap-1 mr-0.5">
            <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" /> Macrorregión:
          </span>
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {REGIONES_ORDEN.map((reg) => {
              const act = regionActiva === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  aria-pressed={act}
                  onClick={() => cambiarRegion(reg)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors active:scale-95 cursor-pointer ${
                    act ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {reg === 'nacional' ? 'Nacional' : REGIONES_META[reg].corto}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2.5">
          <button
            type="button"
            aria-pressed={soloStem}
            onClick={() => setSoloStem(prev => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors active:scale-95 inline-flex items-center gap-1.5 cursor-pointer ${
              soloStem ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Microscope className="w-3.5 h-3.5" aria-hidden="true" />
            Solo STEM ({filasActivas.filter(f => f.is_stem).length})
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" /> Perfil:
            </span>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              {([
                { id: 0 as CodigoGenero, label: 'Total general' },
                { id: 2 as CodigoGenero, label: 'Solo mujeres' },
                { id: 1 as CodigoGenero, label: 'Solo hombres' }
              ]).map((op) => {
                const act = generoActivo === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() => cambiarGenero(op.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors active:scale-95 cursor-pointer ${
                      act ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* MÓDULO 1: ESTACIÓN BIVARIADA COMPACTA */}
      <div className="bg-gradient-to-b from-white via-white to-slate-50/70 rounded-3xl p-4 md:p-5 border border-slate-200/90 shadow-xs">
        
        <div className="flex flex-col gap-2.5 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-base md:text-lg font-black text-slate-900">
              Tendencia lineal y cuadrantes (eje X vs. eje Y)
            </h2>
            <MicroAyuda termino="ols" />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {PRESETS_CORRELACION.map((pr, idx) => {
              const activo = ejeXId === pr.x && ejeYId === pr.y;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => aplicarPreset(pr.x, pr.y)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors active:scale-95 cursor-pointer ${
                    activo
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-white'
                  }`}
                >
                  {pr.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* FILA COMPACTA: SELECTOR X + SELECTOR Y + CORRELACIÓN OLS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-3.5 items-stretch">
          
          <div className="lg:col-span-4 bg-slate-50 px-3 py-2.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-1.5">
            <label htmlFor="select-eje-x" className="text-[11px] font-black uppercase tracking-wider text-blue-700 truncate">
              Eje X · Media: {formatearValorVariable(mediaXActual, metaEjeX.unidad)}
            </label>
            <select
              id="select-eje-x"
              value={ejeXId}
              onChange={(e) => cambiarEjeX(e.target.value)}
              className="w-full min-h-[36px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-black text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            >
              {GRUPOS_VARIABLES_META.map(g => (
                <optgroup key={g.id} label={g.label}>
                  {CATALOGO_VARIABLES_CRUDAS.filter(v => v.grupo === g.id).map(v => (
                    <option key={v.id} value={v.id}>{v.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 leading-snug">{metaEjeX.descripcion}</p>
          </div>

          <div className="lg:col-span-4 bg-slate-50 px-3 py-2.5 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-1.5">
            <label htmlFor="select-eje-y" className="text-[11px] font-black uppercase tracking-wider text-emerald-700 truncate">
              Eje Y · Media: {formatearValorVariable(mediaYActual, metaEjeY.unidad)}
            </label>
            <select
              id="select-eje-y"
              value={ejeYId}
              onChange={(e) => cambiarEjeY(e.target.value)}
              className="w-full min-h-[36px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-black text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 cursor-pointer"
            >
              {GRUPOS_VARIABLES_META.map(g => (
                <optgroup key={g.id} label={g.label}>
                  {CATALOGO_VARIABLES_CRUDAS.filter(v => v.grupo === g.id).map(v => (
                    <option key={v.id} value={v.id}>{v.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 leading-snug">{metaEjeY.descripcion}</p>
          </div>

          <div className="lg:col-span-4 bg-slate-900 text-white px-3.5 py-2.5 rounded-2xl border border-slate-800 flex flex-col justify-between shadow-sm min-w-0 min-h-[104px]">
            {loading ? (
              <div className="space-y-2 py-1 animate-pulse" aria-busy="true">
                <div className="h-4 w-40 bg-slate-700 rounded" />
                <div className="h-3 w-full bg-slate-800 rounded" />
                <div className="h-3 w-3/4 bg-slate-800 rounded" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="text-xs font-black text-slate-300">
                      Relación (r):
                    </span>
                    <strong className={`text-xl font-black leading-none tabular-nums ${
                      regresionOLS.r >= 0.25 ? 'text-emerald-400' : regresionOLS.r <= -0.25 ? 'text-amber-300' : 'text-sky-300'
                    }`}>
                      {rFormateado}
                    </strong>
                    <span className="text-[11px] font-bold text-slate-300">
                      (explica {regresionOLS.r2Pct}%)
                    </span>
                    <MicroAyuda termino="pearson" tone="dark" />
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-black border whitespace-nowrap ${etiquetaFuerzaCorrelacion.clase}`}>
                    {etiquetaFuerzaCorrelacion.texto}
                  </span>
                </div>

                <div className="text-[11px] text-slate-200 font-semibold pt-1.5 mt-1.5 border-t border-slate-800 leading-snug">
                  <span>{textoPendienteOLS}.</span>
                </div>
              </>
            )}
          </div>

        </div>

        {/* CUERPO PRINCIPAL: SCATTER PLOT + RADAR DE CORRELACIONES */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          
          <div className="lg:col-span-8 flex flex-col justify-between bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs min-w-0 overflow-hidden">
            
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100 text-[10.5px]">
              <div className="flex flex-wrap items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-blue-600 mr-0.5" aria-hidden="true" />
                {([
                  { id: 'todos' as FiltroCuadrante, icon: null, label: `Todos (${filasUniversoPlano.length})` },
                  { id: 'q1_sup_izq' as FiltroCuadrante, icon: ArrowUpLeft, label: `X- Y+ (${conteoCuadrantes.q1})` },
                  { id: 'q2_sup_der' as FiltroCuadrante, icon: ArrowUpRight, label: `X+ Y+ (${conteoCuadrantes.q2})` },
                  { id: 'q3_inf_izq' as FiltroCuadrante, icon: ArrowDownLeft, label: `X- Y- (${conteoCuadrantes.q3})` },
                  { id: 'q4_inf_der' as FiltroCuadrante, icon: ArrowDownRight, label: `X+ Y- (${conteoCuadrantes.q4})` }
                ]).map(qItem => {
                  const act = filtroCuadrante === qItem.id;
                  const Icono = qItem.icon;
                  return (
                    <button
                      key={qItem.id}
                      type="button"
                      onClick={() => setFiltroCuadrante(qItem.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold border transition-colors active:scale-95 cursor-pointer ${
                        act
                          ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {Icono && <Icono className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{qItem.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                <Crosshair className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Resaltar una carrera en el gráfico"
                  value={carreraDestacadaCve}
                  onChange={(e) => setCarreraDestacadaCve(e.target.value)}
                  className="bg-transparent min-h-[36px] py-1.5 text-[11px] font-bold text-slate-800 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 max-w-[175px] cursor-pointer"
                >
                  <option value="">Resaltar carrera en plano…</option>
                  {carrerasOrdenAlfabetico.map(c => (
                    <option key={c.cve_carrera} value={c.cve_carrera}>{c.nombre_carrera}</option>
                  ))}
                </select>
                {carreraDestacadaCve && (
                  <button
                    type="button"
                    onClick={() => setCarreraDestacadaCve('')}
                    aria-label="Quitar resaltado"
                    className="p-0.5 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="h-[315px] md:h-[340px] min-h-[315px] w-full min-w-0 overflow-hidden">
              {!loading && filasPlanoVisibles.length > 0 ? (
                <LaboratorioScatterChart
                  filasPlanoVisibles={filasPlanoVisibles}
                  ejeXId={ejeXId}
                  ejeYId={ejeYId}
                  metaEjeX={{ id: metaEjeX.id, corto: metaEjeX.corto, unidad: metaEjeX.unidad }}
                  metaEjeY={{ id: metaEjeY.id, corto: metaEjeY.corto, unidad: metaEjeY.unidad }}
                  dominioX={dominioX}
                  ticksX={ticksX}
                  dominioY={dominioY}
                  ticksY={ticksY}
                  mediaXActual={mediaXActual}
                  mediaYActual={mediaYActual}
                  puntosLineaOLS={puntosLineaOLS}
                  mapaEtiquetasPlano={mapaEtiquetasPlano}
                  carreraTocadaCve={carreraTocadaCve}
                  carreraDestacadaCve={carreraDestacadaCve}
                  onToggleCarreraTocada={(cve) => setCarreraTocadaCve(prev => (prev === cve ? null : cve))}
                  formatearTick={formatearTickEje}
                  formatearValor={formatearValorVariable}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-600 font-bold animate-pulse bg-slate-50 rounded-xl">
                  {loading ? 'Cargando datos del laboratorio…' : 'Sin carreras en este cuadrante o filtro'}
                </div>
              )}
            </div>

            {filaTocadaObj && (
              <div className="mt-2 p-3 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                      {filaTocadaObj.cve_carrera}
                    </span>
                    <strong className="font-black text-slate-900">{filaTocadaObj.nombre_carrera}</strong>
                    <span className="text-[11px] font-black text-blue-800">
                      Calificación: {filaTocadaObj.score_dataroi}/100
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-700">
                    <span>
                      {metaEjeX.corto}: <strong className="text-slate-950">{formatearValorVariable(typeof filaTocadaObj[ejeXId] === 'number' ? filaTocadaObj[ejeXId] : null, metaEjeX.unidad)}</strong>{' '}
                      <span className="text-slate-600">({formatearDiferencialMedia(Number(filaTocadaObj[ejeXId] || 0) - mediaXActual, metaEjeX.unidad)} vs. media)</span>
                    </span>
                    <span>
                      {metaEjeY.corto}: <strong className="text-slate-950">{formatearValorVariable(typeof filaTocadaObj[ejeYId] === 'number' ? filaTocadaObj[ejeYId] : null, metaEjeY.unidad)}</strong>{' '}
                      <span className="text-slate-600">({formatearDiferencialMedia(Number(filaTocadaObj[ejeYId] || 0) - mediaYActual, metaEjeY.unidad)} vs. media)</span>
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/carrera/${filaTocadaObj.cve_carrera}?region=${regionActiva}&genero=${queryGeneroParam}`}
                    className="px-3 py-1.5 min-h-[32px] rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs inline-flex items-center gap-1"
                  >
                    Abrir ficha completa <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    aria-label="Cerrar tarjeta de carrera"
                    onClick={() => {
                      setCarreraTocadaCve(null);
                      setCarreraDestacadaCve('');
                    }}
                    className="p-1.5 min-h-[32px] min-w-[32px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-1.5 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" /> Grado A
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Grado B
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Grado C
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full border-2 border-slate-500 inline-block" /> Tamaño = Personas en el mercado laboral
                </span>
              </div>
              <span className="font-semibold text-slate-700">
                <span className="inline-block w-4 border-t-2 border-dashed border-slate-900 align-middle mr-1" />
                Línea de tendencia · Ejes: {metaEjeX.corto} (X) vs {metaEjeY.corto} (Y)
              </span>
            </div>

            <p className="mt-2 px-3 py-1.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-semibold text-amber-900">
              Correlación entre promedios de carrera ≠ causalidad individual (evita falacia ecológica).
            </p>
          </div>

          <div className="lg:col-span-4 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 flex flex-col justify-between min-h-[280px]">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 flex items-center gap-1">
                  <Crosshair className="w-3 h-3" aria-hidden="true" /> Radar de correlaciones
                </span>
                <span className="text-[11px] font-bold text-slate-600">Clic = cargar Eje X</span>
              </div>
              <h3 className="text-xs md:text-sm font-black text-slate-900 leading-tight mb-2.5">
                Asociaciones más fuertes con {metaEjeY.corto}
              </h3>

              <div className="mb-2.5">
                <span className="text-[11px] font-extrabold text-emerald-700 flex items-center gap-1 mb-1">
                  <TrendingUp className="w-3 h-3" aria-hidden="true" /> Mayor asociación positiva (+r)
                </span>
                <div className="space-y-1">
                  {radarCorrelacionesContraY.positivas.length > 0 ? (
                    radarCorrelacionesContraY.positivas.map(item => {
                      const act = ejeXId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => cambiarEjeX(item.id)}
                          className={`w-full text-left px-2.5 py-1.5 min-h-[36px] rounded-xl border transition-colors active:scale-98 cursor-pointer ${
                            act
                              ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                              : 'bg-white text-slate-800 border-slate-200/80 hover:border-emerald-500'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11.5px] mb-1">
                            <span className="font-bold truncate pr-2">{item.corto}</span>
                            <strong className={`font-black text-[11px] shrink-0 ${act ? 'text-white' : 'text-emerald-700'}`}>
                              r = +{item.r.toFixed(2)}
                            </strong>
                          </div>
                          <div className={`w-full h-1 rounded-full overflow-hidden ${act ? 'bg-emerald-800' : 'bg-slate-100'}`}>
                            <div
                              className={`h-full rounded-full ${act ? 'bg-white' : 'bg-emerald-500'}`}
                              style={{ width: `${Math.min(100, Math.abs(item.r) * 100)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <p className="text-[11px] text-slate-600 italic">Sin correlaciones positivas fuertes.</p>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-extrabold text-amber-800 flex items-center gap-1 mb-1">
                  <TrendingDown className="w-3 h-3" aria-hidden="true" /> Mayor asociación inversa (-r)
                </span>
                <div className="space-y-1">
                  {radarCorrelacionesContraY.negativas.length > 0 ? (
                    radarCorrelacionesContraY.negativas.map(item => {
                      const act = ejeXId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => cambiarEjeX(item.id)}
                          className={`w-full text-left px-2.5 py-1.5 min-h-[36px] rounded-xl border transition-colors active:scale-98 cursor-pointer ${
                            act
                              ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                              : 'bg-white text-slate-800 border-slate-200/80 hover:border-amber-400'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11.5px] mb-1">
                            <span className="font-bold truncate pr-2">{item.corto}</span>
                            <strong className={`font-black text-[11px] shrink-0 ${act ? 'text-white' : 'text-amber-700'}`}>
                              r = {item.r.toFixed(2)}
                            </strong>
                          </div>
                          <div className={`w-full h-1 rounded-full overflow-hidden ${act ? 'bg-amber-800' : 'bg-slate-100'}`}>
                            <div
                              className={`h-full rounded-full ${act ? 'bg-white' : 'bg-amber-500'}`}
                              style={{ width: `${Math.min(100, Math.abs(item.r) * 100)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <p className="text-[11px] text-slate-600 italic">Sin correlaciones inversas fuertes.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-slate-200/80 text-[10px] text-slate-500">
              Universo: <strong>{filasUniversoPlano.length} carreras</strong> en {regionLabelCorto} ({etiquetaGeneroCorto}).
            </div>
          </div>

        </div>
      </div>

      {/* MÓDULO 2: EXPLORADOR DE RANKING PURO POR VARIABLE INDIVIDUAL + CINTA DE PERCENTILES */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 block mb-0.5">
              Ranking por variable · Las 10 más altas y catálogo completo
            </span>
            <h2 className="text-lg md:text-xl font-black text-slate-900">
              Clasificación directa por: {metaVarRanking.nombre}
            </h2>
            <p className="text-xs text-slate-500">
              {metaVarRanking.descripcion}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 w-full lg:w-auto">
            <div className="relative w-full sm:w-64 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filtrar tabla por carrera, oficio o clave"
                value={busquedaTabla}
                onChange={(e) => setBusquedaTabla(e.target.value)}
                placeholder="Filtrar tabla (ej. médico, sistemas, 061300)…"
                className="w-full min-h-[36px] pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 placeholder-slate-500 text-xs font-bold text-slate-800 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
            </div>

            <select
              aria-label="Seleccionar variable cruda para ordenar el ranking"
              value={varRankingId}
              onChange={(e) => {
                const nuevaId = e.target.value;
                setVarRankingId(nuevaId);
                const meta = CATALOGO_VARIABLES_CRUDAS.find(v => v.id === nuevaId);
                if (meta) setOrdenDesc(meta.mejorAlto);
              }}
              className="w-full sm:w-auto max-w-full min-w-0 min-h-[36px] bg-slate-900 text-white rounded-xl px-3.5 py-2 text-xs font-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {GRUPOS_VARIABLES_META.map(g => (
                <optgroup key={g.id} label={g.label}>
                  {CATALOGO_VARIABLES_CRUDAS.filter(v => v.grupo === g.id).map(v => (
                    <option key={v.id} value={v.id}>{v.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOrdenDesc(prev => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-800 border border-slate-200 active:scale-95 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              {ordenDesc ? 'Mayor a menor' : 'Menor a mayor'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5 text-xs min-h-[96px]">
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
              10% más bajo (P10)
            </span>
            <strong className="text-base font-black text-slate-800 mt-0.5 block">
              {formatearValorVariable(estadisticosTabla.p10, metaVarRanking.unidad)}
            </strong>
            <span className="text-[11px] text-slate-600">Mín: {formatearValorVariable(estadisticosTabla.min, metaVarRanking.unidad)}</span>
          </div>

          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
              Mediana (P50 · carrera típica)
            </span>
            <strong className="text-base font-black text-slate-900 mt-0.5 block">
              {formatearValorVariable(estadisticosTabla.p50, metaVarRanking.unidad)}
            </strong>
            <span className="text-[11px] text-slate-600">Mitad exacta de la distribución</span>
          </div>

          <div className="bg-blue-50/60 p-3 rounded-2xl border border-blue-200/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
              Media ponderada regional
            </span>
            <strong className="text-base font-black text-blue-700 mt-0.5 block">
              {formatearValorVariable(mediaVariables[varRankingId] ?? 0, metaVarRanking.unidad)}
            </strong>
            <span className="text-[11px] text-blue-700">Ponderada por volumen laboral</span>
          </div>

          <div className="bg-emerald-50/60 p-3 rounded-2xl border border-emerald-200/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
              10% más alto (P90)
            </span>
            <strong className="text-base font-black text-emerald-700 mt-0.5 block">
              {formatearValorVariable(estadisticosTabla.p90, metaVarRanking.unidad)}
            </strong>
            <span className="text-[11px] text-emerald-800">Máx: {formatearValorVariable(estadisticosTabla.max, metaVarRanking.unidad)}</span>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-indigo-50/50 p-3 rounded-2xl border border-indigo-200/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 block">
              Media pond. STEM vs. otras
            </span>
            <strong className="text-xs font-black text-indigo-900 mt-1 block">
              STEM: {formatearValorVariable(estadisticosTabla.mediaStem, metaVarRanking.unidad)}
            </strong>
            <span className="text-[11px] font-semibold text-indigo-700 block mt-0.5">
              Otras: {formatearValorVariable(estadisticosTabla.mediaNoStem, metaVarRanking.unidad)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 min-h-[560px]">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-3 px-3.5 font-black w-14">#</th>
                <th className="py-3 px-4 font-black">Licenciatura</th>
                <th className="py-3 px-4 font-black min-w-[240px]">
                  {metaVarRanking.corto} (Media: {formatearValorVariable(mediaVariables[varRankingId] ?? 0, metaVarRanking.unidad)})
                </th>
                <th className="py-3 px-3.5 font-black text-right">{colSecundaria1.label}</th>
                <th className="py-3 px-3.5 font-black text-right">{colSecundaria2.label}</th>
                <th className="py-3 px-3.5 font-black text-center">Calificación DataROI</th>
                <th className="py-3 px-3.5 font-black text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading && filasTablaVisibles.length === 0 ? (
                Array.from({ length: 8 }).map((_, skIdx) => (
                  <tr key={skIdx} className="animate-pulse">
                    <td className="py-4 px-3.5"><div className="h-3.5 w-6 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-48 bg-slate-200 rounded mb-1.5" /><div className="h-3 w-32 bg-slate-100 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-3.5 w-full bg-slate-200 rounded mb-1.5" /><div className="h-2 w-full bg-slate-100 rounded" /></td>
                    <td className="py-4 px-3.5"><div className="h-4 w-16 bg-slate-200 rounded ml-auto" /></td>
                    <td className="py-4 px-3.5"><div className="h-4 w-14 bg-slate-200 rounded ml-auto" /></td>
                    <td className="py-4 px-3.5"><div className="h-6 w-20 bg-slate-200 rounded mx-auto" /></td>
                    <td className="py-4 px-3.5"><div className="h-7 w-24 bg-slate-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filasTablaVisibles.map((f, idx) => {
                const tieneDatoVar = esFinito(f[varRankingId]);
                const valorActual = tieneDatoVar ? Number(f[varRankingId]) : 0;
                const mediaRef = Number(mediaVariables[varRankingId] || 0);
                const diffMedia = valorActual - mediaRef;
                const pctBarra = tieneDatoVar ? Math.max(8, Math.min(100, (Math.abs(valorActual) / maxValorVariableRanking) * 100)) : 0;

                const esFavorable = metaVarRanking.mejorAlto ? valorActual >= mediaRef : valorActual <= mediaRef;
                const sem = obtenerSemaforoScoreDataROI(f.score_dataroi);

                const idxVersus = cvesVersus.indexOf(f.cve_carrera);
                const enComparador = idxVersus !== -1;
                const topeComp = !enComparador && cvesVersus.length >= 3;
                const slotEstilo = enComparador ? COLORES_SLOTS_VERSUS[idxVersus] || COLORES_SLOTS_VERSUS[0] : null;

                return (
                  <tr key={f.cve_carrera} className="even:bg-slate-50/60 hover:bg-blue-50/40 transition-colors">
                    <td className="py-3 px-3.5 font-black text-slate-700">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {f.cve_carrera}
                        </span>
                        <Link
                          href={`/carrera/${f.cve_carrera}?region=${regionActiva}&genero=${queryGeneroParam}`}
                          className="font-black text-slate-900 hover:text-blue-600 transition-colors"
                        >
                          {f.nombre_carrera}
                        </Link>
                      </div>
                      <span className="text-[11px] text-slate-600 block mt-0.5">
                        Muestra: {f.n_encuestados.toLocaleString('es-MX')} enc. · En mercado: {f.pea_activa.toLocaleString('es-MX')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {tieneDatoVar ? (
                        <>
                          <div className="flex items-center justify-between mb-1">
                            <strong className="text-sm font-black text-slate-900">
                              {formatearValorVariable(valorActual, metaVarRanking.unidad)}
                            </strong>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                              esFavorable ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                            }`}>
                              {formatearDiferencialMedia(diffMedia, metaVarRanking.unidad)} vs. media
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                            <div
                              className={`h-full rounded-full ${
                                esFavorable
                                  ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
                                  : 'bg-gradient-to-r from-amber-500 to-orange-400'
                              }`}
                              style={{ width: `${pctBarra}%` }}
                            />
                          </div>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-slate-500 italic">Sin registro en esta celda</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-right font-black text-slate-800 whitespace-nowrap">
                      {formatearValorVariable(Number(f[colSecundaria1.id] || 0), colSecundaria1.unidad)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-bold text-blue-600 whitespace-nowrap">
                      {formatearValorVariable(Number(f[colSecundaria2.id] || 0), colSecundaria2.unidad)}
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-black text-xs border ${sem.bgBadgeClass}`}>
                        {f.score_dataroi} · Grado {sem.grado}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={topeComp}
                          onClick={() => handleToggleComparar(f.cve_carrera)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition-colors active:scale-95 ${
                            enComparador && slotEstilo
                              ? `${slotEstilo.btnClass} cursor-pointer`
                              : topeComp
                                ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-500 hover:text-blue-600 cursor-pointer'
                          }`}
                        >
                          {enComparador ? `${slotEstilo?.simbolo || '●'} Versus #${idxVersus + 1}` : '+ Comparar'}
                        </button>
                        <Link
                          href={`/carrera/${f.cve_carrera}?region=${regionActiva}&genero=${queryGeneroParam}`}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 text-slate-600 hover:text-white transition-colors"
                          title="Abrir ficha completa de la carrera"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filasTablaFiltradasYOrdenadas.length > 12 && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setMostrarTodasTabla(prev => !prev)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition-colors active:scale-95 cursor-pointer"
            >
              {mostrarTodasTabla ? (
                <>
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  Contraer a las 12 principales
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  Ver las {filasTablaFiltradasYOrdenadas.length} carreras completas en la tabla
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <footer className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-[11px] text-slate-600 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <strong className="text-slate-700 font-extrabold">Nota metodológica {metaPipeline.version || DATAROI_VERSION_ACTUAL} ({metaPipeline.etiqueta_corte}):</strong>{' '}
          Muestra ENOE del INEGI para personas con licenciatura terminada, jornada regular de al menos 24 horas semanales y piso salarial depurado de $2,500 MXN constantes ({metaPipeline.etiqueta_pesos_base}, corte {metaPipeline.etiqueta_corte}). Ventana analítica: {ventanas.cierreTexto}. <strong>Formalidad oficial INEGI</strong> sigue el criterio oficial del instituto que incluye subordinados con prestaciones e independientes registrados. <strong>Trabajo desde casa</strong> mide labor observada en domicilio. <strong>Admisión, titulación y matrícula pública</strong> provienen de ANUIES. El índice de <strong>Riesgo frente a IA en México</strong> y el <strong>Índice de carga de gastos ({ANIO_ESTUDIO_COSTOS})</strong> están calibrados para el contexto mexicano. Las correlaciones omiten pares sin dato.
        </div>
        <Link href="/metodologia" className="shrink-0 font-black text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap">
          Leer metodología completa
        </Link>
      </footer>

    </div>
  );
}
