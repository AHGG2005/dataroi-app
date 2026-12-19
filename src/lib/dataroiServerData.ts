import { cacheLife, cacheTag } from 'next/cache';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  REGIONES_ORDEN,
  PREPA_FALLBACK_EMERGENCIA,
  DATAROI_VERSION_ACTUAL,
  obtenerSemestresDefault,
  type CodigoGenero,
  type CodigoTendencia,
  type RegionClave,
  type DimCarreraRow,
  type BenchmarkPrepaRow,
  type SatelitePrepaRow,
  type SateliteCulturaRow,
  type PrediccionRoiRow,
  type MetaPipelineInfo,
  type BenchmarksPrepaMap,
  type VentanasTemporales,
  type PerfilEdadAnuiesRow,
  type CostoOcultoCarreraRow,
  cargarCatalogoCarreras,
  cargarMetaPipeline,
  cargarBenchmarksPrepaRows,
  cargarSatelitesPrepaRows,
  cargarPerfilEdadAnuiesRows,
  cargarCostosOcultosRows,
  descargarTodoPaginado,
  construirBenchmarksPrepaMap,
  calcularVentanasTemporales,
  calcularSueldoPonderado,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  calcularIndicadoresSatelite,
  obtenerCapExDinamico,
  calcularCostoOcultoROI,
  calcularAniosRetornoDinamico,
  esCeldaSateliteValida,
  normalizarRegion,
  padCve,
  numSeguro
} from '@/lib/dataroiEngine';
import {
  calcularScoreDataROIUniversal,
  formatearNombreCarreraEjecutivo,
  type ClavePilarDataROI,
  type ResultadoScoreDataROI
} from '@/lib/excelReportGenerator';
import type { CarreraDirectorioItem } from '@/components/DirectorioClient';
import {
  calcularRiesgoIaStatsNacional,
  type ConteoRegimenesIA,
  type RiesgoIaDistribucionItem,
  type RiesgoIaNacionalStats
} from '@/lib/riesgoIaBeeswarm';

export type { ConteoRegimenesIA, RiesgoIaDistribucionItem, RiesgoIaNacionalStats };

const COLS_SATELITES_CULTURA = [
  'cve_carrera',
  'region',
  'sexo',
  'n_encuestados_reales',
  'n_efectivo_kish',
  'volumen_muestra_nacional',
  'pct_micro',
  'pct_pyme',
  'pct_corp',
  'pct_gobierno',
  'pct_home_office',
  'pct_nepotismo',
  'pct_pluriempleo',
  'pct_medio_tiempo',
  'pct_desarraigo',
  'pct_contrato',
  'pct_sindicato',
  'pct_aguinaldo',
  'pct_afore',
  'pct_sgmm',
  'pct_materno',
  'pct_formalidad_inegi',
  'indice_privilegio',
  'hrs_doble_jornada_hombres',
  'hrs_doble_jornada_mujeres',
  'brecha_genero_hogar_hrs',
  'riesgo_ia_score',
  'tipo_exposicion_ia'
].join(', ');

const COLS_PREDICCIONES_REALES = [
  'cve_carrera',
  'cve_ent',
  'anio',
  'sexo',
  'is_stem',
  'poblacion_activa_total',
  'desempleados_reales',
  'sueldo_promedio_mensual',
  'indice_saturacion_pct'
].join(', ');

/**
 * Instancia un cliente de Supabase de solo lectura usando exclusivamente la anon key pública.
 * Principio de mínimo privilegio: nunca usa SUPABASE_SERVICE_ROLE_KEY en endpoints de lectura.
 */
function crearSupabaseSoloLectura(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Faltan variables de Supabase de solo lectura (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    );
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export interface BenchmarkSateliteItem {
  pct_contrato: number;
  pct_aguinaldo: number;
  pct_afore: number;
  pct_materno: number;
  pct_sindicato: number;
  pct_sgmm: number;
  pct_formalidad_inegi: number;
  pct_home_office: number;
  pct_medio_tiempo: number;
  pct_pluriempleo: number;
  pct_desarraigo: number;
  pct_nepotismo: number;
  indice_privilegio: number;
  pct_micro: number;
  pct_pyme: number;
  pct_corp: number;
  pct_gobierno: number;
  hrs_hogar: number;
  riesgo_ia_score: number;
}

export const BENCHMARK_VACIO: BenchmarkSateliteItem = {
  pct_contrato: 65,
  pct_aguinaldo: 63,
  pct_afore: 55,
  pct_materno: 23,
  pct_sindicato: 15,
  pct_sgmm: 8,
  pct_formalidad_inegi: 73.0,
  pct_home_office: 2.6,
  pct_medio_tiempo: 14,
  pct_pluriempleo: 5.5,
  pct_desarraigo: 2.7,
  pct_nepotismo: 48.3,
  indice_privilegio: 2.8,
  pct_micro: 28,
  pct_pyme: 30,
  pct_corp: 12,
  pct_gobierno: 19,
  hrs_hogar: 12.4,
  riesgo_ia_score: 45
};

export interface MediaMercadoRegionItem {
  sueldoLicMedio: number;
  desempleoMedio: number;
  saturacionMedia: number;
  meritocraciaMedia: number;
  futuroMedia: number;
  pilaresMedios: ResultadoScoreDataROI['pilares'];
}

export interface RangosDinamicosSatelites {
  estrato: { min: number; max: number };
  nepotismo: { min: number; max: number };
  pluriempleo: { min: number; max: number };
  desarraigo: { min: number; max: number };
  hrsHogar: { min: number; max: number };
  homeOfficeMax: number;
  medioTiempoMax: number;
}

export type LugaresRankingCarreraCell = {
  scoreDataROI?: string;
  calidadOIT: string;
  formalidad: string;
  pct_pyme: string;
  pct_micro: string;
  pct_corp: string;
  pct_gobierno: string;
  pct_contrato: string;
  pct_aguinaldo: string;
  pct_afore: string;
  pct_materno: string;
  pct_sindicato: string;
  pct_sgmm: string;
  indice_privilegio: string;
  pct_nepotismo: string;
  pct_pluriempleo: string;
  pct_desarraigo: string;
  hrs_hogar: string;
  pct_home_office: string;
  pct_medio_tiempo: string;
  riesgo_ia_score: string;
};

export interface RankingScoreCell {
  posicion: number;
  total: number;
}

export interface DescubridorPerfilCelda {
  sueldo: number;
  tend: CodigoTendencia;
  cambio: number;
  desemp: number;
  sat: number;
  vol: number;
  brecha: number;
  micro: number;
  pyme: number;
  corp: number;
  gob: number;
  ho: number;
  nep: number;
  sind: number;
  sgmm: number;
  mat: number;
  priv: number;
  ia: number;
  oit: number;
  form: number;
  merito: number;
  unico: number;
  arr: number;
}

export interface DescubridorMediaRegionalItem {
  sueldo_lic: number;
  formalidad_lic: number;
  estrato_medio: number;
  nepotismo_medio: number;
}

export type DescubridorMediasRegionales = Record<RegionClave, Record<CodigoGenero, DescubridorMediaRegionalItem>>;

export interface DescubridorCarreraItem {
  cve_carrera: string;
  nombre_carrera: string;
  nombre_oficial_inegi: string;
  semestres_default: number;
  capex_mxn: number | null;
  costo_operativo_estandar_mxn: number | null;
  tendencia_codigo: CodigoTendencia;
  cambio_real_pct: number;
  perfiles: Record<string, Record<number, DescubridorPerfilCelda>>;
}

export interface NavbarResumenPayload {
  catalogo: DimCarreraRow[];
  totalCertificadas: number;
  certificadasCves: string[];
  metaPipeline: MetaPipelineInfo;
  prepaRows: BenchmarkPrepaRow[];
  satPrepaRows: SatelitePrepaRow[];
  mediasSatPorRegSexo: Record<string, { estrato: number; nepotismo: number }>;
}

export interface LaboratorioFilaItem {
  [key: string]: string | number | boolean | null;
  cve_carrera: string;
  nombre_carrera: string;
  nombre_oficial: string;
  is_stem: boolean;
  n_encuestados: number;
  pea_activa: number;
  score_dataroi: number;
  sueldo_mensual: number;
  sueldo_joven_22_29: number | null;
  prima_prepa_pct: number;
  calidad_oit_pct: number;
  formalidad_pct: number;
  tasa_desempleo: number;
  saturacion_pct: number;
  tasa_admision_pct: number | null;
  tasa_titulacion_pct: number | null;
  pct_matricula_publica: number | null;
  riesgo_ia_score: number;
  blindaje_ia_pct: number;
  indice_privilegio: number;
  pct_nepotismo: number;
  pct_contrato: number;
  pct_aguinaldo: number;
  pct_afore: number;
  pct_sgmm: number;
  pct_sindicato: number;
  pct_materno: number;
  pct_corp: number;
  pct_pyme: number;
  pct_micro: number;
  pct_gobierno: number;
  pct_home_office: number;
  pct_pluriempleo: number;
  pct_desarraigo: number;
  hrs_hogar: number;
  indice_carga_oculta: number | null;
  costo_operativo_estandar_mxn: number | null;
}

export interface CarreraDetallePayload {
  carreraInfo: DimCarreraRow;
  metaPipeline: MetaPipelineInfo;
  prepaRows: BenchmarkPrepaRow[];
  satPrepaRows: SatelitePrepaRow[];
  ventanas: VentanasTemporales;
  satelitesCarrera: SateliteCulturaRow[];
  prediccionesCarrera: PrediccionRoiRow[];
  perfilEdadAnuiesCarrera: PerfilEdadAnuiesRow[];
  costoOculto: CostoOcultoCarreraRow | null;
  benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem>;
  mediasMercadoPorRegionPorSexo: Record<CodigoGenero, Record<RegionClave, MediaMercadoRegionItem>>;
  rangosDinamicosSatelites: RangosDinamicosSatelites;
  lugaresRankingPorRegSexo: Record<string, LugaresRankingCarreraCell>;
  rankingScorePorRegSexo?: Record<string, RankingScoreCell>;
  riesgoIaNacionalStats?: RiesgoIaNacionalStats;
  nubeMovilidadPorRegSexo?: Record<string, Array<[number, number]>>;
}

export interface CensoGeneroLaboratorio {
  pctMujeresReg: number;
  pctHombresReg: number;
  sueldoMedioHombres: number;
  sueldoMedioMujeres: number;
  brechaGeneroPct: number;
}

export interface LaboratorioPayload {
  region: RegionClave;
  sexo: CodigoGenero;
  metaPipeline: MetaPipelineInfo;
  ventanas: VentanasTemporales;
  filasActivas: LaboratorioFilaItem[];
  mediaVariables: Record<string, number>;
  censoGeneroPorStem: {
    all: CensoGeneroLaboratorio;
    stem: CensoGeneroLaboratorio;
  };
}

// ============================================================================
// 1. LOADERS BASE PARTICIONADOS (< 2 MB cada entrada en caché)
// ============================================================================

export async function getCatalogoYMetaCacheado(): Promise<{
  carreras: DimCarreraRow[];
  metaPipeline: MetaPipelineInfo;
  prepaRows: BenchmarkPrepaRow[];
  satPrepaRows: SatelitePrepaRow[];
}> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const client = crearSupabaseSoloLectura();
  const opts = { lanzarEnError: true };
  const [carreras, metaPipeline, prepaRows, satPrepaRows] = await Promise.all([
    cargarCatalogoCarreras(client, opts),
    cargarMetaPipeline(client, opts),
    cargarBenchmarksPrepaRows(client, opts),
    cargarSatelitesPrepaRows(client, opts)
  ]);

  if (!carreras || carreras.length === 0) {
    throw new Error('dim_carreras devolvió 0 filas; se aborta para no envenenar caché.');
  }
  if (!prepaRows || prepaRows.length === 0) {
    throw new Error('benchmarks_prepa devolvió 0 filas; se aborta para no envenenar caché.');
  }
  if (!satPrepaRows || satPrepaRows.length === 0) {
    throw new Error('satelites_prepa devolvió 0 filas; se aborta para no envenenar caché.');
  }

  return { carreras, metaPipeline, prepaRows, satPrepaRows };
}

export async function getSatelitesTodosCacheado(): Promise<SateliteCulturaRow[]> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const client = crearSupabaseSoloLectura();
  const rows = await descargarTodoPaginado<SateliteCulturaRow>(
    () =>
      client
        .from('satelites_cultura')
        .select(COLS_SATELITES_CULTURA)
        .order('cve_carrera', { ascending: true })
        .order('region', { ascending: true })
        .order('sexo', { ascending: true }),
    1000,
    { lanzarEnError: true }
  );

  if (!rows || rows.length === 0) {
    throw new Error('satelites_cultura devolvió 0 filas; se aborta para no envenenar caché.');
  }

  return rows.map(r => ({
    ...r,
    cve_carrera: padCve(r.cve_carrera),
    region: normalizarRegion(r.region),
    sexo: Number(r.sexo ?? 0)
  }));
}

async function getPrediccionesRealesPorRegionCacheado(region: RegionClave): Promise<PrediccionRoiRow[]> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const client = crearSupabaseSoloLectura();
  const rows = await descargarTodoPaginado<PrediccionRoiRow>(
    () => {
      const base = client
        .from('predicciones_roi')
        .select(COLS_PREDICCIONES_REALES)
        .eq('tipo_dato', 'Real');
      const filtrada =
        region === 'nacional'
          ? base.in('cve_ent', ['nacional', '0', '00']).order('cve_ent', { ascending: true })
          : base.eq('cve_ent', region);
      return filtrada
        .order('cve_carrera', { ascending: true })
        .order('sexo', { ascending: true })
        .order('anio', { ascending: true });
    },
    1000,
    { lanzarEnError: true }
  );

  if (!rows || rows.length === 0) {
    throw new Error(`predicciones_roi (${region}) devolvió 0 filas; se aborta para no envenenar caché.`);
  }

  return rows.map(row => ({
    ...row,
    cve_carrera: padCve(row.cve_carrera),
    cve_ent: normalizarRegion(row.cve_ent),
    sexo: Number(row.sexo ?? 0),
    anio: Number(row.anio)
  }));
}

export async function getPrediccionesRealesTodasCacheado(): Promise<PrediccionRoiRow[]> {
  const particiones = await Promise.all(
    REGIONES_ORDEN.map(region => getPrediccionesRealesPorRegionCacheado(region))
  );
  const combinadas = particiones.flat();
  if (combinadas.length === 0) {
    throw new Error('predicciones_roi devolvió 0 filas al recomponer particiones regionales.');
  }
  return combinadas;
}

export async function getPerfilEdadAnuiesTodosCacheado(): Promise<PerfilEdadAnuiesRow[]> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const client = crearSupabaseSoloLectura();
  const rows = await cargarPerfilEdadAnuiesRows(client, { lanzarEnError: true });

  if (!rows || rows.length === 0) {
    throw new Error('perfil_edad_anuies devolvió 0 filas; se aborta para no envenenar caché.');
  }

  return rows.map(row => ({
    ...row,
    cve_carrera: padCve(row.cve_carrera),
    region: normalizarRegion(row.region),
    sexo: Number(row.sexo ?? 0)
  }));
}

export async function getCostosOcultosTodosCacheado(): Promise<CostoOcultoCarreraRow[]> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const client = crearSupabaseSoloLectura();
  const rows = await cargarCostosOcultosRows(client, { lanzarEnError: true });

  if (!rows || rows.length === 0) {
    throw new Error('costos_ocultos_carrera devolvió 0 filas; se aborta para no envenenar caché.');
  }

  return rows.map(row => ({
    ...row,
    cve_carrera: padCve(row.cve_carrera)
  }));
}

// ============================================================================
// 2. HELPERS PUROS COMPARTIDOS DE ESTADÍSTICA Y RANKING
// ============================================================================

function obtenerSectorLider(sat: SateliteCulturaRow): string {
  const sectores = [
    { label: 'PYME', val: Number(sat?.pct_pyme || 0) },
    { label: 'Independiente / Micro', val: Number(sat?.pct_micro || 0) },
    { label: 'Gran Corporativo', val: Number(sat?.pct_corp || 0) },
    { label: 'Gobierno', val: Number(sat?.pct_gobierno || 0) }
  ].sort((a, b) => b.val - a.val);
  return `${sectores[0].val.toFixed(1)}% ${sectores[0].label}`;
}

function auditarCohorteNacional(filasReales: PrediccionRoiRow[], minAniosRequeridos: number): boolean {
  const filasValidas = filasReales.filter(r => numSeguro(r.sueldo_promedio_mensual, 0) > 0);
  const aniosUnicos = new Set(filasValidas.map(r => Number(r.anio)));
  if (aniosUnicos.size < minAniosRequeridos) return false;

  const pops = filasValidas.map(r => numSeguro(r.poblacion_activa_total, 0));
  if (pops.length === 0 || Math.max(...pops) < 3000) return false;

  return true;
}

type CampoNumericoSatelite =
  | 'pct_contrato'
  | 'pct_aguinaldo'
  | 'pct_afore'
  | 'pct_materno'
  | 'pct_sindicato'
  | 'pct_sgmm'
  | 'pct_home_office'
  | 'pct_medio_tiempo'
  | 'pct_pluriempleo'
  | 'pct_desarraigo'
  | 'pct_nepotismo'
  | 'indice_privilegio'
  | 'pct_micro'
  | 'pct_pyme'
  | 'pct_corp'
  | 'pct_gobierno'
  | 'riesgo_ia_score';

function calcularBenchmarkDinamicoSatelites(
  todasFilas: SateliteCulturaRow[],
  reg: RegionClave,
  sx: CodigoGenero
): BenchmarkSateliteItem {
  const sub = todasFilas.filter(
    r => normalizarRegion(r.region) === reg && Number(r.sexo ?? 0) === sx && esCeldaSateliteValida(r, reg, sx)
  );
  const lote = sub.length > 0
    ? sub
    : todasFilas.filter(
        r => normalizarRegion(r.region) === 'nacional' && Number(r.sexo ?? 0) === 0 && esCeldaSateliteValida(r, 'nacional', 0)
      );

  if (lote.length === 0) return BENCHMARK_VACIO;

  const sumaPeso = lote.reduce((acc, r) => acc + Math.max(1, numSeguro(r.volumen_muestra_nacional, 1)), 0);
  const mediaPond = (campo: CampoNumericoSatelite, dec = 1) => {
    const prod = lote.reduce(
      (acc, r) => acc + numSeguro(r[campo], 0) * Math.max(1, numSeguro(r.volumen_muestra_nacional, 1)),
      0
    );
    return Number((prod / sumaPeso).toFixed(dec));
  };

  const sub0 = todasFilas.filter(
    r => normalizarRegion(r.region) === reg && Number(r.sexo ?? 0) === 0 && esCeldaSateliteValida(r, reg, 0)
  );
  const lote0 = sub0.length > 0 ? sub0 : lote;
  const peso0 = lote0.reduce((acc, r) => acc + Math.max(1, numSeguro(r.volumen_muestra_nacional, 1)), 0);
  const hMed =
    lote0.reduce((acc, r) => acc + numSeguro(r.hrs_doble_jornada_hombres, 0) * Math.max(1, numSeguro(r.volumen_muestra_nacional, 1)), 0) /
    peso0;
  const mMed =
    lote0.reduce((acc, r) => acc + numSeguro(r.hrs_doble_jornada_mujeres, 0) * Math.max(1, numSeguro(r.volumen_muestra_nacional, 1)), 0) /
    peso0;
  const hrsHogar =
    sx === 0 ? Number(((hMed + mMed) / 2).toFixed(1)) : sx === 1 ? Number(hMed.toFixed(1)) : Number(mMed.toFixed(1));

  const pctFormalidadInegiPond = Number(
    (
      lote.reduce((acc, r) => {
        const fFallback =
          numSeguro(r.pct_contrato, 65) * 0.45 +
          numSeguro(r.pct_aguinaldo, 63) * 0.30 +
          numSeguro(r.pct_afore, 55) * 0.25;
        const fVal =
          r.pct_formalidad_inegi != null && Number.isFinite(Number(r.pct_formalidad_inegi))
            ? Number(r.pct_formalidad_inegi)
            : fFallback;
        return acc + fVal * Math.max(1, numSeguro(r.volumen_muestra_nacional, 1));
      }, 0) / sumaPeso
    ).toFixed(1)
  );

  return {
    pct_contrato: mediaPond('pct_contrato', 1),
    pct_aguinaldo: mediaPond('pct_aguinaldo', 1),
    pct_afore: mediaPond('pct_afore', 1),
    pct_materno: mediaPond('pct_materno', 1),
    pct_sindicato: mediaPond('pct_sindicato', 1),
    pct_sgmm: mediaPond('pct_sgmm', 1),
    pct_formalidad_inegi: pctFormalidadInegiPond,
    pct_home_office: mediaPond('pct_home_office', 1),
    pct_medio_tiempo: mediaPond('pct_medio_tiempo', 1),
    pct_pluriempleo: mediaPond('pct_pluriempleo', 1),
    pct_desarraigo: mediaPond('pct_desarraigo', 1),
    pct_nepotismo: mediaPond('pct_nepotismo', 1),
    indice_privilegio: mediaPond('indice_privilegio', 2),
    pct_micro: mediaPond('pct_micro', 1),
    pct_pyme: mediaPond('pct_pyme', 1),
    pct_corp: mediaPond('pct_corp', 1),
    pct_gobierno: mediaPond('pct_gobierno', 1),
    hrs_hogar: hrsHogar,
    riesgo_ia_score: mediaPond('riesgo_ia_score', 1)
  };
}

function calcularMediasMercadoPorSexo(
  todasPredicciones: PrediccionRoiRow[],
  todosSatelites: SateliteCulturaRow[],
  ventanas: VentanasTemporales,
  benchmarksPrepa: BenchmarksPrepaMap,
  benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem>
): Record<CodigoGenero, Record<RegionClave, MediaMercadoRegionItem>> {
  const resultado = {} as Record<CodigoGenero, Record<RegionClave, MediaMercadoRegionItem>>;

  ([0, 1, 2] as CodigoGenero[]).forEach(codigoSexo => {
    const mediasReg = {} as Record<RegionClave, MediaMercadoRegionItem>;

    REGIONES_ORDEN.forEach(reg => {
      const filasRegSx = todasPredicciones.filter(r => r.cve_ent === reg && r.sexo === codigoSexo);
      const filasCierre = filasRegSx.filter(r => ventanas.aniosCierre.includes(r.anio) && r.sueldo_promedio_mensual > 0);
      const loteSal = filasCierre.length > 0 ? filasCierre : filasRegSx.filter(r => r.sueldo_promedio_mensual > 0);

      const pobSal = loteSal.reduce((a, r) => a + Math.max(1, numSeguro(r.poblacion_activa_total, 1)), 0);
      const sueldoLicMedio = pobSal > 0
        ? Math.round(
            loteSal.reduce((a, r) => a + numSeguro(r.sueldo_promedio_mensual, 0) * Math.max(1, numSeguro(r.poblacion_activa_total, 1)), 0) /
              pobSal
          )
        : 15500;

      const porCar: Record<string, { sw: number; w: number }> = {};
      loteSal.forEach(r => {
        const w = Math.max(1, numSeguro(r.poblacion_activa_total, 1));
        if (!porCar[r.cve_carrera]) porCar[r.cve_carrera] = { sw: 0, w: 0 };
        porCar[r.cve_carrera].sw += numSeguro(r.sueldo_promedio_mensual, 0) * w;
        porCar[r.cve_carrera].w += w;
      });

      const filasEmp = filasRegSx.filter(r => ventanas.aniosEmpleo.includes(r.anio));
      const loteEmp = filasEmp.length > 0 ? filasEmp : filasRegSx;
      const sumaPea = loteEmp.reduce((a, r) => a + numSeguro(r.poblacion_activa_total, 0), 0);
      const sumaDes = loteEmp.reduce((a, r) => a + numSeguro(r.desempleados_reales, 0), 0);
      const desempleoMedio = sumaPea > 0 ? Number(Math.max(0, (sumaDes / sumaPea) * 100).toFixed(1)) : 3.5;

      const filasUlt = filasRegSx.filter(r => r.anio === ventanas.anioMax && numSeguro(r.indice_saturacion_pct, 0) > 5);
      const pobSat = filasUlt.reduce((a, r) => a + Math.max(1, numSeguro(r.poblacion_activa_total, 1)), 0);
      const saturacionMedia = pobSat > 0
        ? Number(
            (
              filasUlt.reduce(
                (a, r) => a + numSeguro(r.indice_saturacion_pct, 100) * Math.max(1, numSeguro(r.poblacion_activa_total, 1)),
                0
              ) / pobSat
            ).toFixed(1)
          )
        : 100;

      const satsReg = todosSatelites.filter(
        s => normalizarRegion(s.region) === reg && Number(s.sexo ?? 0) === codigoSexo && esCeldaSateliteValida(s, reg, codigoSexo)
      );
      const benchSatR = benchmarksSatPorRegSexo[`${reg}_${codigoSexo}`] || BENCHMARK_VACIO;
      const prepaSueldoR = benchmarksPrepa[reg]?.sueldo_prepa[codigoSexo] || PREPA_FALLBACK_EMERGENCIA.sueldo_prepa[codigoSexo];

      const pilaresMedios: ResultadoScoreDataROI['pilares'] = {
        retornoSalarial: 55,
        empleabilidad: 62,
        calidadOIT: 62,
        meritocracia: 58,
        blindajeFuturo: 60,
        estabilidadVida: 74
      };

      if (satsReg.length > 0) {
        let sumW = 0;
        const acumPilares = {
          retornoSalarial: 0,
          empleabilidad: 0,
          calidadOIT: 0,
          meritocracia: 0,
          blindajeFuturo: 0,
          estabilidadVida: 0
        };
        const seriesNac0PorCar: Record<string, PrediccionRoiRow[]> = {};
        todasPredicciones.forEach(r => {
          if (r.cve_ent === reg && r.sexo === codigoSexo) {
            if (!seriesNac0PorCar[r.cve_carrera]) seriesNac0PorCar[r.cve_carrera] = [];
            seriesNac0PorCar[r.cve_carrera].push(r);
          }
        });

        satsReg.forEach(s => {
          const cveS = padCve(s.cve_carrera);
          const w = Math.max(1, numSeguro(s.volumen_muestra_nacional, 1));
          const sCar = porCar[cveS] ? porCar[cveS].sw / porCar[cveS].w : sueldoLicMedio;
          const serCar = (seriesNac0PorCar[cveS] && seriesNac0PorCar[cveS].length > 0)
            ? seriesNac0PorCar[cveS]
            : todasPredicciones.filter(r => r.cve_carrera === cveS && r.cve_ent === 'nacional' && r.sexo === 0);

          const serEmp = serCar.filter(r => ventanas.aniosEmpleo.includes(r.anio));
          const loteEmpS = serEmp.length > 0 ? serEmp : serCar;
          const peaS = loteEmpS.reduce((a, r) => a + numSeguro(r.poblacion_activa_total, 0), 0);
          const desS = loteEmpS.reduce((a, r) => a + numSeguro(r.desempleados_reales, 0), 0);
          const desempCar = peaS > 0 ? Number(Math.max(0, (desS / peaS) * 100).toFixed(1)) : desempleoMedio;
          const fUltCar = serCar.find(r => r.anio === ventanas.anioMax) || serCar[serCar.length - 1];
          const satCar = numSeguro(fUltCar?.indice_saturacion_pct, 0) > 5 ? Math.round(numSeguro(fUltCar.indice_saturacion_pct, saturacionMedia)) : Math.round(saturacionMedia);
          const tendCar = clasificarTendenciaRealDinamica(serCar, ventanas);

          const indS = calcularIndicadoresSatelite({
            sat: s,
            sueldoMensual: sCar,
            sueldoPrepa: prepaSueldoR,
            mediaEstratoContexto: benchSatR.indice_privilegio,
            mediaNepotismoContexto: benchSatR.pct_nepotismo
          });
          const evalS = calcularScoreDataROIUniversal({
            Prima_vs_Prepa_Pct: indS.primaPrepaPct,
            Desempleo_Abierto_Pct: desempCar,
            Saturacion_ANUIES_Pct: satCar,
            Empleo_Calidad_OIT_Pct: indS.calidadOitPct,
            Formalidad_Total_Pct: indS.formalidadTotalPct,
            Meritocracia_Pct: indS.meritocraciaPct,
            Blindaje_IA_Pct: indS.blindajeIAPct,
            Cambio_Real_PostPandemia_Pct: tendCar.cambioRealPct,
            Tendencia_Codigo: tendCar.codigo,
            Empleo_Unico_Pct: indS.pctEmpleoUnico,
            Arraigo_Local_Pct: indS.pctArraigoLocal
          });

          acumPilares.retornoSalarial += evalS.pilares.retornoSalarial * w;
          acumPilares.empleabilidad += evalS.pilares.empleabilidad * w;
          acumPilares.calidadOIT += evalS.pilares.calidadOIT * w;
          acumPilares.meritocracia += evalS.pilares.meritocracia * w;
          acumPilares.blindajeFuturo += evalS.pilares.blindajeFuturo * w;
          acumPilares.estabilidadVida += evalS.pilares.estabilidadVida * w;
          sumW += w;
        });
        if (sumW > 0) {
          pilaresMedios.retornoSalarial = Math.round(acumPilares.retornoSalarial / sumW);
          pilaresMedios.empleabilidad = Math.round(acumPilares.empleabilidad / sumW);
          pilaresMedios.calidadOIT = Math.round(acumPilares.calidadOIT / sumW);
          pilaresMedios.meritocracia = Math.round(acumPilares.meritocracia / sumW);
          pilaresMedios.blindajeFuturo = Math.round(acumPilares.blindajeFuturo / sumW);
          pilaresMedios.estabilidadVida = Math.round(acumPilares.estabilidadVida / sumW);
        }
      }

      mediasReg[reg] = {
        sueldoLicMedio,
        desempleoMedio,
        saturacionMedia,
        meritocraciaMedia: pilaresMedios.meritocracia,
        futuroMedia: pilaresMedios.blindajeFuturo,
        pilaresMedios
      };
    });

    resultado[codigoSexo] = mediasReg;
  });

  return resultado;
}

// ============================================================================
// 3. PROYECCIONES CACHEADAS POR VISTA ('use cache' + 'days' + 'dataroi-datos')
// ============================================================================

export async function getDirectorioNacionalCacheado(): Promise<{
  directorio: CarreraDirectorioItem[];
  sueldoPrepaNacional: number;
  rangoTexto: string;
  cierreTexto: string;
  etiquetaCorte: string;
  etiquetaPesosBase: string;
  versionMetodologica: string;
}> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const [{ carreras, metaPipeline, prepaRows, satPrepaRows }, todosSatelites, todasPredicciones, todosCostosOcultos] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado(),
    getCostosOcultosTodosCacheado()
  ]);

  const mapaCostosOcultos = new Map<string, CostoOcultoCarreraRow>();
  todosCostosOcultos.forEach(c => {
    mapaCostosOcultos.set(padCve(c.cve_carrera), c);
  });

  const satelitesNac = todosSatelites.filter(
    s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === 0
  );
  const seriesNac = todasPredicciones.filter(r => normalizarRegion(r.cve_ent) === 'nacional');

  const ventanas = calcularVentanasTemporales(
    seriesNac.map(r => Number(r.anio)),
    metaPipeline
  );
  const benchPrepaMap = construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows);
  const sueldoPrepaNac = benchPrepaMap.nacional.sueldo_prepa[0];

  const mapaSatNac: Record<string, SateliteCulturaRow> = {};
  satelitesNac.forEach(s => {
    mapaSatNac[padCve(s.cve_carrera)] = s;
  });

  const satsValidos = satelitesNac.filter(s => esCeldaSateliteValida(s, 'nacional', 0));
  const sumaPesoSatNac = satsValidos.reduce((acc, s) => acc + Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)), 0);
  const mediaEstratoNac = sumaPesoSatNac > 0
    ? Number(
        (
          satsValidos.reduce((acc, s) => acc + numSeguro(s.indice_privilegio, 2.8) * Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)), 0) /
          sumaPesoSatNac
        ).toFixed(2)
      )
    : 2.80;
  const mediaNepotismoNac = sumaPesoSatNac > 0
    ? Number(
        (
          satsValidos.reduce((acc, s) => acc + numSeguro(s.pct_nepotismo, 37.2) * Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)), 0) /
          sumaPesoSatNac
        ).toFixed(1)
      )
    : 37.2;

  const mapaSeriesNac0: Record<string, PrediccionRoiRow[]> = {};
  const mapaSeriesNac12: Record<string, PrediccionRoiRow[]> = {};

  seriesNac.forEach(r => {
    const cve = padCve(r.cve_carrera);
    const sx = Number(r.sexo ?? 0);
    if (sx === 0) {
      if (!mapaSeriesNac0[cve]) mapaSeriesNac0[cve] = [];
      mapaSeriesNac0[cve].push(r);
    } else {
      if (!mapaSeriesNac12[cve]) mapaSeriesNac12[cve] = [];
      mapaSeriesNac12[cve].push(r);
    }
  });

  const directorio: CarreraDirectorioItem[] = [];

  carreras.forEach(carrera => {
    const cve = padCve(carrera.cve_carrera);
    const sat = mapaSatNac[cve];
    if (!esCeldaSateliteValida(sat, 'nacional', 0)) return;

    const filas =
      mapaSeriesNac0[cve] && mapaSeriesNac0[cve].length > 0 ? mapaSeriesNac0[cve] : mapaSeriesNac12[cve] || [];
    if (filas.length === 0) return;

    const sueldoMensual = calcularSueldoConsolidadoCelda(filas, ventanas);
    if (sueldoMensual <= 0) return;

    const fEmpleo = filas.filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));
    const loteEmpleo = fEmpleo.length > 0 ? fEmpleo : filas;

    const peaActiva = Math.round(
      loteEmpleo.reduce((acc, r) => acc + numSeguro(r.poblacion_activa_total, 0), 0) / loteEmpleo.length
    );
    const sumaPea = loteEmpleo.reduce((acc, r) => acc + numSeguro(r.poblacion_activa_total, 0), 0);
    const sumaDes = loteEmpleo.reduce((acc, r) => acc + numSeguro(r.desempleados_reales, 0), 0);
    const desempleoPct = sumaPea > 0 ? Number(Math.max(0, (sumaDes / sumaPea) * 100).toFixed(1)) : 3.2;

    const filaReciente = filas.find(r => Number(r.anio) === ventanas.anioMax) || filas[filas.length - 1];
    const saturacionPct = Math.round(numSeguro(filaReciente?.indice_saturacion_pct, 92));
    const isStem = Boolean(filaReciente?.is_stem);
    const riesgoIA = numSeguro(sat.riesgo_ia_score, 40);

    const ind = calcularIndicadoresSatelite({
      sat,
      sueldoMensual,
      sueldoPrepa: sueldoPrepaNac,
      mediaEstratoContexto: mediaEstratoNac,
      mediaNepotismoContexto: mediaNepotismoNac
    });

    const tendencia = clasificarTendenciaRealDinamica(filas, ventanas);

    const evalScore = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: ind.primaPrepaPct,
      Desempleo_Abierto_Pct: desempleoPct,
      Saturacion_ANUIES_Pct: saturacionPct,
      Empleo_Calidad_OIT_Pct: ind.calidadOitPct,
      Formalidad_Total_Pct: ind.formalidadTotalPct,
      Meritocracia_Pct: ind.meritocraciaPct,
      Blindaje_IA_Pct: ind.blindajeIAPct,
      Cambio_Real_PostPandemia_Pct: tendencia.cambioRealPct,
      Tendencia_Codigo: tendencia.codigo,
      Empleo_Unico_Pct: ind.pctEmpleoUnico,
      Arraigo_Local_Pct: ind.pctArraigoLocal
    });

    const capexObj = obtenerCapExDinamico(cve, carrera.capex_mxn);
    const costoOc = mapaCostosOcultos.get(cve);
    const costoOperativoMxn = costoOc ? calcularCostoOcultoROI(costoOc, 'estandar').montoActivo : null;
    const roiPub = calcularAniosRetornoDinamico({
      sueldoCarrera: sueldoMensual,
      sueldoPrepa: sueldoPrepaNac,
      cve,
      escenario: 'publica',
      semestres: carrera.semestres_default,
      capexMxn: carrera.capex_mxn,
      costoOperativoMxn,
      costosRoi: metaPipeline.costos_roi
    });
    const roiPriv = calcularAniosRetornoDinamico({
      sueldoCarrera: sueldoMensual,
      sueldoPrepa: sueldoPrepaNac,
      cve,
      escenario: 'privada_media',
      semestres: carrera.semestres_default,
      capexMxn: carrera.capex_mxn,
      costoOperativoMxn,
      costosRoi: metaPipeline.costos_roi
    });

    directorio.push({
      cve_carrera: cve,
      nombre_carrera: carrera.nombre_ejecutivo || formatearNombreCarreraEjecutivo(cve, carrera.nombre_carrera),
      nombre_oficial_inegi: carrera.nombre_carrera,
      is_stem: isStem,
      riesgo_ia_score: riesgoIA,
      sueldo_mensual: sueldoMensual,
      premio_prepa_pct: ind.primaPrepaPct,
      sueldo_base_tendencia: tendencia.sueldoBase,
      sueldo_reciente_cierre: tendencia.sueldoReciente,
      cambio_real_pct: tendencia.cambioRealPct,
      crecimiento_anual_pct: tendencia.pendienteAnualPct,
      calidad_oit_pct: ind.calidadOitPct,
      formalidad_total_pct: ind.formalidadTotalPct,
      desempleo_pct: desempleoPct,
      saturacion_pct: saturacionPct,
      meritocracia_pct: ind.meritocraciaPct,
      score_dataroi: evalScore.score,
      pea_activa: peaActiva,
      n_encuestados: numSeguro(sat.n_encuestados_reales, 0),
      costo_capex: costoOperativoMxn ?? capexObj.costoEquipo,
      roi_publica_anios: roiPub,
      roi_privada_anios: roiPriv,
      sector_lider: obtenerSectorLider(sat),
      tendencia_etiqueta: tendencia.etiqueta,
      tendencia_codigo: tendencia.codigo,
      indice_carga_oculta: costoOc ? numSeguro(costoOc.indice_carga_oculta, 0) : null,
      categoria_carga: costoOc?.categoria_carga ?? null
    });
  });

  return {
    directorio,
    sueldoPrepaNacional: sueldoPrepaNac,
    rangoTexto: ventanas.rangoTexto,
    cierreTexto: ventanas.cierreTexto,
    etiquetaCorte: metaPipeline.etiqueta_corte,
    etiquetaPesosBase: metaPipeline.etiqueta_pesos_base,
    versionMetodologica: metaPipeline.version || DATAROI_VERSION_ACTUAL
  };
}

export async function getDescubridorDatosCacheado(): Promise<{
  datos: DescubridorCarreraItem[];
  benchmarksPrepa: BenchmarksPrepaMap;
  mediasRegionales: DescubridorMediasRegionales;
  metaPipeline: MetaPipelineInfo;
  ventanas: VentanasTemporales;
}> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const [{ carreras, metaPipeline, prepaRows, satPrepaRows }, todosSatelites, todasSeries, todosCostosOcultos] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado(),
    getCostosOcultosTodosCacheado()
  ]);

  const mapaCostoOperativoEstandar = new Map<string, number>();
  todosCostosOcultos.forEach(c => {
    mapaCostoOperativoEstandar.set(padCve(c.cve_carrera), calcularCostoOcultoROI(c, 'estandar').montoActivo);
  });

  const ventanas = calcularVentanasTemporales(
    todasSeries.map(r => Number(r.anio)),
    metaPipeline
  );
  const benchmarksPrepa = construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows);
  const minAniosCohorte = Math.min(4, Math.max(1, ventanas.aniosOrdenados.length));

  const mapaSat: Record<string, SateliteCulturaRow> = {};
  todosSatelites.forEach(s => {
    const key = `${padCve(s.cve_carrera)}_${normalizarRegion(s.region)}_${Number(s.sexo ?? 0)}`;
    mapaSat[key] = s;
  });

  const mapaSeriesDirectas: Record<string, PrediccionRoiRow[]> = {};
  todasSeries.forEach(r => {
    const cve = padCve(r.cve_carrera);
    const regDestino = normalizarRegion(r.cve_ent);
    const sx = Number(r.sexo ?? 0);
    const key = `${cve}_${regDestino}_${sx}`;
    if (!mapaSeriesDirectas[key]) mapaSeriesDirectas[key] = [];
    mapaSeriesDirectas[key].push(r);
  });

  const obtenerSerieCelda = (cve: string, reg: RegionClave, sx: CodigoGenero): PrediccionRoiRow[] => {
    const directa = mapaSeriesDirectas[`${cve}_${reg}_${sx}`];
    if (directa && directa.length > 0) return directa;
    if (sx === 0) {
      return [
        ...(mapaSeriesDirectas[`${cve}_${reg}_1`] || []),
        ...(mapaSeriesDirectas[`${cve}_${reg}_2`] || [])
      ];
    }
    return [];
  };

  interface CeldaIntermedia {
    sueldo_esperado: number;
    tendencia_codigo: CodigoTendencia;
    cambio_real_pct: number;
    tasa_desempleo: number;
    indice_saturacion_pct: number;
    volumen_validado: number;
    volumen_muestra_nacional: number;
    brecha_salarial_pct: number;
    pct_micro: number;
    pct_pyme: number;
    pct_corp: number;
    pct_gobierno: number;
    pct_home_office: number;
    pct_nepotismo: number;
    pct_pluriempleo: number;
    pct_desarraigo: number;
    pct_contrato: number;
    pct_sindicato: number;
    pct_aguinaldo: number;
    pct_afore: number;
    pct_sgmm: number;
    pct_materno: number;
    pct_formalidad_inegi: number | null;
    indice_privilegio: number;
    riesgo_ia_score: number;
  }

  const intermedios = carreras
    .map(c => {
      const cve = padCve(c.cve_carrera);
      const satNacTotal = mapaSat[`${cve}_nacional_0`];
      const cumpleSateliteNacional = esCeldaSateliteValida(satNacTotal, 'nacional', 0);

      const serieNac0 = obtenerSerieCelda(cve, 'nacional', 0);
      const serieNac1 = obtenerSerieCelda(cve, 'nacional', 1);
      const serieNac2 = obtenerSerieCelda(cve, 'nacional', 2);

      const cohorteValida =
        auditarCohorteNacional(serieNac0, minAniosCohorte) ||
        auditarCohorteNacional(serieNac1, minAniosCohorte) ||
        auditarCohorteNacional(serieNac2, minAniosCohorte);

      const tendenciaNac = clasificarTendenciaRealDinamica(serieNac0, ventanas);

      const filasNacEmp = serieNac0.filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));
      const loteVolNac = filasNacEmp.length > 0 ? filasNacEmp : serieNac0;
      const volumenConsolidadoNac = loteVolNac.length > 0
        ? Math.round(loteVolNac.reduce((s, curr) => s + numSeguro(curr.poblacion_activa_total, 0), 0) / loteVolNac.length)
        : 0;

      const sueldoNacTotal = calcularSueldoConsolidadoCelda(serieNac0, ventanas);
      const sueldoNacH = calcularSueldoConsolidadoCelda(serieNac1, ventanas, sueldoNacTotal);
      const sueldoNacM = calcularSueldoConsolidadoCelda(serieNac2, ventanas, sueldoNacTotal);

      const brechaSalarialNacPct =
        sueldoNacH > 0 && sueldoNacM > 0
          ? Math.min(38, Math.abs(((sueldoNacH - sueldoNacM) / Math.max(sueldoNacH, sueldoNacM)) * 100))
          : 10.0;

      const celdas: Record<string, Record<number, CeldaIntermedia>> = {};

      REGIONES_ORDEN.forEach(reg => {
        celdas[reg] = {};

        const serieRegH = obtenerSerieCelda(cve, reg, 1).filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));
        const serieRegM = obtenerSerieCelda(cve, reg, 2).filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));

        const pobRegH = serieRegH.length > 0
          ? serieRegH.reduce((s, curr) => s + numSeguro(curr.poblacion_activa_total, 0), 0) / serieRegH.length
          : 0;
        const pobRegM = serieRegM.length > 0
          ? serieRegM.reduce((s, curr) => s + numSeguro(curr.poblacion_activa_total, 0), 0) / serieRegM.length
          : 0;

        const sueldoRegH = calcularSueldoPonderado(serieRegH);
        const sueldoRegM = calcularSueldoPonderado(serieRegM);

        const brechaSalarialPct =
          pobRegH >= 1500 && pobRegM >= 1500 && sueldoRegH > 0 && sueldoRegM > 0
            ? Math.min(38, Math.abs(((sueldoRegH - sueldoRegM) / Math.max(sueldoRegH, sueldoRegM)) * 100))
            : brechaSalarialNacPct;

        const satEstructural: Partial<SateliteCulturaRow> = mapaSat[`${cve}_${reg}_0`] || satNacTotal || {};

        ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
          const satExacto = mapaSat[`${cve}_${reg}_${sx}`];
          const satEsSolido = esCeldaSateliteValida(satExacto, reg, sx);
          if (!satEsSolido) return;

          const serieCelda = obtenerSerieCelda(cve, reg, sx);
          const tendenciaCelda = serieCelda.length >= 4 ? clasificarTendenciaRealDinamica(serieCelda, ventanas) : tendenciaNac;

          const filasVentanaEmp = serieCelda.filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)));
          const loteEmpleo = filasVentanaEmp.length > 0 ? filasVentanaEmp : serieCelda;

          const refNacSx = sx === 1 ? sueldoNacH || sueldoNacTotal : sx === 2 ? sueldoNacM || sueldoNacTotal : sueldoNacTotal;
          const sueldoConsolidado = calcularSueldoConsolidadoCelda(serieCelda, ventanas, refNacSx);

          const pobActivaConsolidada = loteEmpleo.length > 0
            ? Math.round(loteEmpleo.reduce((acc, r) => acc + numSeguro(r.poblacion_activa_total, 0), 0) / loteEmpleo.length)
            : 0;

          if (sueldoConsolidado <= 0 || pobActivaConsolidada < 100) return;

          const sumaPea = loteEmpleo.reduce((acc, r) => acc + numSeguro(r.poblacion_activa_total, 0), 0);
          const sumaDes = loteEmpleo.reduce((acc, r) => acc + numSeguro(r.desempleados_reales, 0), 0);
          const tasaDesempleo = sumaPea > 0 ? Math.max(0, (sumaDes / sumaPea) * 100) : 3.2;

          const filaReciente = serieCelda.find(r => Number(r.anio) === ventanas.anioMax) || serieCelda[serieCelda.length - 1];
          const saturacion = numSeguro(filaReciente?.indice_saturacion_pct, 92);

          const satUsar: Partial<SateliteCulturaRow> = satExacto || {};

          celdas[reg][sx] = {
            sueldo_esperado: sueldoConsolidado,
            tendencia_codigo: tendenciaCelda.codigo,
            cambio_real_pct: tendenciaCelda.cambioRealPct,
            tasa_desempleo: Number(tasaDesempleo.toFixed(1)),
            indice_saturacion_pct: Number(saturacion.toFixed(0)),
            volumen_validado: reg === 'nacional' ? volumenConsolidadoNac : pobActivaConsolidada,
            volumen_muestra_nacional: numSeguro(satUsar.volumen_muestra_nacional, 0),
            brecha_salarial_pct: Number(brechaSalarialPct.toFixed(1)),
            pct_micro: numSeguro(satUsar.pct_micro, 0),
            pct_pyme: numSeguro(satUsar.pct_pyme, 0),
            pct_corp: numSeguro(satUsar.pct_corp, 0),
            pct_gobierno: numSeguro(satUsar.pct_gobierno, 0),
            pct_home_office: numSeguro(satUsar.pct_home_office, 0),
            pct_nepotismo: numSeguro(satUsar.pct_nepotismo, 37),
            pct_pluriempleo: numSeguro(satUsar.pct_pluriempleo, 5.6),
            pct_desarraigo: numSeguro(satUsar.pct_desarraigo, 2.7),
            pct_contrato: numSeguro(satUsar.pct_contrato, 65),
            pct_sindicato: numSeguro(satUsar.pct_sindicato, 15),
            pct_aguinaldo: numSeguro(satUsar.pct_aguinaldo, 63),
            pct_afore: numSeguro(satUsar.pct_afore, 55),
            pct_sgmm: numSeguro(satUsar.pct_sgmm, 8),
            pct_materno: numSeguro(satUsar.pct_materno ?? satEstructural.pct_materno, 23),
            pct_formalidad_inegi:
              satUsar.pct_formalidad_inegi != null && Number.isFinite(Number(satUsar.pct_formalidad_inegi))
                ? Number(Number(satUsar.pct_formalidad_inegi).toFixed(1))
                : null,
            indice_privilegio: numSeguro(satUsar.indice_privilegio, 2.80),
            riesgo_ia_score: numSeguro(satUsar.riesgo_ia_score, 40)
          };
        });
      });

      const sueldoNac = celdas.nacional?.[0]?.sueldo_esperado || 0;
      if (!cumpleSateliteNacional || !cohorteValida || sueldoNac <= 0) return null;

      return {
        cve_carrera: cve,
        nombre_carrera: c.nombre_ejecutivo || formatearNombreCarreraEjecutivo(cve, c.nombre_carrera),
        nombre_oficial_inegi: c.nombre_carrera,
        semestres_default: obtenerSemestresDefault(cve, c.semestres_default),
        capex_mxn: c.capex_mxn ?? null,
        costo_operativo_estandar_mxn: mapaCostoOperativoEstandar.get(cve) ?? null,
        tendencia_codigo: tendenciaNac.codigo,
        cambio_real_pct: tendenciaNac.cambioRealPct,
        celdas
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const mediasRegionales = {} as DescubridorMediasRegionales;
  REGIONES_ORDEN.forEach(reg => {
    mediasRegionales[reg] = { 0: { sueldo_lic: 15500, formalidad_lic: 62.0, estrato_medio: 2.8, nepotismo_medio: 37.2 }, 1: { sueldo_lic: 15500, formalidad_lic: 62.0, estrato_medio: 2.8, nepotismo_medio: 37.2 }, 2: { sueldo_lic: 15500, formalidad_lic: 62.0, estrato_medio: 2.8, nepotismo_medio: 37.2 } };
    ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
      const celdasValidas = intermedios
        .map(d => d.celdas[reg]?.[sx])
        .filter((p): p is CeldaIntermedia => Boolean(p && p.sueldo_esperado > 0));

      if (celdasValidas.length === 0) return;
      const sumaPesoSueldo = celdasValidas.reduce((acc, p) => acc + Math.max(1, Number(p.volumen_validado || 1)), 0);
      const sumaPesoSat = celdasValidas.reduce(
        (acc, p) => acc + Math.max(1, Number(p.volumen_muestra_nacional || p.volumen_validado || 1)),
        0
      );

      const sueldo_lic = Math.round(
        celdasValidas.reduce((acc, p) => acc + Number(p.sueldo_esperado) * Math.max(1, Number(p.volumen_validado || 1)), 0) /
          sumaPesoSueldo
      );
      const formalidad_lic = Number(
        (
          celdasValidas.reduce((acc, p) => {
            const fComp = Number(p.pct_contrato || 60) * 0.45 + Number(p.pct_aguinaldo || 60) * 0.30 + Number(p.pct_afore || 50) * 0.25;
            const f =
              p.pct_formalidad_inegi != null && Number.isFinite(Number(p.pct_formalidad_inegi))
                ? Number(p.pct_formalidad_inegi)
                : fComp;
            return acc + f * Math.max(1, Number(p.volumen_muestra_nacional || p.volumen_validado || 1));
          }, 0) / sumaPesoSat
        ).toFixed(1)
      );
      const estrato_medio = Number(
        (
          celdasValidas.reduce(
            (acc, p) => acc + Number(p.indice_privilegio || 2.8) * Math.max(1, Number(p.volumen_muestra_nacional || p.volumen_validado || 1)),
            0
          ) / sumaPesoSat
        ).toFixed(2)
      );
      const nepotismo_medio = Number(
        (
          celdasValidas.reduce(
            (acc, p) => acc + Number(p.pct_nepotismo || 37) * Math.max(1, Number(p.volumen_muestra_nacional || p.volumen_validado || 1)),
            0
          ) / sumaPesoSat
        ).toFixed(1)
      );

      mediasRegionales[reg][sx] = {
        sueldo_lic,
        formalidad_lic,
        estrato_medio,
        nepotismo_medio
      };
    });
  });

  const datosDepurados: DescubridorCarreraItem[] = intermedios.map(item => {
    const perfiles: Record<string, Record<number, DescubridorPerfilCelda>> = {};
    REGIONES_ORDEN.forEach(reg => {
      perfiles[reg] = {};
      const prepaReg = benchmarksPrepa?.[reg];
      const sueldoPrepaMap = prepaReg?.sueldo_prepa || PREPA_FALLBACK_EMERGENCIA.sueldo_prepa;

      ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
        const c = item.celdas[reg]?.[sx];
        if (!c) return;
        const sueldoPrepaBase = sueldoPrepaMap[sx] || sueldoPrepaMap[0];
        const mediaReg = mediasRegionales[reg][sx];
        const ind = calcularIndicadoresSatelite({
          sat: c,
          sueldoMensual: c.sueldo_esperado,
          sueldoPrepa: sueldoPrepaBase,
          mediaEstratoContexto: mediaReg.estrato_medio,
          mediaNepotismoContexto: mediaReg.nepotismo_medio
        });

        perfiles[reg][sx] = {
          sueldo: c.sueldo_esperado,
          tend: c.tendencia_codigo,
          cambio: c.cambio_real_pct,
          desemp: c.tasa_desempleo,
          sat: c.indice_saturacion_pct,
          vol: c.volumen_validado,
          brecha: c.brecha_salarial_pct,
          micro: c.pct_micro,
          pyme: c.pct_pyme,
          corp: c.pct_corp,
          gob: c.pct_gobierno,
          ho: c.pct_home_office,
          nep: c.pct_nepotismo,
          sind: c.pct_sindicato,
          sgmm: c.pct_sgmm,
          mat: c.pct_materno,
          priv: c.indice_privilegio,
          ia: c.riesgo_ia_score,
          oit: ind.calidadOitPct,
          form: ind.formalidadTotalPct,
          merito: ind.meritocraciaPct,
          unico: ind.pctEmpleoUnico,
          arr: ind.pctArraigoLocal
        };
      });
    });

    return {
      cve_carrera: item.cve_carrera,
      nombre_carrera: item.nombre_carrera,
      nombre_oficial_inegi: item.nombre_oficial_inegi,
      semestres_default: item.semestres_default,
      capex_mxn: item.capex_mxn,
      costo_operativo_estandar_mxn: item.costo_operativo_estandar_mxn,
      tendencia_codigo: item.tendencia_codigo,
      cambio_real_pct: item.cambio_real_pct,
      perfiles
    };
  });

  return {
    datos: datosDepurados,
    benchmarksPrepa,
    mediasRegionales,
    metaPipeline,
    ventanas
  };
}

export async function getNavbarResumenCacheado(): Promise<NavbarResumenPayload> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const [{ carreras, metaPipeline, prepaRows, satPrepaRows }, todosSatelites] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado()
  ]);

  const certificadasNac = todosSatelites.filter(
    s =>
      padCve(s.cve_carrera) !== '999999' &&
      normalizarRegion(s.region) === 'nacional' &&
      Number(s.sexo ?? 0) === 0 &&
      esCeldaSateliteValida(s, 'nacional', 0)
  );
  const certificadasCves = certificadasNac.map(s => padCve(s.cve_carrera));

  const acum: Record<string, { w: number; est: number; nep: number }> = {};
  todosSatelites.forEach(s => {
    const reg = normalizarRegion(s.region);
    const sx = Number(s.sexo ?? 0) as CodigoGenero;
    if (!esCeldaSateliteValida(s, reg, sx)) return;
    const k = `${reg}_${sx}`;
    const w = Math.max(1, numSeguro(s.volumen_muestra_nacional, 1));
    if (!acum[k]) acum[k] = { w: 0, est: 0, nep: 0 };
    acum[k].w += w;
    acum[k].est += numSeguro(s.indice_privilegio, 2.8) * w;
    acum[k].nep += numSeguro(s.pct_nepotismo, 37.2) * w;
  });

  const mediasSatPorRegSexo: Record<string, { estrato: number; nepotismo: number }> = {};
  Object.entries(acum).forEach(([k, val]) => {
    if (val.w > 0) {
      mediasSatPorRegSexo[k] = {
        estrato: Number((val.est / val.w).toFixed(2)),
        nepotismo: Number((val.nep / val.w).toFixed(1))
      };
    }
  });

  return {
    catalogo: carreras,
    totalCertificadas: certificadasCves.length,
    certificadasCves,
    metaPipeline,
    prepaRows,
    satPrepaRows,
    mediasSatPorRegSexo
  };
}

export async function getPilaresMediosPorRegSexoCacheado(): Promise<
  Record<CodigoGenero, Record<RegionClave, ResultadoScoreDataROI['pilares']>>
> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const [{ metaPipeline, prepaRows, satPrepaRows }, todosSatelites, todasPredicciones] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado()
  ]);

  const ventanas = calcularVentanasTemporales(
    todasPredicciones.map(r => Number(r.anio)),
    metaPipeline
  );
  const benchmarksPrepa = construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows);
  const benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem> = {};
  REGIONES_ORDEN.forEach(reg => {
    ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
      benchmarksSatPorRegSexo[`${reg}_${sx}`] = calcularBenchmarkDinamicoSatelites(todosSatelites, reg, sx);
    });
  });

  const medias = calcularMediasMercadoPorSexo(
    todasPredicciones,
    todosSatelites,
    ventanas,
    benchmarksPrepa,
    benchmarksSatPorRegSexo
  );

  const salida = {} as Record<CodigoGenero, Record<RegionClave, ResultadoScoreDataROI['pilares']>>;
  ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
    salida[sx] = {} as Record<RegionClave, ResultadoScoreDataROI['pilares']>;
    REGIONES_ORDEN.forEach(reg => {
      salida[sx][reg] = medias[sx][reg].pilaresMedios;
    });
  });

  return salida;
}

export async function getCarreraDetalleCacheado(cveNormalizada: string): Promise<CarreraDetallePayload | null> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const cvePad = padCve(cveNormalizada);
  if (!cvePad || cvePad === '000000' || cvePad === '999999') return null;

  const [
    { carreras, metaPipeline, prepaRows, satPrepaRows },
    todosSatelites,
    todasPredicciones,
    todosPerfilEdadAnuies,
    todosCostosOcultos
  ] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado(),
    getPerfilEdadAnuiesTodosCacheado(),
    getCostosOcultosTodosCacheado()
  ]);

  const carreraInfo = carreras.find(c => padCve(c.cve_carrera) === cvePad) || null;
  if (!carreraInfo) return null;

  const satelitesCarrera = todosSatelites.filter(s => padCve(s.cve_carrera) === cvePad);
  const prediccionesCarrera = todasPredicciones.filter(r => padCve(r.cve_carrera) === cvePad);
  const perfilEdadAnuiesCarrera = todosPerfilEdadAnuies.filter(r => padCve(r.cve_carrera) === cvePad);
  const costoOculto = todosCostosOcultos.find(c => padCve(c.cve_carrera) === cvePad) || null;

  const ventanas = calcularVentanasTemporales(
    todasPredicciones.map(r => Number(r.anio)),
    metaPipeline
  );
  const benchmarksPrepa = construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows);

  const benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem> = {};
  REGIONES_ORDEN.forEach(reg => {
    ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
      benchmarksSatPorRegSexo[`${reg}_${sx}`] = calcularBenchmarkDinamicoSatelites(todosSatelites, reg, sx);
    });
  });

  const mediasMercadoPorRegionPorSexo = calcularMediasMercadoPorSexo(
    todasPredicciones,
    todosSatelites,
    ventanas,
    benchmarksPrepa,
    benchmarksSatPorRegSexo
  );

  const rangoCol = (col: CampoNumericoSatelite, fbMin: number, fbMax: number, paso: number) => {
    const vals = todosSatelites.map(s => Number(s[col])).filter(v => Number.isFinite(v));
    if (vals.length === 0) return { min: fbMin, max: fbMax };
    const rMin = Math.min(...vals);
    const rMax = Math.max(...vals);
    return {
      min: Math.max(0, Math.floor(rMin / paso) * paso),
      max: Math.ceil(rMax / paso) * paso
    };
  };

  const rangosDinamicosSatelites: RangosDinamicosSatelites = {
    estrato: rangoCol('indice_privilegio', 1.8, 3.7, 0.1),
    nepotismo: rangoCol('pct_nepotismo', 15, 68, 5),
    pluriempleo: rangoCol('pct_pluriempleo', 0, 35, 5),
    desarraigo: rangoCol('pct_desarraigo', 0, 28, 2),
    hrsHogar: {
      min: Math.max(
        0,
        Math.floor(Math.min(...todosSatelites.map(s => numSeguro(s.hrs_doble_jornada_hombres, 6)), 4) / 2) * 2
      ),
      max:
        Math.ceil(Math.max(...todosSatelites.map(s => numSeguro(s.hrs_doble_jornada_mujeres, 32)), 32) / 2) * 2
    },
    homeOfficeMax: Math.max(
      20,
      Math.ceil(Math.max(...todosSatelites.map(s => numSeguro(s.pct_home_office, 0)), 18) / 5) * 5
    ),
    medioTiempoMax: Math.max(
      46,
      Math.ceil(Math.max(...todosSatelites.map(s => numSeguro(s.pct_medio_tiempo, 0)), 46) / 5) * 5
    )
  };

  // Precomputo de ranking regional #N de M (100% paridad con Hoja 2 Excel)
  const buscarSatCarrera = (regTarget: RegionClave, sxTarget: CodigoGenero) =>
    satelitesCarrera.find(s => normalizarRegion(s.region) === regTarget && Number(s.sexo ?? 0) === sxTarget) ||
    satelitesCarrera.find(s => normalizarRegion(s.region) === regTarget && Number(s.sexo ?? 0) === 0) ||
    satelitesCarrera.find(s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === sxTarget) ||
    satelitesCarrera.find(s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === 0) ||
    satelitesCarrera[0] ||
    null;

  const loteNacional0 = todosSatelites.filter(
    r =>
      padCve(r.cve_carrera) !== '999999' &&
      normalizarRegion(r.region) === 'nacional' &&
      Number(r.sexo ?? 0) === 0 &&
      esCeldaSateliteValida(r, 'nacional', 0)
  );

  // Índice de series para ranking de Score DataROI y estadísticas nacionales de Riesgo IA (0 consultas extra)
  const cvesCatalogoSet = new Set(carreras.map(c => padCve(c.cve_carrera)));
  const mapaSeriesRanking: Record<string, PrediccionRoiRow[]> = {};
  todasPredicciones.forEach(r => {
    const k = `${padCve(r.cve_carrera)}_${normalizarRegion(r.cve_ent)}_${Number(r.sexo ?? 0)}`;
    if (!mapaSeriesRanking[k]) mapaSeriesRanking[k] = [];
    mapaSeriesRanking[k].push(r);
  });

  const obtenerSerieRanking = (cve: string, regTarget: RegionClave, sxTarget: CodigoGenero): PrediccionRoiRow[] => {
    const dir = mapaSeriesRanking[`${cve}_${regTarget}_${sxTarget}`];
    if (dir && dir.length > 0) return dir;
    if (sxTarget === 0) {
      const comb = [
        ...(mapaSeriesRanking[`${cve}_${regTarget}_1`] || []),
        ...(mapaSeriesRanking[`${cve}_${regTarget}_2`] || [])
      ];
      if (comb.length > 0) return comb;
    }
    return [];
  };

  const satsCertificadasNac = loteNacional0.filter(r => {
    const cve = padCve(r.cve_carrera);
    if (!cvesCatalogoSet.has(cve)) return false;
    const ser = obtenerSerieRanking(cve, 'nacional', 0);
    return ser.length > 0 && calcularSueldoConsolidadoCelda(ser, ventanas) > 0;
  });
  const loteCertificadasNac = satsCertificadasNac.length > 0 ? satsCertificadasNac : loteNacional0;
  const cvesCertificadasNacSet = new Set(loteCertificadasNac.map(r => padCve(r.cve_carrera)));

  const satCarreraNac0 = buscarSatCarrera('nacional', 0);
  const riesgoActualNac = Math.round(numSeguro(satCarreraNac0?.riesgo_ia_score, 40));
  const mapaCarrerasByCve = new Map<string, DimCarreraRow>();
  carreras.forEach(c => {
    mapaCarrerasByCve.set(padCve(c.cve_carrera), c);
  });
  const mapaCostosByCve = new Map<string, CostoOcultoCarreraRow>();
  todosCostosOcultos.forEach(co => {
    mapaCostosByCve.set(padCve(co.cve_carrera), co);
  });
  const riesgoIaNacionalStats: RiesgoIaNacionalStats = calcularRiesgoIaStatsNacional({
    cveActiva: cvePad,
    riesgoActualNac,
    certificadas: loteCertificadasNac.map(r => {
      const cveItem = padCve(r.cve_carrera);
      const car = mapaCarrerasByCve.get(cveItem);
      const costoItem = mapaCostosByCve.get(cveItem);
      return {
        cve: cveItem,
        nombre:
          car?.nombre_ejecutivo ||
          formatearNombreCarreraEjecutivo(cveItem, car?.nombre_carrera || cveItem),
        riesgo: numSeguro(r.riesgo_ia_score, 40),
        rawTipo: costoItem?.tipo_exposicion_ia ?? r.tipo_exposicion_ia ?? null
      };
    })
  });

  const lugaresRankingPorRegSexo: Record<string, LugaresRankingCarreraCell> = {};
  const rankingScorePorRegSexo: Record<string, RankingScoreCell> = {};
  const nubeMovilidadPorRegSexo: Record<string, Array<[number, number]>> = {};

  REGIONES_ORDEN.forEach(reg => {
    ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
      const satAct = buscarSatCarrera(reg, sx);
      const cohortRegSx = todosSatelites.filter(
        r =>
          padCve(r.cve_carrera) !== '999999' &&
          normalizarRegion(r.region) === reg &&
          Number(r.sexo ?? 0) === sx &&
          esCeldaSateliteValida(r, reg, sx)
      );
      const loteRanking = cohortRegSx.length > 5 ? cohortRegSx : loteNacional0;

      const benchCtx = benchmarksSatPorRegSexo[`${reg}_${sx}`] || BENCHMARK_VACIO;
      const prepaSueldoCtx =
        benchmarksPrepa[reg]?.sueldo_prepa[sx] ||
        benchmarksPrepa[reg]?.sueldo_prepa[0] ||
        PREPA_FALLBACK_EMERGENCIA.sueldo_prepa[sx];
      const mediaMercadoCtx = mediasMercadoPorRegionPorSexo[sx]?.[reg] || mediasMercadoPorRegionPorSexo[0]?.nacional;

      const cohortScoreBase = cohortRegSx.filter(r => cvesCertificadasNacSet.has(padCve(r.cve_carrera)));
      const loteScore = cohortScoreBase.length > 0 ? cohortScoreBase : loteCertificadasNac;
      const puntajesCelda: Array<{ cve: string; score: number; sueldo: number }> = [];

      loteScore.forEach(s => {
        const cveS = padCve(s.cve_carrera);
        const serNacSx = obtenerSerieRanking(cveS, 'nacional', sx);
        const sueldoNacRef = calcularSueldoConsolidadoCelda(
          serNacSx.length > 0 ? serNacSx : obtenerSerieRanking(cveS, 'nacional', 0),
          ventanas
        );
        const serCelda = obtenerSerieRanking(cveS, reg, sx);
        const serUsar =
          reg !== 'nacional' && serCelda.filter(r => numSeguro(r.sueldo_promedio_mensual, 0) > 0).length < 3
            ? serNacSx.length > 0
              ? serNacSx
              : obtenerSerieRanking(cveS, 'nacional', 0)
            : serCelda;
        const sueldoS = calcularSueldoConsolidadoCelda(serUsar, ventanas, sueldoNacRef);
        if (sueldoS <= 0) return;

        const fEmpS = serUsar.filter(r => ventanas.aniosEmpleo.includes(Number(r.anio)) && numSeguro(r.poblacion_activa_total, 0) > 0);
        const loteEmpS = fEmpS.length > 0 ? fEmpS : serUsar.filter(r => numSeguro(r.poblacion_activa_total, 0) > 0);
        const peaS = loteEmpS.reduce((a, r) => a + numSeguro(r.poblacion_activa_total, 0), 0);
        const desS = loteEmpS.reduce((a, r) => a + numSeguro(r.desempleados_reales, 0), 0);
        const desempS = peaS > 0 ? Number(Math.max(0, (desS / peaS) * 100).toFixed(1)) : (mediaMercadoCtx?.desempleoMedio ?? 3.2);

        const fUltS = serUsar.find(r => Number(r.anio) === ventanas.anioMax) || serUsar[serUsar.length - 1];
        const satRawS = numSeguro(fUltS?.indice_saturacion_pct, 0);
        const satS = satRawS > 5 ? Math.round(satRawS) : Math.round(mediaMercadoCtx?.saturacionMedia ?? 92);
        const tendS = clasificarTendenciaRealDinamica(serUsar, ventanas);

        const indS = calcularIndicadoresSatelite({
          sat: s,
          sueldoMensual: sueldoS,
          sueldoPrepa: prepaSueldoCtx,
          mediaEstratoContexto: benchCtx.indice_privilegio,
          mediaNepotismoContexto: benchCtx.pct_nepotismo
        });
        const evalS = calcularScoreDataROIUniversal({
          Prima_vs_Prepa_Pct: indS.primaPrepaPct,
          Desempleo_Abierto_Pct: desempS,
          Saturacion_ANUIES_Pct: satS,
          Empleo_Calidad_OIT_Pct: indS.calidadOitPct,
          Formalidad_Total_Pct: indS.formalidadTotalPct,
          Meritocracia_Pct: indS.meritocraciaPct,
          Blindaje_IA_Pct: indS.blindajeIAPct,
          Cambio_Real_PostPandemia_Pct: tendS.cambioRealPct,
          Tendencia_Codigo: tendS.codigo,
          Empleo_Unico_Pct: indS.pctEmpleoUnico,
          Arraigo_Local_Pct: indS.pctArraigoLocal
        });
        puntajesCelda.push({ cve: cveS, score: evalS.score, sueldo: sueldoS });
      });

      puntajesCelda.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.sueldo - a.sueldo;
      });
      const idxActualScore = puntajesCelda.findIndex(item => item.cve === cvePad);
      const rankScoreCell: RankingScoreCell | null =
        idxActualScore !== -1
          ? { posicion: idxActualScore + 1, total: puntajesCelda.length }
          : rankingScorePorRegSexo['nacional_0'] || null;
      if (rankScoreCell) {
        rankingScorePorRegSexo[`${reg}_${sx}`] = rankScoreCell;
      }

      nubeMovilidadPorRegSexo[`${reg}_${sx}`] = loteRanking
        .map(r => {
          const est = Number(r.indice_privilegio);
          const nep = Number(r.pct_nepotismo);
          if (!Number.isFinite(est) || est <= 0 || !Number.isFinite(nep)) return null;
          return [Number(est.toFixed(2)), Number(nep.toFixed(1))] as [number, number];
        })
        .filter((pt): pt is [number, number] => pt !== null);

      const calcLugar = (extractor: (row: SateliteCulturaRow) => number, valorActual: number, mejorAlto: boolean): string => {
        if (loteRanking.length === 0) return '#1';
        const valores = loteRanking.map(extractor).filter(v => Number.isFinite(v));
        if (valores.length === 0) return '#1';
        const mejores = valores.filter(v => (mejorAlto ? v > valorActual + 0.001 : v < valorActual - 0.001)).length;
        return `#${mejores + 1} de ${valores.length}`;
      };

      const indAct = calcularIndicadoresSatelite({
        sat: satAct,
        sueldoMensual: 0,
        sueldoPrepa: 0,
        mediaEstratoContexto: benchCtx.indice_privilegio,
        mediaNepotismoContexto: benchCtx.pct_nepotismo
      });

      const pCont = numSeguro(satAct?.pct_contrato, 0);
      const pAgui = numSeguro(satAct?.pct_aguinaldo, 0);
      const pAfor = numSeguro(satAct?.pct_afore, 0);
      const pPlur = numSeguro(satAct?.pct_pluriempleo, 0);
      const pDesa = numSeguro(satAct?.pct_desarraigo, 0);
      const pHo = numSeguro(satAct?.pct_home_office, 0);
      const pMed = numSeguro(satAct?.pct_medio_tiempo, 0);
      const pSind = numSeguro(satAct?.pct_sindicato, 0);
      const pSgmm = numSeguro(satAct?.pct_sgmm, 0);
      const pMicro = numSeguro(satAct?.pct_micro, 0);
      const pCorp = numSeguro(satAct?.pct_corp, 0);
      const pPyme = numSeguro(satAct?.pct_pyme, 0);
      const pGob = numSeguro(satAct?.pct_gobierno, 0);
      const pMat = numSeguro(satAct?.pct_materno, 0);
      const riesgoIA = numSeguro(satAct?.riesgo_ia_score, 40);

      const tasaForm = satAct ? indAct.formalidadTotalPct : Number((pCont * 0.45 + pAgui * 0.30 + pAfor * 0.25).toFixed(1));
      const rawOit = (Math.min(pCont, pAfor) * 0.70 + pCont * 0.30) * (1 - pPlur / 200);
      const tasaOit = satAct ? indAct.calidadOitPct : Number(Math.min(rawOit, tasaForm).toFixed(1));

      const estRaw = numSeguro(satAct?.indice_privilegio, benchCtx.indice_privilegio);
      const estAct = Number((Number.isFinite(estRaw) && estRaw > 0 ? estRaw : benchCtx.indice_privilegio).toFixed(2));
      const nepRaw = numSeguro(satAct?.pct_nepotismo, benchCtx.pct_nepotismo);
      const nepAct = Number((Number.isFinite(nepRaw) && nepRaw > 0 ? nepRaw : benchCtx.pct_nepotismo).toFixed(1));

      const hrsH = numSeguro(satAct?.hrs_doble_jornada_hombres, 0);
      const hrsM = numSeguro(satAct?.hrs_doble_jornada_mujeres, 0);
      const hrsAct = sx === 1 ? hrsH : sx === 2 ? hrsM : Number(((hrsH + hrsM) / 2).toFixed(1));

      lugaresRankingPorRegSexo[`${reg}_${sx}`] = {
        ...(rankScoreCell ? { scoreDataROI: `#${rankScoreCell.posicion} de ${rankScoreCell.total}` } : {}),
        calidadOIT: calcLugar(
          r => {
            const c = numSeguro(r.pct_contrato, 0);
            const ag = numSeguro(r.pct_aguinaldo, 0);
            const af = numSeguro(r.pct_afore, 0);
            const pl = numSeguro(r.pct_pluriempleo, 0);
            const formComp = c * 0.45 + ag * 0.30 + af * 0.25;
            const formOfic = r.pct_formalidad_inegi != null && Number.isFinite(Number(r.pct_formalidad_inegi))
              ? Number(r.pct_formalidad_inegi)
              : formComp;
            const oit = (Math.min(c, af) * 0.70 + c * 0.30) * (1 - pl / 200);
            return Number(Math.min(oit, formComp, formOfic).toFixed(1));
          },
          Number(tasaOit.toFixed(1)),
          true
        ),
        formalidad: calcLugar(
          r =>
            Number(
              (
                r.pct_formalidad_inegi != null && Number.isFinite(Number(r.pct_formalidad_inegi))
                  ? Number(r.pct_formalidad_inegi)
                  : numSeguro(r.pct_contrato, 0) * 0.45 + numSeguro(r.pct_aguinaldo, 0) * 0.30 + numSeguro(r.pct_afore, 0) * 0.25
              ).toFixed(1)
            ),
          Number(tasaForm.toFixed(1)),
          true
        ),
        pct_pyme: calcLugar(r => Number(numSeguro(r.pct_pyme, 0).toFixed(1)), Number(pPyme.toFixed(1)), true),
        pct_micro: calcLugar(r => Number(numSeguro(r.pct_micro, 0).toFixed(1)), Number(pMicro.toFixed(1)), true),
        pct_corp: calcLugar(r => Number(numSeguro(r.pct_corp, 0).toFixed(1)), Number(pCorp.toFixed(1)), true),
        pct_gobierno: calcLugar(r => Number(numSeguro(r.pct_gobierno, 0).toFixed(1)), Number(pGob.toFixed(1)), true),
        pct_contrato: calcLugar(r => Number(numSeguro(r.pct_contrato, 0).toFixed(1)), Number(pCont.toFixed(1)), true),
        pct_aguinaldo: calcLugar(r => Number(numSeguro(r.pct_aguinaldo, 0).toFixed(1)), Number(pAgui.toFixed(1)), true),
        pct_afore: calcLugar(r => Number(numSeguro(r.pct_afore, 0).toFixed(1)), Number(pAfor.toFixed(1)), true),
        pct_materno: calcLugar(r => Number(numSeguro(r.pct_materno, 0).toFixed(1)), Number(pMat.toFixed(1)), true),
        pct_sindicato: calcLugar(r => Number(numSeguro(r.pct_sindicato, 0).toFixed(1)), Number(pSind.toFixed(1)), true),
        pct_sgmm: calcLugar(r => Number(numSeguro(r.pct_sgmm, 0).toFixed(1)), Number(pSgmm.toFixed(1)), true),
        indice_privilegio: calcLugar(r => Number(numSeguro(r.indice_privilegio, 2.8).toFixed(2)), Number(estAct.toFixed(2)), false),
        pct_nepotismo: calcLugar(r => Number(numSeguro(r.pct_nepotismo, 37).toFixed(1)), Number(nepAct.toFixed(1)), false),
        pct_pluriempleo: calcLugar(r => Number(numSeguro(r.pct_pluriempleo, 5).toFixed(1)), Number(pPlur.toFixed(1)), false),
        pct_desarraigo: calcLugar(r => Number(numSeguro(r.pct_desarraigo, 2.5).toFixed(1)), Number(pDesa.toFixed(1)), false),
        hrs_hogar: calcLugar(
          r =>
            Number(
              (sx === 1
                ? numSeguro(r.hrs_doble_jornada_hombres, 12.4)
                : sx === 2
                  ? numSeguro(r.hrs_doble_jornada_mujeres, 12.4)
                  : (numSeguro(r.hrs_doble_jornada_hombres, 9.6) + numSeguro(r.hrs_doble_jornada_mujeres, 15.2)) / 2
              ).toFixed(1)
            ),
          Number(hrsAct.toFixed(1)),
          false
        ),
        pct_home_office: calcLugar(r => Number(numSeguro(r.pct_home_office, 0).toFixed(1)), Number(pHo.toFixed(1)), true),
        pct_medio_tiempo: calcLugar(r => Number(numSeguro(r.pct_medio_tiempo, 14).toFixed(1)), Number(pMed.toFixed(1)), false),
        riesgo_ia_score: calcLugar(r => Math.round(numSeguro(r.riesgo_ia_score, 40)), Math.round(riesgoIA), false)
      };
    });
  });

  return {
    carreraInfo,
    metaPipeline,
    prepaRows,
    satPrepaRows,
    ventanas,
    satelitesCarrera,
    prediccionesCarrera,
    perfilEdadAnuiesCarrera,
    costoOculto,
    benchmarksSatPorRegSexo,
    mediasMercadoPorRegionPorSexo,
    rangosDinamicosSatelites,
    lugaresRankingPorRegSexo,
    rankingScorePorRegSexo,
    riesgoIaNacionalStats,
    nubeMovilidadPorRegSexo
  };
}

const VARIABLES_MEDIAS_LAB: { id: keyof LaboratorioFilaItem; decimales: number }[] = [
  { id: 'sueldo_mensual', decimales: 0 },
  { id: 'sueldo_joven_22_29', decimales: 0 },
  { id: 'prima_prepa_pct', decimales: 2 },
  { id: 'calidad_oit_pct', decimales: 2 },
  { id: 'formalidad_pct', decimales: 2 },
  { id: 'tasa_desempleo', decimales: 2 },
  { id: 'saturacion_pct', decimales: 2 },
  { id: 'tasa_admision_pct', decimales: 1 },
  { id: 'tasa_titulacion_pct', decimales: 1 },
  { id: 'pct_matricula_publica', decimales: 1 },
  { id: 'riesgo_ia_score', decimales: 2 },
  { id: 'blindaje_ia_pct', decimales: 2 },
  { id: 'indice_privilegio', decimales: 2 },
  { id: 'pct_nepotismo', decimales: 2 },
  { id: 'pct_contrato', decimales: 2 },
  { id: 'pct_aguinaldo', decimales: 2 },
  { id: 'pct_afore', decimales: 2 },
  { id: 'pct_sgmm', decimales: 2 },
  { id: 'pct_sindicato', decimales: 2 },
  { id: 'pct_materno', decimales: 2 },
  { id: 'pct_corp', decimales: 2 },
  { id: 'pct_pyme', decimales: 2 },
  { id: 'pct_micro', decimales: 2 },
  { id: 'pct_gobierno', decimales: 2 },
  { id: 'pct_home_office', decimales: 2 },
  { id: 'pct_pluriempleo', decimales: 2 },
  { id: 'pct_desarraigo', decimales: 2 },
  { id: 'hrs_hogar', decimales: 2 },
  { id: 'indice_carga_oculta', decimales: 1 },
  { id: 'costo_operativo_estandar_mxn', decimales: 0 },
  { id: 'score_dataroi', decimales: 1 },
  { id: 'pea_activa', decimales: 0 }
];

export async function getLaboratorioDatasetCacheado(
  regionRaw: RegionClave,
  sexoRaw: CodigoGenero
): Promise<LaboratorioPayload> {
  'use cache';
  cacheLife('days');
  cacheTag('dataroi-datos');

  const regionActiva = normalizarRegion(regionRaw);
  const generoActivo: CodigoGenero = [0, 1, 2].includes(Number(sexoRaw)) ? (Number(sexoRaw) as CodigoGenero) : 0;

  const [
    { carreras, metaPipeline, prepaRows, satPrepaRows },
    satelitesRaw,
    seriesRaw,
    perfilEdadRaw,
    costosOcultosRaw
  ] = await Promise.all([
    getCatalogoYMetaCacheado(),
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado(),
    getPerfilEdadAnuiesTodosCacheado(),
    getCostosOcultosTodosCacheado()
  ]);

  const mapaEdadAnuies: Record<string, PerfilEdadAnuiesRow> = {};
  perfilEdadRaw.forEach(r => {
    const k = `${padCve(r.cve_carrera)}_${normalizarRegion(r.region)}_${Number(r.sexo ?? 0)}`;
    mapaEdadAnuies[k] = r;
  });

  const mapaCostosOcultos: Record<string, CostoOcultoCarreraRow> = {};
  costosOcultosRaw.forEach(c => {
    mapaCostosOcultos[padCve(c.cve_carrera)] = c;
  });

  const vDefault = calcularVentanasTemporales(
    seriesRaw.map(r => Number(r.anio)),
    metaPipeline
  );
  const benchPrepaMap = construirBenchmarksPrepaMap(prepaRows, vDefault, satPrepaRows);
  const sueldoPrepaRef =
    benchPrepaMap[regionActiva]?.sueldo_prepa[generoActivo] ?? benchPrepaMap.nacional.sueldo_prepa[0];

  const mapaSat: Record<string, SateliteCulturaRow> = {};
  satelitesRaw.forEach(s => {
    const k = `${padCve(s.cve_carrera)}_${normalizarRegion(s.region)}_${Number(s.sexo ?? 0)}`;
    mapaSat[k] = s;
  });

  const mapaSeries: Record<string, PrediccionRoiRow[]> = {};
  seriesRaw.forEach(r => {
    const cve = padCve(r.cve_carrera);
    const regDest = normalizarRegion(r.cve_ent);
    const sx = Number(r.sexo ?? 0);
    const k = `${cve}_${regDest}_${sx}`;
    if (!mapaSeries[k]) mapaSeries[k] = [];
    mapaSeries[k].push(r);
  });

  const obtenerSerie = (cve: string, reg: RegionClave, sx: CodigoGenero) => {
    const dir = mapaSeries[`${cve}_${reg}_${sx}`];
    if (dir && dir.length > 0) return dir;
    if (sx === 0) {
      return [...(mapaSeries[`${cve}_${reg}_1`] || []), ...(mapaSeries[`${cve}_${reg}_2`] || [])];
    }
    return [];
  };

  const satsValidosCelda = carreras
    .map(c => {
      const cve = padCve(c.cve_carrera);
      const satNac0 = mapaSat[`${cve}_nacional_0`];
      const satC = mapaSat[`${cve}_${regionActiva}_${generoActivo}`];
      if (!esCeldaSateliteValida(satNac0, 'nacional', 0)) return null;
      if (!esCeldaSateliteValida(satC, regionActiva, generoActivo)) return null;
      return satC;
    })
    .filter((s): s is SateliteCulturaRow => s !== null);

  const pesoSatCelda = satsValidosCelda.reduce((a, s) => a + Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)), 0);
  const mediaEstratoCelda =
    pesoSatCelda > 0
      ? Number(
          (
            satsValidosCelda.reduce(
              (a, s) => a + numSeguro(s.indice_privilegio, 2.8) * Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)),
              0
            ) / pesoSatCelda
          ).toFixed(2)
        )
      : 2.80;
  const mediaNepotismoCelda =
    pesoSatCelda > 0
      ? Number(
          (
            satsValidosCelda.reduce(
              (a, s) => a + numSeguro(s.pct_nepotismo, 37.2) * Math.max(1, numSeguro(s.volumen_muestra_nacional, 1)),
              0
            ) / pesoSatCelda
          ).toFixed(1)
        )
      : 37.2;

  const calcularCensoGenero = (soloStemFiltro: boolean): CensoGeneroLaboratorio => {
    let peaAcumHombres = 0;
    let prodSueldoHombres = 0;
    let peaAcumMujeres = 0;
    let prodSueldoMujeres = 0;

    carreras.forEach(c => {
      const cve = padCve(c.cve_carrera);
      const satNac0 = mapaSat[`${cve}_nacional_0`];
      if (!esCeldaSateliteValida(satNac0, 'nacional', 0)) return;

      const sRef0 = obtenerSerie(cve, regionActiva, 0);
      const filaRefStem = sRef0[sRef0.length - 1];
      const esStemCve =
        filaRefStem?.is_stem != null
          ? Boolean(filaRefStem.is_stem)
          : cve.startsWith('05') || cve.startsWith('06') || cve.startsWith('07');
      if (soloStemFiltro && !esStemCve) return;

      const sH = obtenerSerie(cve, regionActiva, 1);
      const sM = obtenerSerie(cve, regionActiva, 2);

      const sHEmp = sH.filter(r => vDefault.aniosEmpleo.includes(Number(r.anio)));
      const sMEmp = sM.filter(r => vDefault.aniosEmpleo.includes(Number(r.anio)));

      if (sHEmp.length > 0) {
        const pH = sHEmp.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0) / sHEmp.length;
        const salH = calcularSueldoConsolidadoCelda(sH, vDefault);
        if (pH > 0 && salH > 0) {
          peaAcumHombres += pH;
          prodSueldoHombres += salH * pH;
        }
      }
      if (sMEmp.length > 0) {
        const pM = sMEmp.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0) / sMEmp.length;
        const salM = calcularSueldoConsolidadoCelda(sM, vDefault);
        if (pM > 0 && salM > 0) {
          peaAcumMujeres += pM;
          prodSueldoMujeres += salM * pM;
        }
      }
    });

    const sumaGeneroPea = peaAcumHombres + peaAcumMujeres;
    const pctMujeresReg = sumaGeneroPea > 0 ? Math.round((peaAcumMujeres / sumaGeneroPea) * 100) : 50;
    const pctHombresReg = 100 - pctMujeresReg;
    const sueldoMedioHombres = peaAcumHombres > 0 ? Math.round(prodSueldoHombres / peaAcumHombres) : 0;
    const sueldoMedioMujeres = peaAcumMujeres > 0 ? Math.round(prodSueldoMujeres / peaAcumMujeres) : 0;
    const brechaGeneroPct =
      sueldoMedioHombres > 0 && sueldoMedioMujeres > 0
        ? Number((((sueldoMedioHombres - sueldoMedioMujeres) / sueldoMedioHombres) * 100).toFixed(1))
        : 0;

    return {
      pctMujeresReg,
      pctHombresReg,
      sueldoMedioHombres,
      sueldoMedioMujeres,
      brechaGeneroPct
    };
  };

  const listaProcesada: LaboratorioFilaItem[] = [];

  carreras.forEach(c => {
    const cve = padCve(c.cve_carrera);
    const satNac0 = mapaSat[`${cve}_nacional_0`];
    if (!esCeldaSateliteValida(satNac0, 'nacional', 0)) return;

    const satCelda = mapaSat[`${cve}_${regionActiva}_${generoActivo}`];
    if (!esCeldaSateliteValida(satCelda, regionActiva, generoActivo)) return;

    const nEnc = numSeguro(satCelda.n_encuestados_reales, 0);

    const serieNacSx = obtenerSerie(cve, 'nacional', generoActivo);
    const sueldoNacRef = calcularSueldoConsolidadoCelda(serieNacSx, vDefault);

    const serieCelda = obtenerSerie(cve, regionActiva, generoActivo);
    const fEmp = serieCelda.filter(r => vDefault.aniosEmpleo.includes(Number(r.anio)));
    const loteEmp = fEmp.length > 0 ? fEmp : serieCelda;

    const sueldoMensual = calcularSueldoConsolidadoCelda(serieCelda, vDefault, sueldoNacRef);
    if (sueldoMensual <= 0) return;

    const peaActiva =
      loteEmp.length > 0
        ? Math.round(loteEmp.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0) / loteEmp.length)
        : numSeguro(satCelda.volumen_muestra_nacional, 1000);

    const sumaPea = loteEmp.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0);
    const sumaDes = loteEmp.reduce((a, b) => a + numSeguro(b.desempleados_reales, 0), 0);
    const tasaDesempleo = sumaPea > 0 ? Number(Math.max(0, (sumaDes / sumaPea) * 100).toFixed(1)) : 3.2;

    const filaRec =
      serieCelda.find(r => Number(r.anio) === vDefault.anioMax) ||
      serieCelda[serieCelda.length - 1] ||
      serieNacSx[serieNacSx.length - 1];
    const saturacionPct = Math.round(numSeguro(filaRec?.indice_saturacion_pct, 92));
    const isStem =
      filaRec?.is_stem != null ? Boolean(filaRec.is_stem) : cve.startsWith('05') || cve.startsWith('06') || cve.startsWith('07');

    const pCont = numSeguro(satCelda.pct_contrato, 65);
    const pAgui = numSeguro(satCelda.pct_aguinaldo, 63);
    const pAfor = numSeguro(satCelda.pct_afore, 55);
    const pPlur = numSeguro(satCelda.pct_pluriempleo, 5.6);
    const pDesa = numSeguro(satCelda.pct_desarraigo, 2.7);
    const pPyme = numSeguro(satCelda.pct_pyme, 30);
    const pCorp = numSeguro(satCelda.pct_corp, 12);
    const pMicro = numSeguro(satCelda.pct_micro, 25);
    const pGob = numSeguro(satCelda.pct_gobierno, 18);
    const pSind = numSeguro(satCelda.pct_sindicato, 15);
    const pSgmm = numSeguro(satCelda.pct_sgmm, 8);
    const pMat = numSeguro(satCelda.pct_materno ?? satNac0.pct_materno, 23);
    const pHo = numSeguro(satCelda.pct_home_office, 3.5);
    const pNep = numSeguro(satCelda.pct_nepotismo, mediaNepotismoCelda);
    const priv = numSeguro(satCelda.indice_privilegio, mediaEstratoCelda);
    const riesgoIA = numSeguro(satCelda.riesgo_ia_score, 40);

    const hrsH = numSeguro(satCelda.hrs_doble_jornada_hombres, 9.6);
    const hrsM = numSeguro(satCelda.hrs_doble_jornada_mujeres, 21.1);
    const hrsHogar = generoActivo === 1 ? hrsH : generoActivo === 2 ? hrsM : Number(((hrsH + hrsM) / 2).toFixed(1));

    const ind = calcularIndicadoresSatelite({
      sat: satCelda,
      sueldoMensual,
      sueldoPrepa: sueldoPrepaRef,
      mediaEstratoContexto: mediaEstratoCelda,
      mediaNepotismoContexto: mediaNepotismoCelda
    });

    const tendencia = clasificarTendenciaRealDinamica(serieCelda.length >= 4 ? serieCelda : serieNacSx, vDefault);

    const evalScore = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: ind.primaPrepaPct,
      Desempleo_Abierto_Pct: tasaDesempleo,
      Saturacion_ANUIES_Pct: saturacionPct,
      Empleo_Calidad_OIT_Pct: ind.calidadOitPct,
      Formalidad_Total_Pct: ind.formalidadTotalPct,
      Meritocracia_Pct: ind.meritocraciaPct,
      Blindaje_IA_Pct: ind.blindajeIAPct,
      Cambio_Real_PostPandemia_Pct: tendencia.cambioRealPct,
      Tendencia_Codigo: tendencia.codigo,
      Empleo_Unico_Pct: ind.pctEmpleoUnico,
      Arraigo_Local_Pct: ind.pctArraigoLocal
    });

    const perfilEdadCelda =
      mapaEdadAnuies[`${cve}_${regionActiva}_${generoActivo}`] ||
      mapaEdadAnuies[`${cve}_${regionActiva}_0`] ||
      null;
    const costoOc = mapaCostosOcultos[cve] || null;

    listaProcesada.push({
      cve_carrera: cve,
      nombre_carrera: c.nombre_ejecutivo || formatearNombreCarreraEjecutivo(cve, c.nombre_carrera),
      nombre_oficial: c.nombre_carrera,
      is_stem: isStem,
      n_encuestados: nEnc,
      pea_activa: peaActiva,
      score_dataroi: Math.round(evalScore.score),
      sueldo_mensual: sueldoMensual,
      sueldo_joven_22_29:
        perfilEdadCelda?.sueldo_joven_22_29 != null && Number.isFinite(Number(perfilEdadCelda.sueldo_joven_22_29))
          ? Math.round(Number(perfilEdadCelda.sueldo_joven_22_29))
          : null,
      prima_prepa_pct: ind.primaPrepaPct,
      calidad_oit_pct: ind.calidadOitPct,
      formalidad_pct: ind.formalidadTotalPct,
      tasa_desempleo: tasaDesempleo,
      saturacion_pct: saturacionPct,
      tasa_admision_pct:
        perfilEdadCelda?.tasa_admision_pct != null && Number.isFinite(Number(perfilEdadCelda.tasa_admision_pct))
          ? Number(Number(perfilEdadCelda.tasa_admision_pct).toFixed(1))
          : null,
      tasa_titulacion_pct:
        perfilEdadCelda?.tasa_titulacion_pct != null && Number.isFinite(Number(perfilEdadCelda.tasa_titulacion_pct))
          ? Number(Number(perfilEdadCelda.tasa_titulacion_pct).toFixed(1))
          : null,
      pct_matricula_publica:
        perfilEdadCelda?.pct_matricula_publica != null && Number.isFinite(Number(perfilEdadCelda.pct_matricula_publica))
          ? Number(Number(perfilEdadCelda.pct_matricula_publica).toFixed(1))
          : null,
      riesgo_ia_score: riesgoIA,
      blindaje_ia_pct: ind.blindajeIAPct,
      indice_privilegio: Number(priv.toFixed(2)),
      pct_nepotismo: Number(pNep.toFixed(1)),
      pct_contrato: Number(pCont.toFixed(1)),
      pct_aguinaldo: Number(pAgui.toFixed(1)),
      pct_afore: Number(pAfor.toFixed(1)),
      pct_sgmm: Number(pSgmm.toFixed(1)),
      pct_sindicato: Number(pSind.toFixed(1)),
      pct_materno: Number(pMat.toFixed(1)),
      pct_corp: Number(pCorp.toFixed(1)),
      pct_pyme: Number(pPyme.toFixed(1)),
      pct_micro: Number(pMicro.toFixed(1)),
      pct_gobierno: Number(pGob.toFixed(1)),
      pct_home_office: Number(pHo.toFixed(1)),
      pct_pluriempleo: Number(pPlur.toFixed(1)),
      pct_desarraigo: Number(pDesa.toFixed(1)),
      hrs_hogar: hrsHogar,
      indice_carga_oculta:
        costoOc?.indice_carga_oculta != null && Number.isFinite(Number(costoOc.indice_carga_oculta))
          ? Math.round(Number(costoOc.indice_carga_oculta))
          : null,
      costo_operativo_estandar_mxn: costoOc ? calcularCostoOcultoROI(costoOc, 'estandar').montoActivo : null
    });
  });

  const mediaVariables: Record<string, number> = {};
  if (listaProcesada.length > 0) {
    VARIABLES_MEDIAS_LAB.forEach(v => {
      const validas = listaProcesada.filter(
        b => b[v.id] !== null && b[v.id] !== undefined && Number.isFinite(Number(b[v.id]))
      );
      if (validas.length === 0) return;
      const sumaPesos = validas.reduce((a, b) => a + Math.max(1, b.pea_activa), 0);
      const prod = validas.reduce((a, b) => a + Number(b[v.id]) * Math.max(1, b.pea_activa), 0);
      mediaVariables[v.id] = Number((prod / sumaPesos).toFixed(v.decimales));
    });
  }

  return {
    region: regionActiva,
    sexo: generoActivo,
    metaPipeline,
    ventanas: vDefault,
    filasActivas: listaProcesada,
    mediaVariables,
    censoGeneroPorStem: {
      all: calcularCensoGenero(false),
      stem: calcularCensoGenero(true)
    }
  };
}

export interface VersusCarreraInicialData {
  satelites: SateliteCulturaRow[];
  series: PrediccionRoiRow[];
  perfilEdadAnuies: PerfilEdadAnuiesRow[];
  costoOcultoResumen: {
    indice_carga_oculta: number;
    categoria_carga: string;
    total_estandar_min_mxn: number;
    total_estandar_max_mxn: number;
    total_supervivencia_min_mxn: number;
    total_supervivencia_max_mxn: number;
    tipo_exposicion_ia: string;
  } | null;
}

export async function getVersusDatosIniciales(listaCves: string[]): Promise<{
  carreras: Record<string, VersusCarreraInicialData>;
  pilaresMediosPorRegSexo: Record<number, Record<string, Record<ClavePilarDataROI, number>>>;
}> {
  const cvesValidas = Array.from(
    new Set(
      listaCves
        .map(s => padCve(s))
        .filter(c => /^\d{6}$/.test(c) && c !== '000000' && c !== '999999')
    )
  ).slice(0, 3);

  const [todosSatelites, todasSeries, todosPerfilEdad, todosCostosOcultos, pilaresMediosPorRegSexo] = await Promise.all([
    getSatelitesTodosCacheado(),
    getPrediccionesRealesTodasCacheado(),
    getPerfilEdadAnuiesTodosCacheado(),
    getCostosOcultosTodosCacheado(),
    getPilaresMediosPorRegSexoCacheado()
  ]);

  const carreras: Record<string, VersusCarreraInicialData> = {};
  cvesValidas.forEach(cvePad => {
    const co = todosCostosOcultos.find(c => c.cve_carrera === cvePad) || null;
    carreras[cvePad] = {
      satelites: todosSatelites.filter(r => r.cve_carrera === cvePad),
      series: todasSeries.filter(r => r.cve_carrera === cvePad),
      perfilEdadAnuies: todosPerfilEdad.filter(r => r.cve_carrera === cvePad),
      costoOcultoResumen: co
        ? {
            indice_carga_oculta: co.indice_carga_oculta,
            categoria_carga: co.categoria_carga,
            total_estandar_min_mxn: co.total_estandar_min_mxn,
            total_estandar_max_mxn: co.total_estandar_max_mxn,
            total_supervivencia_min_mxn: co.total_supervivencia_min_mxn,
            total_supervivencia_max_mxn: co.total_supervivencia_max_mxn,
            tipo_exposicion_ia: co.tipo_exposicion_ia
          }
        : null
    };
  });

  return {
    carreras,
    pilaresMediosPorRegSexo
  };
}
