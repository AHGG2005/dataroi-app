// src/lib/dataroiEngine.ts
// Motor Estadístico y de Datos Único para DataROI México (100% Dinámico · Cero Hardcodeo · Cero Doble Bühlmann · Satélites Prepa)

import type { SupabaseClient } from '@supabase/supabase-js';

export type CodigoGenero = 0 | 1 | 2;
export type RegionClave = 'nacional' | 'norte' | 'noroeste' | 'bajio' | 'centro' | 'sur';
export type CodigoTendencia = 'crecimiento' | 'estable' | 'ajuste' | 'volatil';

export const REGIONES_ORDEN: readonly RegionClave[] = [
  'nacional', 'norte', 'noroeste', 'bajio', 'centro', 'sur'
] as const;

export const MACRO_REGIONES_5: readonly Exclude<RegionClave, 'nacional'>[] = [
  'norte', 'noroeste', 'bajio', 'centro', 'sur'
] as const;

export const EVENTO_DATOS_ACTUALIZADOS = 'dataroi-data-updated';

// Geografía política fija de México (32 entidades federativas en 5 macro-regiones)
export const ESTADOS_POR_REGION: Record<Exclude<RegionClave, 'nacional'>, string[]> = {
  norte: ['02', '05', '08', '19', '26', '28'],
  noroeste: ['03', '10', '18', '25'],
  bajio: ['01', '06', '11', '14', '16', '22', '24', '32'],
  centro: ['09', '13', '15', '17', '21', '29'],
  sur: ['04', '07', '12', '20', '23', '27', '30', '31']
};

// Metadatos puramente geográficos y de diseño (cero cifras económicas)
export const REGIONES_META: Record<RegionClave, {
  nombre: string;
  corto: string;
  estados: string;
  estadosCorto: string;
  colorHex: string;
  badgeActivo: string;
}> = {
  nacional: {
    nombre: 'Nacional (Todo México)',
    corto: 'Todo México',
    estados: 'Promedio de las 32 entidades federativas',
    estadosCorto: 'Promedio de las 32 entidades',
    colorHex: '#2563EB',
    badgeActivo: 'bg-blue-600 text-white border-blue-600'
  },
  norte: {
    nombre: 'Norte / Frontera Industrial',
    corto: 'Norte',
    estados: 'Baja California, Sonora, Chihuahua, Coahuila, Nuevo León, Tamaulipas',
    estadosCorto: 'BC, Coah, Chih, NL, Son, Tamps',
    colorHex: '#4F46E5',
    badgeActivo: 'bg-indigo-600 text-white border-indigo-600'
  },
  noroeste: {
    nombre: 'Noroeste / Corredor Pacífico',
    corto: 'Noroeste',
    estados: 'Baja California Sur, Sinaloa, Durango, Nayarit',
    estadosCorto: 'BCS, Dgo, Nay, Sin',
    colorHex: '#0891B2',
    badgeActivo: 'bg-cyan-600 text-white border-cyan-600'
  },
  bajio: {
    nombre: 'Occidente - Bajío',
    corto: 'Bajío-Occ.',
    estados: 'Jalisco, Guanajuato, Querétaro, Aguascalientes, SLP, Michoacán, Colima, Zacatecas',
    estadosCorto: 'Ags, Col, Gto, Jal, Mich, Qro, SLP, Zac',
    colorHex: '#D97706',
    badgeActivo: 'bg-amber-600 text-white border-amber-600'
  },
  centro: {
    nombre: 'Centro / Valle de México',
    corto: 'Centro',
    estados: 'CDMX, Estado de México, Puebla, Hidalgo, Morelos, Tlaxcala',
    estadosCorto: 'CDMX, Edomex, Hgo, Mor, Pue, Tlax',
    colorHex: '#7C3AED',
    badgeActivo: 'bg-purple-600 text-white border-purple-600'
  },
  sur: {
    nombre: 'Sur - Sureste / Golfo',
    corto: 'Sur-Sureste',
    estados: 'Veracruz, Tabasco, Campeche, Yucatán, Quintana Roo, Chiapas, Oaxaca, Guerrero',
    estadosCorto: 'Camp, Chis, Gro, Oax, Q.Roo, Tab, Ver, Yuc',
    colorHex: '#059669',
    badgeActivo: 'bg-emerald-600 text-white border-emerald-600'
  }
};

// ============================================================================
// INTERFACES DE TABLAS SUPABASE
// ============================================================================
export interface DimCarreraRow {
  cve_carrera: string;
  nombre_carrera: string;
  cve_4_digitos?: string;
  nombre_ejecutivo?: string | null;
  semestres_default?: number | null;
  capex_mxn?: number | null;
}

export type TipoExposicionIA = 'automatizacion' | 'aumentacion' | 'resiliente';

export interface BenchmarkPrepaRow {
  anio: number;
  region: string;
  sexo: number;
  sueldo_promedio_mensual: number;
  sueldo_joven_22_29?: number | null;
  sueldo_30_mas?: number | null;
  formalidad_pct: number | null;
  tasa_desempleo_pct?: number | null;
  n_encuestados?: number | null;
}

export interface SatelitePrepaRow {
  region: string;
  sexo: number;
  n_encuestados_reales: number;
  n_efectivo_kish: number;
  volumen_muestra_nacional: number;
  pct_micro: number;
  pct_pyme: number;
  pct_corp: number;
  pct_gobierno: number;
  pct_home_office: number;
  pct_nepotismo: number;
  pct_pluriempleo: number;
  pct_medio_tiempo: number;
  pct_desarraigo: number;
  pct_contrato: number;
  pct_sindicato: number;
  pct_aguinaldo: number;
  pct_afore: number;
  pct_sgmm: number;
  pct_materno: number;
  pct_formalidad_inegi?: number | null;
  indice_privilegio: number;
  hrs_doble_jornada_hombres: number;
  hrs_doble_jornada_mujeres: number;
  brecha_genero_hogar_hrs: number;
}

export interface SateliteCulturaRow extends SatelitePrepaRow {
  cve_carrera: string;
  riesgo_ia_score: number;
  tipo_exposicion_ia?: TipoExposicionIA | null;
}

export interface PrediccionRoiRow {
  cve_carrera: string;
  cve_ent: string;
  anio: number;
  sexo: number;
  is_stem?: number | boolean | null;
  poblacion_activa_total: number;
  desempleados_reales: number;
  sueldo_promedio_mensual: number;
  indice_saturacion_pct: number;
  tasa_desempleo?: number | null;
  sueldo_peor_escenario?: number | null;
  sueldo_mejor_escenario?: number | null;
  tipo_dato?: string;
}

export interface PerfilEdadAnuiesRow {
  cve_carrera: string;
  region: string;
  sexo: number;
  sueldo_joven_22_29: number | null;
  sueldo_consolidado_30_40: number | null;
  sueldo_senior_41_mas: number | null;
  sueldo_p25_mensual?: number | null;
  sueldo_p50_mediana?: number | null;
  sueldo_p75_mensual?: number | null;
  n_joven_22_29: number;
  n_consolidado_30_40: number;
  n_senior_41_mas: number;
  factor_salario_joven: number | null;
  lugares_ofertados_anual: number | null;
  solicitudes_anual: number | null;
  nuevo_ingreso_anual: number | null;
  egresados_anual: number | null;
  titulados_anual: number | null;
  tasa_admision_pct: number | null;
  tasa_titulacion_pct: number | null;
  pct_matricula_publica: number | null;
}

export interface CostoOcultoCarreraRow {
  cve_carrera: string;
  indice_carga_oculta: number;
  categoria_carga: string;
  inversion_inicial_min_mxn: number;
  inversion_inicial_max_mxn: number;
  gasto_semestral_min_mxn: number;
  gasto_semestral_max_mxn: number;
  total_estandar_min_mxn: number;
  total_estandar_max_mxn: number;
  total_supervivencia_min_mxn: number;
  total_supervivencia_max_mxn: number;
  etapa_pico_gasto: string;
  sensibilidad_macro: string;
  req_tecnologia_software: string;
  req_materiales_instrumental: string;
  req_uniformes_epp_bioseguridad: string;
  req_practicas_salidas_otros: string;
  gastos_trampa: string;
  estrategias_ahorro_mx: string;
  explicacion_extendida: string;
  categoria_riesgo_ia: string;
  tipo_exposicion_ia: TipoExposicionIA;
  justificacion_ia_mx: string;
}

export interface SatelitePrepaComputado extends SatelitePrepaRow {
  formalidad_total_pct: number;
  formalidad_contractual_pct: number;
  calidad_oit_pct: number;
  hrs_hogar_activa: number;
}

export type SatelitesPrepaMap = Record<RegionClave, Record<CodigoGenero, SatelitePrepaComputado | null>>;

export interface CostosEscenarioROI {
  publica: { colegiatura_mensual: number; titulacion: number };
  privada_media: { colegiatura_mensual: number; titulacion: number };
  privada_elite: { colegiatura_mensual: number; titulacion: number };
}

export const DATAROI_VERSION_ACTUAL = 'v1.1.7';
export const ANIO_ESTUDIO_COSTOS = 2026;
export const FECHA_REVISION_IA = 'diciembre de 2026';

export interface MetaPipelineInfo {
  anio_inicio: number;
  ultimo_anio: number;
  ultimo_trimestre: number;
  etiqueta_corte: string;
  etiqueta_pesos_base: string;
  inpc_base: number | null;
  costos_roi: CostosEscenarioROI;
  canasta_alimentaria_urbana?: number | null;
  canasta_completa_urbana?: number | null;
  canasta_alimentaria_rural?: number | null;
  canasta_completa_rural?: number | null;
  etiqueta_canasta?: string | null;
  version?: string | null;
  updated_at?: string | null;
}

export interface BenchmarkPrepaRegional {
  sueldo_prepa: Record<CodigoGenero, number>;
  sueldo_prepa_joven: Record<CodigoGenero, number>;
  sueldo_prepa_30_mas: Record<CodigoGenero, number>;
  formalidad_prepa_pct: Record<CodigoGenero, number>;
  formalidad_contractual_prepa_pct: Record<CodigoGenero, number>;
  calidad_oit_prepa_pct: Record<CodigoGenero, number | null>;
  desempleo_prepa_pct: Record<CodigoGenero, number | null>;
  historico_por_sexo: Record<CodigoGenero, Record<number, number>>;
}

export type BenchmarksPrepaMap = Record<RegionClave, BenchmarkPrepaRegional>;

export interface VentanasTemporales {
  aniosOrdenados: number[];
  anioMin: number;
  anioMax: number;
  aniosCierre: number[];
  aniosEmpleo: number[];
  aniosBaseTendencia: number[];
  anioPostInicio: number;
  rangoTexto: string;
  cierreTexto: string;
}

export const COSTOS_ROI_DEFAULT: CostosEscenarioROI = {
  publica: { colegiatura_mensual: 300, titulacion: 8500 },
  privada_media: { colegiatura_mensual: 6500, titulacion: 22000 },
  privada_elite: { colegiatura_mensual: 24000, titulacion: 28000 }
};

export interface OpcionesCargaSupabase {
  lanzarEnError?: boolean;
}

// Único fallback de red para Preparatoria (solo se usa si Supabase no responde o las tablas están vacías)
export const PREPA_FALLBACK_EMERGENCIA: {
  sueldo_prepa: Record<CodigoGenero, number>;
  formalidad_prepa_pct: number;
} = {
  sueldo_prepa: { 0: 11505, 1: 12357, 2: 10030 },
  formalidad_prepa_pct: 53.3
};

export const META_PIPELINE_FALLBACK: MetaPipelineInfo = {
  anio_inicio: 2021,
  ultimo_anio: 2026,
  ultimo_trimestre: 3,
  etiqueta_corte: '2026 Q3',
  etiqueta_pesos_base: 'Pesos constantes 2026 Q3',
  inpc_base: 145.5687,
  costos_roi: COSTOS_ROI_DEFAULT,
  canasta_alimentaria_urbana: 2566.3,
  canasta_completa_urbana: 4913.69,
  canasta_alimentaria_rural: 1915.48,
  canasta_completa_rural: 3521.27,
  etiqueta_canasta: '2026 Q3 (Jul–Sep 2026)',
  version: DATAROI_VERSION_ACTUAL,
  updated_at: null
};

export const SEMESTRES_DEFAULT_POR_CARRERA: Record<string, number> = {
  '091100': 12,
  '091200': 12,
  '073100': 10,
  '093100': 10,
  '082100': 10
};

export function obtenerSemestresDefault(cve: string, semestresDesdeDB?: number | null): number {
  const cvePad = padCve(cve);
  const esperado = SEMESTRES_DEFAULT_POR_CARRERA[cvePad];
  if (typeof semestresDesdeDB === 'number' && Number.isFinite(semestresDesdeDB) && semestresDesdeDB >= 4 && semestresDesdeDB <= 16) {
    // Si la BD aun conserva el 9 legado en carreras de 10/12 semestres, respeta el estandar real
    if (semestresDesdeDB === 9 && esperado && esperado !== 9) {
      return esperado;
    }
    return Math.round(semestresDesdeDB);
  }
  return esperado || 9;
}

// ============================================================================
// UTILIDADES DE NORMALIZACIÓN Y PAGINACIÓN DETERMINISTA DE SUPABASE
// ============================================================================
export function padCve(cve: unknown): string {
  return String(cve ?? '').trim().replace(/\.0$/, '').padStart(6, '0');
}

export function numSeguro(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function obtenerMensajeError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) return msg;
  }
  return fallback;
}

export function normalizarRegion(entRaw: unknown): RegionClave {
  const s = String(entRaw ?? 'nacional').toLowerCase().trim();
  if (s === '0' || s === '00' || s === 'nacional') return 'nacional';
  if ((REGIONES_ORDEN as readonly string[]).includes(s)) return s as RegionClave;
  const pad = s.padStart(2, '0');
  const encontrada = Object.entries(ESTADOS_POR_REGION).find(([, lista]) => lista.includes(pad));
  return encontrada ? (encontrada[0] as RegionClave) : 'nacional';
}

export interface SupabasePaginatedQueryResult {
  data: readonly unknown[] | null;
  error: { message: string } | null;
}

export interface SupabaseRangeQuery {
  range: (from: number, to: number) => PromiseLike<SupabasePaginatedQueryResult>;
}

export async function descargarTodoPaginado<T = Record<string, unknown>>(
  construirQuery: () => SupabaseRangeQuery,
  pageSize = 1000,
  opciones?: OpcionesCargaSupabase
): Promise<T[]> {
  let acumulado: T[] = [];
  let desde = 0;
  while (true) {
    const { data, error } = await construirQuery().range(desde, desde + pageSize - 1);
    if (error) {
      if (opciones?.lanzarEnError) {
        throw new Error(`Error en descarga paginada Supabase (offset ${desde}): ${error.message}`);
      }
      console.error('Error en descarga paginada Supabase:', error.message);
      break;
    }
    if (!data || data.length === 0) break;
    acumulado = acumulado.concat(data as unknown as T[]);
    if (data.length < pageSize) break;
    desde += pageSize;
  }
  return acumulado;
}

// ============================================================================
// CARGADORES DE METADATOS Y BENCHMARKS DESDE SUPABASE
// ============================================================================
export async function cargarMetaPipeline(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<MetaPipelineInfo> {
  try {
    const { data, error } = await client
      .from('meta_pipeline')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      if (opciones?.lanzarEnError) {
        throw new Error(`Error consultando meta_pipeline: ${error.message}`);
      }
      return META_PIPELINE_FALLBACK;
    }
    if (!data) {
      if (opciones?.lanzarEnError) {
        throw new Error('meta_pipeline devolvió 0 filas; se aborta para no envenenar caché.');
      }
      return META_PIPELINE_FALLBACK;
    }

    const cRoi = data.costos_roi || {};
    const anioInicioRes = numSeguro(data.anio_inicio, META_PIPELINE_FALLBACK.anio_inicio);
    const ultimoAnioRes = numSeguro(data.ultimo_anio, META_PIPELINE_FALLBACK.ultimo_anio);
    const ultimoTrimRes = numSeguro(data.ultimo_trimestre, META_PIPELINE_FALLBACK.ultimo_trimestre);
    return {
      anio_inicio: anioInicioRes,
      ultimo_anio: ultimoAnioRes,
      ultimo_trimestre: ultimoTrimRes,
      etiqueta_corte: String(data.etiqueta_corte || `${ultimoAnioRes} Q${ultimoTrimRes}`),
      etiqueta_pesos_base: String(
        data.etiqueta_pesos_base || `Pesos constantes ${ultimoAnioRes} Q${ultimoTrimRes}`
      ),
      inpc_base: data.inpc_base != null ? Number(data.inpc_base) : null,
      costos_roi: {
        publica: {
          colegiatura_mensual: numSeguro(cRoi?.publica?.colegiatura_mensual, COSTOS_ROI_DEFAULT.publica.colegiatura_mensual),
          titulacion: numSeguro(cRoi?.publica?.titulacion, COSTOS_ROI_DEFAULT.publica.titulacion)
        },
        privada_media: {
          colegiatura_mensual: numSeguro(cRoi?.privada_media?.colegiatura_mensual, COSTOS_ROI_DEFAULT.privada_media.colegiatura_mensual),
          titulacion: numSeguro(cRoi?.privada_media?.titulacion, COSTOS_ROI_DEFAULT.privada_media.titulacion)
        },
        privada_elite: {
          colegiatura_mensual: numSeguro(cRoi?.privada_elite?.colegiatura_mensual, COSTOS_ROI_DEFAULT.privada_elite.colegiatura_mensual),
          titulacion: numSeguro(cRoi?.privada_elite?.titulacion, COSTOS_ROI_DEFAULT.privada_elite.titulacion)
        }
      },
      canasta_alimentaria_urbana: data.canasta_alimentaria_urbana != null ? Number(data.canasta_alimentaria_urbana) : null,
      canasta_completa_urbana: data.canasta_completa_urbana != null ? Number(data.canasta_completa_urbana) : null,
      canasta_alimentaria_rural: data.canasta_alimentaria_rural != null ? Number(data.canasta_alimentaria_rural) : null,
      canasta_completa_rural: data.canasta_completa_rural != null ? Number(data.canasta_completa_rural) : null,
      etiqueta_canasta: data.etiqueta_canasta != null ? String(data.etiqueta_canasta) : null,
      version: data.version != null ? String(data.version) : DATAROI_VERSION_ACTUAL,
      updated_at: data.updated_at != null ? String(data.updated_at) : null
    };
  } catch (err) {
    if (opciones?.lanzarEnError) throw err;
    return META_PIPELINE_FALLBACK;
  }
}

export async function cargarBenchmarksPrepaRows(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<BenchmarkPrepaRow[]> {
  return descargarTodoPaginado<BenchmarkPrepaRow>(
    () =>
      client
        .from('benchmarks_prepa')
        .select('*')
        .order('anio', { ascending: true })
        .order('region', { ascending: true })
        .order('sexo', { ascending: true }),
    1000,
    opciones
  );
}

export async function cargarSatelitesPrepaRows(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<SatelitePrepaRow[]> {
  try {
    const { data, error } = await client
      .from('satelites_prepa')
      .select('*')
      .order('region', { ascending: true })
      .order('sexo', { ascending: true });
    if (error) {
      if (opciones?.lanzarEnError) {
        throw new Error(`Error consultando satelites_prepa: ${error.message}`);
      }
      return [];
    }
    return (data || []) as SatelitePrepaRow[];
  } catch (err) {
    if (opciones?.lanzarEnError) throw err;
    return [];
  }
}

export async function cargarPerfilEdadAnuiesRows(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<PerfilEdadAnuiesRow[]> {
  try {
    return await descargarTodoPaginado<PerfilEdadAnuiesRow>(
      () =>
        client
          .from('perfil_edad_anuies')
          .select('*')
          .order('cve_carrera', { ascending: true })
          .order('region', { ascending: true })
          .order('sexo', { ascending: true }),
      1000,
      opciones
    );
  } catch (err) {
    if (opciones?.lanzarEnError) throw err;
    return [];
  }
}

export async function cargarCostosOcultosRows(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<CostoOcultoCarreraRow[]> {
  try {
    const { data, error } = await client
      .from('costos_ocultos_carrera')
      .select('*')
      .order('cve_carrera', { ascending: true });
    if (error) {
      if (opciones?.lanzarEnError) {
        throw new Error(`Error consultando costos_ocultos_carrera: ${error.message}`);
      }
      return [];
    }
    return (data || []).map(r => ({
      ...(r as CostoOcultoCarreraRow),
      cve_carrera: padCve((r as { cve_carrera?: unknown }).cve_carrera)
    }));
  } catch (err) {
    if (opciones?.lanzarEnError) throw err;
    return [];
  }
}

export async function cargarCatalogoCarreras(
  client: SupabaseClient,
  opciones?: OpcionesCargaSupabase
): Promise<DimCarreraRow[]> {
  const { data, error } = await client
    .from('dim_carreras')
    .select('cve_carrera, nombre_carrera, cve_4_digitos, nombre_ejecutivo, semestres_default, capex_mxn')
    .order('cve_carrera', { ascending: true });

  if (error || !data) {
    if (opciones?.lanzarEnError) {
      throw new Error(`Error consultando dim_carreras: ${error?.message || 'sin registros completos'}`);
    }
    const resBasic = await client
      .from('dim_carreras')
      .select('cve_carrera, nombre_carrera')
      .order('cve_carrera', { ascending: true });
    if (resBasic.error && opciones?.lanzarEnError) {
      throw new Error(`Error consultando dim_carreras: ${resBasic.error.message}`);
    }
    return (resBasic.data || [])
      .map(r => ({ ...(r as DimCarreraRow), cve_carrera: padCve((r as { cve_carrera?: unknown }).cve_carrera) }))
      .filter((r: DimCarreraRow) => r.cve_carrera !== '999999');
  }

  return (data as DimCarreraRow[])
    .map(r => ({ ...r, cve_carrera: padCve(r.cve_carrera) }))
    .filter(r => r.cve_carrera !== '999999');
}

// ============================================================================
// MOTOR TEMPORAL DINÁMICO (NUNCA CONGELA 2021–2026)
// ============================================================================
export function calcularVentanasTemporales(
  aniosPresentes: number[],
  meta?: MetaPipelineInfo | null
): VentanasTemporales {
  const unicos = Array.from(new Set(aniosPresentes.filter(a => Number.isFinite(a) && a >= 2000))).sort((a, b) => a - b);

  const anioMin = unicos.length > 0 ? unicos[0] : (meta?.anio_inicio ?? META_PIPELINE_FALLBACK.anio_inicio);
  const anioMax = unicos.length > 0 ? unicos[unicos.length - 1] : (meta?.ultimo_anio ?? META_PIPELINE_FALLBACK.ultimo_anio);
  const aniosOrdenados = unicos.length > 0
    ? unicos
    : Array.from({ length: Math.max(1, anioMax - anioMin + 1) }, (_, i) => anioMin + i);

  const aniosCierre = aniosOrdenados.length >= 2
    ? [aniosOrdenados[aniosOrdenados.length - 2], aniosOrdenados[aniosOrdenados.length - 1]]
    : [anioMax];

  const anioPostInicio = Math.max(anioMin + 1, anioMax - 4);
  const aniosEmpleo = aniosOrdenados.filter(a => a >= anioPostInicio && a <= anioMax);
  const aniosEmpleoSeguro = aniosEmpleo.length > 0 ? aniosEmpleo : aniosOrdenados;

  const aniosBaseTendencia = aniosEmpleoSeguro.length >= 4
    ? [aniosEmpleoSeguro[0], aniosEmpleoSeguro[1]]
    : [aniosOrdenados[0]];

  return {
    aniosOrdenados,
    anioMin,
    anioMax,
    aniosCierre,
    aniosEmpleo: aniosEmpleoSeguro,
    aniosBaseTendencia,
    anioPostInicio,
    rangoTexto: `${anioMin}–${anioMax}`,
    cierreTexto: aniosCierre.length >= 2 ? `${aniosCierre[0]}–${aniosCierre[aniosCierre.length - 1]}` : String(anioMax)
  };
}

// ============================================================================
// CONSTRUCCIÓN DINÁMICA DE SATÉLITES Y BENCHMARKS DE PREPARATORIA
// ============================================================================
export function construirSatelitesPrepaMap(rows: SatelitePrepaRow[]): SatelitesPrepaMap {
  const mapa = {} as SatelitesPrepaMap;
  REGIONES_ORDEN.forEach(reg => {
    mapa[reg] = { 0: null, 1: null, 2: null };
  });

  rows.forEach(raw => {
    const reg = normalizarRegion(raw.region);
    const sx = Number(raw.sexo ?? 0) as CodigoGenero;
    if (![0, 1, 2].includes(sx)) return;

    const pCont = numSeguro(raw.pct_contrato, 0);
    const pAgui = numSeguro(raw.pct_aguinaldo, 0);
    const pAfor = numSeguro(raw.pct_afore, 0);
    const pPlur = numSeguro(raw.pct_pluriempleo, 0);
    const hrsH = numSeguro(raw.hrs_doble_jornada_hombres, 0);
    const hrsM = numSeguro(raw.hrs_doble_jornada_mujeres, 0);

    const formalidad_contractual_pct = Number((pCont * 0.45 + pAgui * 0.30 + pAfor * 0.25).toFixed(1));
    const formalidad_total_pct =
      raw.pct_formalidad_inegi != null && Number.isFinite(Number(raw.pct_formalidad_inegi))
        ? Number(Number(raw.pct_formalidad_inegi).toFixed(1))
        : formalidad_contractual_pct;
    const rawCalidadOit = (Math.min(pCont, pAfor) * 0.70 + pCont * 0.30) * (1 - pPlur / 200);
    const calidad_oit_pct = Number(Math.min(rawCalidadOit, formalidad_contractual_pct, formalidad_total_pct).toFixed(1));
    const hrs_hogar_activa = sx === 1 ? hrsH : sx === 2 ? hrsM : Number(((hrsH + hrsM) / 2).toFixed(1));

    mapa[reg][sx] = {
      ...raw,
      region: reg,
      sexo: sx,
      formalidad_total_pct,
      formalidad_contractual_pct,
      calidad_oit_pct,
      hrs_hogar_activa
    };
  });

  return mapa;
}

export function construirBenchmarksPrepaMap(
  rows: BenchmarkPrepaRow[],
  ventanas?: VentanasTemporales,
  satelitesPrepaRows?: SatelitePrepaRow[]
): BenchmarksPrepaMap {
  const aniosEnRows = rows.map(r => Number(r.anio)).filter(a => Number.isFinite(a));
  const v = ventanas || calcularVentanasTemporales(aniosEnRows);
  const satPrepaMap = satelitesPrepaRows && satelitesPrepaRows.length > 0
    ? construirSatelitesPrepaMap(satelitesPrepaRows)
    : null;

  const resultado = {} as BenchmarksPrepaMap;

  REGIONES_ORDEN.forEach(reg => {
    const sueldo_prepa: Record<CodigoGenero, number> = { ...PREPA_FALLBACK_EMERGENCIA.sueldo_prepa };
    const sueldo_prepa_joven: Record<CodigoGenero, number> = { ...PREPA_FALLBACK_EMERGENCIA.sueldo_prepa };
    const sueldo_prepa_30_mas: Record<CodigoGenero, number> = { ...PREPA_FALLBACK_EMERGENCIA.sueldo_prepa };
    const formalidad_prepa_pct: Record<CodigoGenero, number> = {
      0: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct,
      1: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct,
      2: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct
    };
    const formalidad_contractual_prepa_pct: Record<CodigoGenero, number> = {
      0: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct,
      1: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct,
      2: PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct
    };
    const tieneFormalidad: Record<CodigoGenero, boolean> = { 0: false, 1: false, 2: false };
    const tieneFormalidadContractual: Record<CodigoGenero, boolean> = { 0: false, 1: false, 2: false };
    const calidad_oit_prepa_pct: Record<CodigoGenero, number | null> = { 0: null, 1: null, 2: null };
    const desempleo_prepa_pct: Record<CodigoGenero, number | null> = { 0: null, 1: null, 2: null };
    const historico_por_sexo: Record<CodigoGenero, Record<number, number>> = { 0: {}, 1: {}, 2: {} };

    ([0, 1, 2] as CodigoGenero[]).forEach(sx => {
      const filas = rows
        .filter(r => normalizarRegion(r.region) === reg && Number(r.sexo) === sx)
        .sort((a, b) => Number(a.anio) - Number(b.anio));

      if (filas.length > 0) {
        filas.forEach(f => {
          const val = Math.round(Number(f.sueldo_promedio_mensual || 0));
          if (val > 0) historico_por_sexo[sx][Number(f.anio)] = val;
        });

        const filasCierre = filas.filter(f => v.aniosCierre.includes(Number(f.anio)) && Number(f.sueldo_promedio_mensual) > 0);
        const lote = filasCierre.length > 0 ? filasCierre : filas.slice(-2);
        const sueldoProm = lote.reduce((acc, f) => acc + Number(f.sueldo_promedio_mensual || 0), 0) / lote.length;
        if (sueldoProm > 0) {
          sueldo_prepa[sx] = Math.round(sueldoProm);
          sueldo_prepa_joven[sx] = sueldo_prepa[sx];
          sueldo_prepa_30_mas[sx] = sueldo_prepa[sx];
        }

        const loteJovenCierre = filas.filter(f => v.aniosCierre.includes(Number(f.anio)) && Number(f.sueldo_joven_22_29 || 0) > 0);
        const loteJoven = loteJovenCierre.length > 0 ? loteJovenCierre : filas.filter(f => Number(f.sueldo_joven_22_29 || 0) > 0);
        if (loteJoven.length > 0) {
          sueldo_prepa_joven[sx] = Math.round(
            loteJoven.reduce((acc, f) => acc + Number(f.sueldo_joven_22_29 || 0), 0) / loteJoven.length
          );
        }

        const lote30Cierre = filas.filter(f => v.aniosCierre.includes(Number(f.anio)) && Number(f.sueldo_30_mas || 0) > 0);
        const lote30 = lote30Cierre.length > 0 ? lote30Cierre : filas.filter(f => Number(f.sueldo_30_mas || 0) > 0);
        if (lote30.length > 0) {
          sueldo_prepa_30_mas[sx] = Math.round(
            lote30.reduce((acc, f) => acc + Number(f.sueldo_30_mas || 0), 0) / lote30.length
          );
        }

        const ultimaConForm = [...filas].reverse().find(f => f.formalidad_pct != null && Number(f.formalidad_pct) > 0);
        if (ultimaConForm) {
          formalidad_prepa_pct[sx] = Number(Number(ultimaConForm.formalidad_pct).toFixed(1));
          tieneFormalidad[sx] = true;
        }

        const filasDesemp = filas.filter(
          f => v.aniosEmpleo.includes(Number(f.anio)) && f.tasa_desempleo_pct != null && Number.isFinite(Number(f.tasa_desempleo_pct))
        );
        const loteDes = filasDesemp.length > 0
          ? filasDesemp
          : filas.filter(f => f.tasa_desempleo_pct != null && Number.isFinite(Number(f.tasa_desempleo_pct)));
        if (loteDes.length > 0) {
          const sumW = loteDes.reduce((acc, f) => acc + Math.max(0, Number(f.n_encuestados || 0)), 0);
          const promDes = sumW > 0
            ? loteDes.reduce((acc, f) => acc + Number(f.tasa_desempleo_pct) * Math.max(0, Number(f.n_encuestados || 0)), 0) / sumW
            : loteDes.reduce((acc, f) => acc + Number(f.tasa_desempleo_pct), 0) / loteDes.length;
          desempleo_prepa_pct[sx] = Number(promDes.toFixed(1));
        }
      }

      // Formalidad oficial INEGI (emp_ppal == 2) como titular + cobertura contractual subordinada (45/30/25) aparte
      const satP = satPrepaMap?.[reg]?.[sx];
      if (satP) {
        if (satP.pct_formalidad_inegi != null && Number.isFinite(Number(satP.pct_formalidad_inegi))) {
          formalidad_prepa_pct[sx] = Number(Number(satP.pct_formalidad_inegi).toFixed(1));
          tieneFormalidad[sx] = true;
        } else if (!tieneFormalidad[sx]) {
          formalidad_prepa_pct[sx] = satP.formalidad_total_pct;
          tieneFormalidad[sx] = true;
        }
        formalidad_contractual_prepa_pct[sx] = satP.formalidad_contractual_pct;
        tieneFormalidadContractual[sx] = true;
        calidad_oit_prepa_pct[sx] = satP.calidad_oit_pct;
      } else if (tieneFormalidad[sx]) {
        formalidad_contractual_prepa_pct[sx] = formalidad_prepa_pct[sx];
      }
    });

    if (!tieneFormalidad[1] && tieneFormalidad[0]) formalidad_prepa_pct[1] = formalidad_prepa_pct[0];
    if (!tieneFormalidad[2] && tieneFormalidad[0]) formalidad_prepa_pct[2] = formalidad_prepa_pct[0];
    if (!tieneFormalidadContractual[1] && tieneFormalidadContractual[0]) {
      formalidad_contractual_prepa_pct[1] = formalidad_contractual_prepa_pct[0];
    }
    if (!tieneFormalidadContractual[2] && tieneFormalidadContractual[0]) {
      formalidad_contractual_prepa_pct[2] = formalidad_contractual_prepa_pct[0];
    }

    resultado[reg] = {
      sueldo_prepa,
      sueldo_prepa_joven,
      sueldo_prepa_30_mas,
      formalidad_prepa_pct,
      formalidad_contractual_prepa_pct,
      calidad_oit_prepa_pct,
      desempleo_prepa_pct,
      historico_por_sexo
    };
  });

  return resultado;
}

// ============================================================================
// VALIDACIÓN UNIFICADA DE CELDAS (MISMA REGLA EN LAS 4 PÁGINAS Y EN VERSUS)
// ============================================================================
export type CeldaSateliteValidable = {
  n_encuestados_reales?: number | null;
  n_efectivo_kish?: number | null;
};

export function esCeldaSateliteValida(
  sat: CeldaSateliteValidable | null | undefined,
  region: string,
  sexo: CodigoGenero
): boolean {
  if (!sat) return false;
  const nReal = numSeguro(sat.n_encuestados_reales, 0);
  const hasKish = sat.n_efectivo_kish != null;
  const nKish = numSeguro(sat.n_efectivo_kish, 0);

  if (region === 'nacional') {
    if (sexo === 0) return nReal >= 180 && (!hasKish || nKish >= 80);
    return nReal >= 25 && (!hasKish || nKish >= 18);
  }
  const minN = sexo === 0 ? 30 : 25;
  return nReal >= minN && nKish >= 18;
}

// ============================================================================
// CÁLCULO SALARIAL CONSOLIDADO (SIN DOBLE BÜHLMANN)
// ============================================================================
export type FilaSueldoPonderable = {
  anio?: number | string | null;
  sueldo_promedio_mensual?: number | null;
  sueldo?: number | null;
  poblacion_activa_total?: number | null;
};

export function calcularSueldoPonderado(filas: readonly FilaSueldoPonderable[]): number {
  const validas = filas.filter(r => Number(r.sueldo_promedio_mensual || 0) > 0);
  if (validas.length === 0) return 0;
  const sumaPob = validas.reduce((acc, r) => acc + Math.max(1, Number(r.poblacion_activa_total || 1)), 0);
  if (sumaPob <= 0) return 0;
  return validas.reduce(
    (acc, r) => acc + Number(r.sueldo_promedio_mensual) * Math.max(1, Number(r.poblacion_activa_total || 1)),
    0
  ) / sumaPob;
}

export function calcularSueldoConsolidadoCelda(
  filasCelda: readonly FilaSueldoPonderable[],
  ventanas: VentanasTemporales,
  sueldoFallback = 0
): number {
  const filasCierre = filasCelda.filter(
    r => ventanas.aniosCierre.includes(Number(r.anio)) && Number(r.sueldo_promedio_mensual || 0) > 0
  );
  const lote = filasCierre.length > 0
    ? filasCierre
    : filasCelda.filter(r => Number(r.sueldo_promedio_mensual || 0) > 0);

  const prom = calcularSueldoPonderado(lote);
  return prom > 0 ? Math.round(prom) : Math.round(sueldoFallback);
}

// ============================================================================
// CLASIFICADOR ÚNICO DE TENDENCIA REAL (100% DINÁMICO CON VENTANAS)
// ============================================================================
export function clasificarTendenciaRealDinamica(
  filasReales: readonly FilaSueldoPonderable[],
  ventanas?: VentanasTemporales
): {
  etiqueta: string;
  codigo: CodigoTendencia;
  sueldoBase: number;
  sueldoReciente: number;
  cambioRealPct: number;
  pendienteAnualPct: number;
} {
  const porAnioMap: Record<number, { prod: number; peso: number }> = {};
  filasReales.forEach(r => {
    const a = Number(r.anio);
    const s = Number(r.sueldo_promedio_mensual ?? r.sueldo ?? 0);
    const p = Math.max(1, Number(r.poblacion_activa_total || 1));
    if (Number.isFinite(a) && s > 0) {
      if (!porAnioMap[a]) porAnioMap[a] = { prod: 0, peso: 0 };
      porAnioMap[a].prod += s * p;
      porAnioMap[a].peso += p;
    }
  });

  const anios = Object.keys(porAnioMap).map(Number).sort((a, b) => a - b);
  if (anios.length < 4) {
    const sUnico = anios.length > 0 ? Math.round(porAnioMap[anios[anios.length - 1]].prod / porAnioMap[anios[anios.length - 1]].peso) : 0;
    return {
      etiqueta: 'Estable',
      codigo: 'estable',
      sueldoBase: sUnico,
      sueldoReciente: sUnico,
      cambioRealPct: 0,
      pendienteAnualPct: 0
    };
  }

  const v = ventanas || calcularVentanasTemporales(anios);
  const sueldos = anios.map(a => porAnioMap[a].prod / porAnioMap[a].peso);

  let maxSalto = 0;
  for (let i = 1; i < sueldos.length; i++) {
    const salto = Math.abs(sueldos[i] - sueldos[i - 1]) / sueldos[i - 1];
    if (salto > maxSalto) maxSalto = salto;
  }

  const media = sueldos.reduce((a, b) => a + b, 0) / sueldos.length;
  const varianza = sueldos.reduce((a, b) => a + Math.pow(b - media, 2), 0) / sueldos.length;
  const cv = Math.sqrt(varianza) / (media || 1);

  const ptsBase = anios.filter(a => v.aniosBaseTendencia.includes(a)).map(a => porAnioMap[a].prod / porAnioMap[a].peso);
  const ptsRec = anios.filter(a => v.aniosCierre.includes(a)).map(a => porAnioMap[a].prod / porAnioMap[a].peso);

  const sueldoBase = ptsBase.length > 0 ? ptsBase.reduce((a, b) => a + b, 0) / ptsBase.length : sueldos[0];
  const sueldoRec = ptsRec.length > 0 ? ptsRec.reduce((a, b) => a + b, 0) / ptsRec.length : sueldos[sueldos.length - 1];

  const crecRealAcum = sueldoBase > 0 ? (sueldoRec - sueldoBase) / sueldoBase : 0;
  const cambioRealPct = Number((crecRealAcum * 100).toFixed(1));

  const aniosPost = anios.filter(a => a >= v.anioPostInicio);
  const aniosEval = aniosPost.length >= 3 ? aniosPost : anios;
  const sueldosEval = aniosEval.map(a => porAnioMap[a].prod / porAnioMap[a].peso);
  const mediaEval = sueldosEval.reduce((a, b) => a + b, 0) / sueldosEval.length;

  const meanX = aniosEval.reduce((a, b) => a + b, 0) / aniosEval.length;
  const numSum = aniosEval.reduce((acc, x, idx) => acc + (x - meanX) * (sueldosEval[idx] - mediaEval), 0);
  const denSum = aniosEval.reduce((acc, x) => acc + Math.pow(x - meanX, 2), 0) || 1;
  const pendientePct = (numSum / denSum) / (mediaEval || 1);
  const pendienteAnualPct = Number((pendientePct * 100).toFixed(1));

  if (maxSalto > 0.22 || cv > 0.16) {
    return {
      etiqueta: 'Volátil',
      codigo: 'volatil',
      sueldoBase: Math.round(sueldoBase),
      sueldoReciente: Math.round(sueldoRec),
      cambioRealPct,
      pendienteAnualPct
    };
  }
  if (crecRealAcum >= 0.040 && pendientePct >= 0.008) {
    return {
      etiqueta: 'En crecimiento',
      codigo: 'crecimiento',
      sueldoBase: Math.round(sueldoBase),
      sueldoReciente: Math.round(sueldoRec),
      cambioRealPct,
      pendienteAnualPct
    };
  }
  if (crecRealAcum <= -0.040 && pendientePct <= -0.008) {
    return {
      etiqueta: 'En ajuste',
      codigo: 'ajuste',
      sueldoBase: Math.round(sueldoBase),
      sueldoReciente: Math.round(sueldoRec),
      cambioRealPct,
      pendienteAnualPct
    };
  }
  return {
    etiqueta: 'Estable',
    codigo: 'estable',
    sueldoBase: Math.round(sueldoBase),
    sueldoReciente: Math.round(sueldoRec),
    cambioRealPct,
    pendienteAnualPct
  };
}

// ============================================================================
// MÉTRICAS DE CALIDAD, FORMALIDAD, MERITOCRACIA Y ROI UNIFICADAS
// ============================================================================
export type SateliteIndicadoresInput = Partial<{
  pct_contrato: number | null;
  pct_aguinaldo: number | null;
  pct_afore: number | null;
  pct_pluriempleo: number | null;
  pct_desarraigo: number | null;
  pct_sindicato: number | null;
  pct_nepotismo: number | null;
  indice_privilegio: number | null;
  riesgo_ia_score: number | null;
  pct_formalidad_inegi: number | null;
}>;

export function calcularIndicadoresSatelite(params: {
  sat: SateliteIndicadoresInput | null | undefined;
  sueldoMensual: number;
  sueldoPrepa: number;
  mediaEstratoContexto: number;
  mediaNepotismoContexto: number;
}) {
  const { sat, sueldoMensual, sueldoPrepa, mediaEstratoContexto, mediaNepotismoContexto } = params;
  const pContrato = numSeguro(sat?.pct_contrato, 65);
  const pAguinaldo = numSeguro(sat?.pct_aguinaldo, 63);
  const pAfore = numSeguro(sat?.pct_afore, 55);
  const pPluri = numSeguro(sat?.pct_pluriempleo, 5.6);
  const pDesarr = numSeguro(sat?.pct_desarraigo, 2.7);
  const pSind = numSeguro(sat?.pct_sindicato, 15);
  const pNep = numSeguro(sat?.pct_nepotismo, mediaNepotismoContexto);
  const priv = numSeguro(sat?.indice_privilegio, mediaEstratoContexto);
  const riesgoIA = numSeguro(sat?.riesgo_ia_score, 40);

  const formalidadContractualPct = Number((pContrato * 0.45 + pAguinaldo * 0.30 + pAfore * 0.25).toFixed(1));
  const formalidadTotalPct =
    sat?.pct_formalidad_inegi != null && Number.isFinite(Number(sat.pct_formalidad_inegi))
      ? Number(Number(sat.pct_formalidad_inegi).toFixed(1))
      : formalidadContractualPct;
  const rawCalidadOit = (Math.min(pContrato, pAfore) * 0.70 + pContrato * 0.30) * (1 - pPluri / 200);
  const calidadOitPct = Number(Math.min(rawCalidadOit, formalidadContractualPct, formalidadTotalPct).toFixed(1));
  const primaPrepaPct = sueldoPrepa > 0 && sueldoMensual > 0
    ? Number((((sueldoMensual - sueldoPrepa) / sueldoPrepa) * 100).toFixed(1))
    : 0;

  const diffEst = priv - mediaEstratoContexto;
  const inclusionOrigen = Math.max(15, Math.min(92, 70 - 38 * Math.tanh(diffEst * 1.85)));
  const aperturaContratacion = Math.max(10, Math.min(95, 100 - (pNep + pSind * 0.22)));
  const saltoSalarialScore = Math.max(0, Math.min(100, primaPrepaPct));
  const impulsoAscenso = saltoSalarialScore * 0.55 + calidadOitPct * 0.45;
  const meritocraciaPct = Number(Math.max(12, Math.min(96, aperturaContratacion * 0.40 + impulsoAscenso * 0.35 + inclusionOrigen * 0.25)).toFixed(1));

  return {
    calidadOitPct,
    formalidadTotalPct,
    formalidadContractualPct,
    primaPrepaPct,
    meritocraciaPct,
    blindajeIAPct: Math.max(0, 100 - riesgoIA),
    pctEmpleoUnico: Number(Math.max(0, 100 - pPluri).toFixed(1)),
    pctArraigoLocal: Number(Math.max(0, 100 - pDesarr).toFixed(1))
  };
}

export function obtenerCapExDinamico(cve: string, capexDesdeDB?: number | null): {
  nivel: 1 | 2 | 3;
  costoEquipo: number;
  etiqueta: string;
  corto: string;
  clase: string;
} {
  let costo = Number(capexDesdeDB || 0);
  if (!Number.isFinite(costo) || costo <= 0) {
    const pad = padCve(cve);
    const pref3 = pad.slice(0, 3);
    const pref4 = pad.slice(0, 4);
    if (
      pref4 === '0911' || pref4 === '0912' || pref4 === '0913' ||
      pref4 === '0931' || pref4 === '0932' || pref4 === '0731' ||
      pref4 === '0214' || pref4 === '0215' || pref4 === '0216' ||
      pref4 === '0821' || pref4 === '1015'
    ) {
      costo = 85000;
    } else if (pref4 === '0211' || pref4 === '0213') {
      costo = 55000;
    } else if (
      pref3 === '061' || pref3 === '062' || pref3 === '071' || pref3 === '072' ||
      pref3 === '051' || pref3 === '052' || pref3 === '081' ||
      pref4 === '0732' || pref4 === '0921' || pref4 === '0941' ||
      pref4 === '0942' || pref4 === '0954' || pref4 === '1013'
    ) {
      costo = 42000;
    } else {
      costo = 18000;
    }
  }

  if (costo >= 70000) {
    return {
      nivel: 3,
      costoEquipo: costo,
      etiqueta: `Equipo Alto ($${Math.round(costo / 1000)}k)`,
      corto: 'Equipo Alto',
      clase: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  if (costo >= 30000) {
    return {
      nivel: 2,
      costoEquipo: costo,
      etiqueta: `Equipo Medio ($${Math.round(costo / 1000)}k)`,
      corto: 'Equipo Medio',
      clase: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  return {
    nivel: 1,
    costoEquipo: costo,
    etiqueta: `Equipo Básico ($${Math.round(costo / 1000)}k)`,
    corto: 'Equipo Básico',
    clase: 'bg-slate-100 text-slate-600 border-slate-200'
  };
}

export function calcularAniosRetornoDinamico(params: {
  sueldoCarrera: number;
  sueldoPrepa: number;
  cve: string;
  escenario: 'publica' | 'privada_media' | 'privada_elite';
  semestres?: number | null;
  capexMxn?: number | null;
  costoOperativoMxn?: number | null;
  costosRoi?: CostosEscenarioROI | null;
}): number | null {
  const { sueldoCarrera, sueldoPrepa, cve, escenario, semestres, capexMxn, costoOperativoMxn, costosRoi } = params;
  const sem = obtenerSemestresDefault(cve, semestres);
  const capex =
    costoOperativoMxn != null && Number.isFinite(costoOperativoMxn) && costoOperativoMxn >= 0
      ? Math.round(costoOperativoMxn)
      : obtenerCapExDinamico(cve, capexMxn).costoEquipo;
  const cfg = (costosRoi || COSTOS_ROI_DEFAULT)[escenario];
  const inversionTotal = sem * (cfg.colegiatura_mensual * 6) + cfg.titulacion + capex;
  const bonoAnual = (sueldoCarrera - sueldoPrepa) * 12;
  if (bonoAnual <= 0) return null;
  return Number((inversionTotal / bonoAnual).toFixed(1));
}

export interface ResultadoCostoOcultoROI {
  montoActivo: number;
  medioEstandar: number;
  medioSupervivencia: number;
  ahorroPct: number;
  esParaguas: boolean;
  rangoMin: number;
  rangoMax: number;
  estMin: number;
  estMax: number;
  supMin: number;
  supMax: number;
}

export function calcularCostoOcultoROI(
  costoOculto: Pick<
    CostoOcultoCarreraRow,
    'total_estandar_min_mxn' | 'total_estandar_max_mxn' | 'total_supervivencia_min_mxn' | 'total_supervivencia_max_mxn'
  >,
  modo: 'estandar' | 'supervivencia'
): ResultadoCostoOcultoROI {
  const estMin = Math.max(0, Math.round(numSeguro(costoOculto.total_estandar_min_mxn, 0)));
  const estMax = Math.max(estMin, Math.round(numSeguro(costoOculto.total_estandar_max_mxn, estMin)));
  const supMin = Math.max(0, Math.round(numSeguro(costoOculto.total_supervivencia_min_mxn, 0)));
  const supMax = Math.max(supMin, Math.round(numSeguro(costoOculto.total_supervivencia_max_mxn, supMin)));

  const esParaguas = estMin > 0 && estMax > estMin * 3.5;
  const estMaxEf = esParaguas ? Math.min(estMax, Math.round(estMin * 2.5)) : estMax;
  const supMaxEf = esParaguas && supMin > 0 ? Math.min(supMax, Math.round(supMin * 2.5)) : supMax;

  const medioEstandar = Math.round((estMin + estMaxEf) / 2);
  const medioSupervivencia = Math.round((supMin + supMaxEf) / 2);
  const ahorroPct = medioEstandar > 0
    ? Math.max(0, Math.round(((medioEstandar - medioSupervivencia) / medioEstandar) * 100))
    : 0;

  return {
    montoActivo: modo === 'supervivencia' ? medioSupervivencia : medioEstandar,
    medioEstandar,
    medioSupervivencia,
    ahorroPct,
    esParaguas,
    rangoMin: modo === 'supervivencia' ? supMin : estMin,
    rangoMax: modo === 'supervivencia' ? supMax : estMax,
    estMin,
    estMax,
    supMin,
    supMax
  };
}

export interface ParamsAnalisisFinancieroROI {
  sueldoCarrera: number;
  sueldoPrepa: number;
  colegiaturaMensual: number;
  semestres: number;
  costoTitulacion: number;
  costoEquipo: number;
  nivelTrabajoEstudio: 0 | 0.5 | 1;
  tasaDesempleoPct: number;
  tasaDescuentoRealAnual?: number;
  horizonteAnios?: number;
  factorSalarioJoven?: number;
  sueldoCarreraJoven?: number | null;
  sueldoPrepaJoven?: number | null;
  sueldoCarreraConsolidado30Mas?: number | null;
  sueldoCarreraSenior41Mas?: number | null;
  sueldoPrepa30Mas?: number | null;
  aniosEtapaJoven?: number;
  aniosEtapaConsolidada?: number;
}

export interface PuntoFlujoAcumuladoROI {
  anioRelativo: number;
  etiqueta: string;
  flujoAnualDesc: number;
  acumuladoDesc: number;
  etapa: 'estudio' | 'joven' | 'consolidado' | 'senior';
}

export interface ResultadoRecuperacionTramos {
  anios: number | null;
  superaHorizonte: boolean;
  aniosEstimadosSinTope: number | null;
}

export interface ResultadoAnalisisFinancieroROI {
  vpn30Anios: number;
  tirAnualPct: number | null;
  paybackDescontado: number | null;
  flujoAnualEsperado: number;
  flujoAnualJoven: number;
  flujoAnualConsolidado: number;
  flujoAnualSenior: number;
  inversionDirectaBolsillo: number;
  costoOportunidadNeto: number;
  inversionEconomicaTotal: number;
  sueldoPrepaCostoOportunidad: number;
  ingresoExtra10Anios: number;
  balanceBolsillo10Anios: number;
  balanceEconomico10Anios: number;
  recuperacionBolsillo: number | null;
  recuperacionBolsilloDetalle: ResultadoRecuperacionTramos;
  recuperacionEconomica: number | null;
  recuperacionEconomicaDetalle: ResultadoRecuperacionTramos;
  aniosEstudioReales: number;
  bonoMensualJoven: number;
  bonoMensualConsolidado: number;
  bonoMensualSenior: number;
  sueldoCarreraJovenUsado: number;
  sueldoPrepaJovenUsado: number;
  sueldoCarreraConsolidadoUsado: number;
  sueldoCarreraSeniorUsado: number;
  sueldoPrepaConsolidadoUsado: number;
  usaCurvaEdadReal: boolean;
  serieFlujoAcumulado: PuntoFlujoAcumuladoROI[];
}

export function calcularRecuperacionPorTramos(
  inversionObjetivo: number,
  flujosPostEgreso: readonly number[],
  flujoAnualResidual: number
): ResultadoRecuperacionTramos {
  const objetivo = Math.max(0, inversionObjetivo);
  if (objetivo === 0) {
    return { anios: 0, superaHorizonte: false, aniosEstimadosSinTope: 0 };
  }

  let saldo = -objetivo;
  for (let i = 0; i < flujosPostEgreso.length; i++) {
    const cf = flujosPostEgreso[i];
    const saldoPrev = saldo;
    saldo = saldoPrev + cf;
    if (saldoPrev < 0 && saldo >= 0 && cf > 0) {
      const exacto = i + Math.abs(saldoPrev) / cf;
      const redondeado = Number(exacto.toFixed(1));
      if (redondeado <= flujosPostEgreso.length) {
        return {
          anios: redondeado,
          superaHorizonte: false,
          aniosEstimadosSinTope: redondeado
        };
      }
      return {
        anios: null,
        superaHorizonte: true,
        aniosEstimadosSinTope: redondeado
      };
    }
  }

  if (flujoAnualResidual > 0 && saldo < 0) {
    const extra = Math.abs(saldo) / flujoAnualResidual;
    const totalTeorico = Number((flujosPostEgreso.length + extra).toFixed(1));
    return {
      anios: null,
      superaHorizonte: true,
      aniosEstimadosSinTope: totalTeorico
    };
  }

  return {
    anios: null,
    superaHorizonte: false,
    aniosEstimadosSinTope: null
  };
}

/**
 * Calcula modelo financiero unificado de ROI (bolsillo, balance 10 años, recuperaciones por tramos hasta 30 años,
 * VPN, TIR y Payback Descontado sobre horizonte de 30 años posteriores al egreso).
 * Usa sueldo de Preparatoria joven (22-29) como base única de costo de oportunidad (con respaldo a Prepa general)
 * y modela 3 etapas (años 1-5 joven 22-29, años 6-15 consolidado 30-40, años 16-30 senior 41+) ajustadas por ocupación (1 - desempleo).
 */
export function calcularAnalisisFinancieroAvanzadoROI(
  params: ParamsAnalisisFinancieroROI
): ResultadoAnalisisFinancieroROI {
  const {
    sueldoCarrera,
    sueldoPrepa,
    colegiaturaMensual,
    semestres,
    costoTitulacion,
    costoEquipo,
    nivelTrabajoEstudio,
    tasaDesempleoPct,
    tasaDescuentoRealAnual = 0.045,
    horizonteAnios = 30,
    factorSalarioJoven = 1.0,
    sueldoCarreraJoven = null,
    sueldoPrepaJoven = null,
    sueldoCarreraConsolidado30Mas = null,
    sueldoCarreraSenior41Mas = null,
    sueldoPrepa30Mas = null,
    aniosEtapaJoven = 5,
    aniosEtapaConsolidada = 10
  } = params;

  const sueldoPrepaCostoOportunidad = Math.round(
    sueldoPrepaJoven && sueldoPrepaJoven > 0 ? sueldoPrepaJoven : sueldoPrepa
  );

  const aniosEstudio = Math.max(1, semestres / 2);
  const aniosEstudioReales = Number(aniosEstudio.toFixed(1));
  const nAniosEstudio = Math.ceil(aniosEstudio);
  const tGrad = nAniosEstudio - 1;
  const flujos: number[] = [];
  const fracsEstudio: number[] = [];
  let inversionDirectaBolsilloExacta = 0;
  let costoOportunidadNetoExacto = 0;

  for (let t = 0; t < nAniosEstudio; t++) {
    const frac = t < Math.floor(aniosEstudio) ? 1 : (aniosEstudio - Math.floor(aniosEstudio) || 1);
    fracsEstudio.push(frac);
    const egresoDirecto =
      colegiaturaMensual * 12 * frac +
      (t === 0 ? costoEquipo : 0) +
      (t === tGrad ? costoTitulacion : 0);
    const egresoOportunidad = sueldoPrepaCostoOportunidad * 12 * frac * (1 - nivelTrabajoEstudio);
    const egresoAnual = egresoDirecto + egresoOportunidad;
    flujos.push(-egresoAnual);
    inversionDirectaBolsilloExacta += egresoDirecto;
    costoOportunidadNetoExacto += egresoOportunidad;
  }

  const inversionDirectaBolsillo = Math.round(inversionDirectaBolsilloExacta);
  const costoOportunidadNeto = Math.round(costoOportunidadNetoExacto);
  const inversionEconomicaTotal = inversionDirectaBolsillo + costoOportunidadNeto;

  const usaCurvaEdadReal = Boolean(sueldoCarreraJoven && sueldoCarreraJoven > 0);
  const tieneConsolidadoReal = Boolean(sueldoCarreraConsolidado30Mas && sueldoCarreraConsolidado30Mas > 0);
  const sueldoCarreraConsolidadoUsado = Math.round(
    tieneConsolidadoReal ? Number(sueldoCarreraConsolidado30Mas) : sueldoCarrera
  );
  const sueldoPrepaConsolidadoUsado = Math.round(
    (usaCurvaEdadReal || tieneConsolidadoReal) && sueldoPrepa30Mas && sueldoPrepa30Mas > 0
      ? sueldoPrepa30Mas
      : sueldoPrepa
  );
  const sueldoCarreraSeniorUsado = Math.round(
    sueldoCarreraSenior41Mas && sueldoCarreraSenior41Mas > 0
      ? sueldoCarreraSenior41Mas
      : sueldoCarreraConsolidadoUsado
  );

  let sueldoCarreraJovenUsado: number;
  let sueldoPrepaJovenUsado: number;
  if (usaCurvaEdadReal) {
    sueldoCarreraJovenUsado = Math.round(Number(sueldoCarreraJoven));
    sueldoPrepaJovenUsado = sueldoPrepaCostoOportunidad;
  } else if (factorSalarioJoven !== 1.0) {
    sueldoCarreraJovenUsado = Math.round(sueldoCarrera * factorSalarioJoven);
    sueldoPrepaJovenUsado = sueldoPrepaCostoOportunidad;
  } else {
    // Sin desglose por edad para esta carrera/región: cae limpiamente al bono consolidado
    sueldoCarreraJovenUsado = sueldoCarreraConsolidadoUsado;
    sueldoPrepaJovenUsado = sueldoPrepaConsolidadoUsado;
  }

  const bonoMensualJoven = sueldoCarreraJovenUsado - sueldoPrepaJovenUsado;
  const bonoMensualConsolidado = sueldoCarreraConsolidadoUsado - sueldoPrepaConsolidadoUsado;
  const bonoMensualSenior = sueldoCarreraSeniorUsado - sueldoPrepaConsolidadoUsado;

  const factorOcupacion = Math.max(0.5, 1 - Math.max(0, tasaDesempleoPct) / 100);
  const flujoAnualJovenExacto = bonoMensualJoven * 12 * factorOcupacion;
  const flujoAnualConsolidadoExacto = bonoMensualConsolidado * 12 * factorOcupacion;
  const flujoAnualSeniorExacto = bonoMensualSenior * 12 * factorOcupacion;

  const flujosPostEgreso: number[] = [];
  let sumaPositivos = 0;
  for (let k = 1; k <= horizonteAnios; k++) {
    const cf =
      k <= aniosEtapaJoven
        ? flujoAnualJovenExacto
        : k <= aniosEtapaJoven + aniosEtapaConsolidada
          ? flujoAnualConsolidadoExacto
          : flujoAnualSeniorExacto;
    flujos.push(cf);
    flujosPostEgreso.push(cf);
    if (cf > 0) sumaPositivos += cf;
  }

  const ingresoExtra10Anios = Math.round(
    flujosPostEgreso
      .slice(0, Math.min(10, flujosPostEgreso.length))
      .reduce((acc, cf) => acc + cf, 0)
  );
  const balanceBolsillo10Anios = ingresoExtra10Anios - inversionDirectaBolsillo;
  const balanceEconomico10Anios = ingresoExtra10Anios - inversionEconomicaTotal;

  const recuperacionBolsilloDetalle = calcularRecuperacionPorTramos(
    inversionDirectaBolsilloExacta,
    flujosPostEgreso,
    flujoAnualSeniorExacto
  );
  const recuperacionEconomicaDetalle = calcularRecuperacionPorTramos(
    inversionDirectaBolsilloExacta + costoOportunidadNetoExacto,
    flujosPostEgreso,
    flujoAnualSeniorExacto
  );

  const evaluarVPN = (r: number) =>
    flujos.reduce((acc, cf, t) => acc + cf / Math.pow(1 + r, t), 0);

  const vpn30Anios = Math.round(evaluarVPN(tasaDescuentoRealAnual));

  const inicioRelativo = -aniosEstudioReales;
  const serieFlujoAcumulado: PuntoFlujoAcumuladoROI[] = [
    {
      anioRelativo: inicioRelativo,
      etiqueta: `Inicio (${inicioRelativo}a)`,
      flujoAnualDesc: 0,
      acumuladoDesc: 0,
      etapa: 'estudio'
    }
  ];

  let paybackDescontado: number | null = null;
  let acumDesc = 0;
  let acumAniosEstudio = 0;
  for (let t = 0; t < flujos.length; t++) {
    const cfDesc = flujos[t] / Math.pow(1 + tasaDescuentoRealAnual, t);
    const acumPrev = acumDesc;
    acumDesc += cfDesc;

    let anioRel: number;
    if (t < nAniosEstudio) {
      acumAniosEstudio += fracsEstudio[t];
      anioRel = t === tGrad ? 0 : Number((acumAniosEstudio - aniosEstudio).toFixed(1));
    } else {
      anioRel = t - tGrad;
    }

    const etapa: PuntoFlujoAcumuladoROI['etapa'] =
      anioRel <= 0
        ? 'estudio'
        : anioRel <= aniosEtapaJoven
          ? 'joven'
          : anioRel <= aniosEtapaJoven + aniosEtapaConsolidada
            ? 'consolidado'
            : 'senior';

    serieFlujoAcumulado.push({
      anioRelativo: anioRel,
      etiqueta: anioRel === 0 ? 'Egreso' : anioRel > 0 ? `Año ${anioRel}` : `Estudio (${anioRel}a)`,
      flujoAnualDesc: Math.round(cfDesc),
      acumuladoDesc: Math.round(acumDesc),
      etapa
    });

    if (paybackDescontado === null && t > tGrad && acumPrev < 0 && acumDesc >= 0 && cfDesc > 0) {
      const k = t - tGrad;
      const redondeado = Number(((k - 1) + Math.abs(acumPrev) / cfDesc).toFixed(1));
      if (redondeado <= horizonteAnios) {
        paybackDescontado = redondeado;
      }
    }
  }

  let tirAnualPct: number | null = null;
  if (sumaPositivos > 0 && inversionEconomicaTotal > 0) {
    let low = -0.45;
    let high = 2.5;
    const fLow = evaluarVPN(low);
    const fHigh = evaluarVPN(high);
    if (fLow >= 0 && fHigh <= 0) {
      for (let i = 0; i < 60; i++) {
        const mid = (low + high) / 2;
        if (evaluarVPN(mid) > 0) {
          low = mid;
        } else {
          high = mid;
        }
      }
      tirAnualPct = Number((((low + high) / 2) * 100).toFixed(1));
    }
  } else if (sumaPositivos > 0 && inversionEconomicaTotal <= 0) {
    tirAnualPct = 100;
  }

  return {
    vpn30Anios,
    tirAnualPct,
    paybackDescontado,
    flujoAnualEsperado: Math.round(flujoAnualConsolidadoExacto),
    flujoAnualJoven: Math.round(flujoAnualJovenExacto),
    flujoAnualConsolidado: Math.round(flujoAnualConsolidadoExacto),
    flujoAnualSenior: Math.round(flujoAnualSeniorExacto),
    inversionDirectaBolsillo,
    costoOportunidadNeto,
    inversionEconomicaTotal,
    sueldoPrepaCostoOportunidad,
    ingresoExtra10Anios,
    balanceBolsillo10Anios,
    balanceEconomico10Anios,
    recuperacionBolsillo: recuperacionBolsilloDetalle.anios,
    recuperacionBolsilloDetalle,
    recuperacionEconomica: recuperacionEconomicaDetalle.anios,
    recuperacionEconomicaDetalle,
    aniosEstudioReales,
    bonoMensualJoven,
    bonoMensualConsolidado,
    bonoMensualSenior,
    sueldoCarreraJovenUsado,
    sueldoPrepaJovenUsado,
    sueldoCarreraConsolidadoUsado,
    sueldoCarreraSeniorUsado,
    sueldoPrepaConsolidadoUsado,
    usaCurvaEdadReal,
    serieFlujoAcumulado
  };
}

export function calcularPercentil(valores: number[], p: number): number {
  const ordenados = valores.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  if (ordenados.length === 0) return 0;
  const idx = (ordenados.length - 1) * p;
  const base = Math.floor(idx);
  const rest = idx - base;
  if (ordenados[base + 1] !== undefined) {
    return ordenados[base] + rest * (ordenados[base + 1] - ordenados[base]);
  }
  return ordenados[base];
}

// ============================================================================
// BÚSQUEDA CIUDADANA (NORMALIZACIÓN NFD SIN ACENTOS + SINÓNIMOS MX)
// ============================================================================
export function normalizarTextoBusqueda(texto: string | null | undefined): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const SINONIMOS_CARRERAS_MX: Record<string, readonly string[]> = {
  medico: ['medicina'],
  medica: ['medicina'],
  doctor: ['medicina'],
  doctora: ['medicina'],
  programacion: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tecnologias de la informacion', 'tic'],
  programador: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  programadora: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  sistemas: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  computacion: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  informatico: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  codigo: ['desarrollo de software', 'ciencias computacionales', 'informatica', 'tic'],
  abogado: ['derecho'],
  abogada: ['derecho'],
  leyes: ['derecho'],
  contador: ['contabilidad'],
  contadora: ['contabilidad'],
  dentista: ['odontologia', 'estomatologia'],
  odontologo: ['odontologia', 'estomatologia'],
  odontologa: ['odontologia', 'estomatologia'],
  chef: ['gastronomia'],
  cocina: ['gastronomia'],
  cocinero: ['gastronomia'],
  cocinera: ['gastronomia'],
  maestro: ['docencia', 'docente', 'educacion', 'pedagogia', 'formacion docente'],
  maestra: ['docencia', 'docente', 'educacion', 'pedagogia', 'formacion docente'],
  profesor: ['docencia', 'docente', 'educacion', 'pedagogia', 'formacion docente'],
  profesora: ['docencia', 'docente', 'educacion', 'pedagogia', 'formacion docente'],
  profe: ['docencia', 'docente', 'educacion', 'pedagogia', 'formacion docente'],
  psicologo: ['psicologia'],
  psicologa: ['psicologia'],
  arquitecto: ['arquitectura'],
  arquitecta: ['arquitectura'],
  veterinario: ['veterinaria'],
  veterinaria: ['veterinaria'],
  enfermero: ['enfermeria'],
  enfermera: ['enfermeria'],
  disenador: ['diseno'],
  disenadora: ['diseno']
};

function contienePalabraCompleta(texto: string, palabra: string): boolean {
  const esc = palabra.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(texto);
}

function coincideAlias(haystack: string, alias: string): boolean {
  return alias.length <= 4 ? contienePalabraCompleta(haystack, alias) : haystack.includes(alias);
}

export function coincideBusquedaCiudadana(
  consultaRaw: string,
  textosObjetivo: Array<string | null | undefined>
): boolean {
  const qNorm = normalizarTextoBusqueda(consultaRaw);
  if (!qNorm) return true;

  const haystack = textosObjetivo.map(t => normalizarTextoBusqueda(t)).join(' ');

  const sinonimosDirectos = SINONIMOS_CARRERAS_MX[qNorm];
  if (sinonimosDirectos) {
    return sinonimosDirectos.some(alias => coincideAlias(haystack, alias)) || contienePalabraCompleta(haystack, qNorm);
  }

  if (haystack.includes(qNorm)) return true;

  const tokens = qNorm.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  return tokens.every(tok => {
    const exactos = SINONIMOS_CARRERAS_MX[tok];
    if (exactos) {
      return exactos.some(alias => coincideAlias(haystack, alias)) || contienePalabraCompleta(haystack, tok);
    }
    if (haystack.includes(tok)) return true;
    if (tok.length >= 4) {
      return Object.entries(SINONIMOS_CARRERAS_MX).some(
        ([k, aliases]) => k.startsWith(tok) && aliases.some(alias => coincideAlias(haystack, alias))
      );
    }
    return false;
  });
}

export function construirVersionCorte(
  meta?: Pick<MetaPipelineInfo, 'etiqueta_corte' | 'updated_at'> | null
): string {
  const etiquetaRaw = String(meta?.etiqueta_corte || META_PIPELINE_FALLBACK.etiqueta_corte || '2026Q3');
  const etiquetaSlug = etiquetaRaw
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 16) || 'corte';
  const upd = meta?.updated_at ? Date.parse(String(meta.updated_at)) : NaN;
  if (Number.isFinite(upd) && upd > 0) {
    return `${etiquetaSlug}-${Math.floor(upd / 1000).toString(36)}`;
  }
  return etiquetaSlug;
}

export function etiquetaTendenciaDesdeCodigo(codigo: CodigoTendencia | string | undefined): string {
  if (codigo === 'volatil') return 'Volátil';
  if (codigo === 'crecimiento') return 'En crecimiento';
  if (codigo === 'ajuste') return 'En ajuste';
  return 'Estable';
}

export function etiquetaExposicionIAHumana(tipo: string | null | undefined): string {
  const norm = String(tipo || '').trim().toLowerCase();
  if (norm === 'resiliente') return 'Bajo riesgo';
  if (norm === 'automatizacion') return 'Automatizable';
  return 'Asistida por IA';
}