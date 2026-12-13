import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { createHash, timingSafeEqual } from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  padCve,
  numSeguro,
  normalizarRegion,
  descargarTodoPaginado,
  esCeldaSateliteValida,
  calcularVentanasTemporales,
  calcularSueldoConsolidadoCelda,
  construirBenchmarksPrepaMap,
  cargarMetaPipeline,
  cargarBenchmarksPrepaRows,
  cargarSatelitesPrepaRows,
  obtenerMensajeError,
  type FilaSueldoPonderable,
  type CostosEscenarioROI
} from '@/lib/dataroiEngine';

type FilaCsvCruda = Record<string, unknown>;
type ValorUpsert = string | number | boolean | null;
type FilaUpsert = Record<string, ValorUpsert>;
type FilaSateliteSnap = {
  cve_carrera?: string | null;
  n_encuestados_reales?: number | null;
  n_efectivo_kish?: number | null;
};
type FilaPrediccionSnap = FilaSueldoPonderable & {
  cve_carrera?: string | null;
};
type DimNombreRow = {
  cve_carrera: string;
  nombre_carrera: string;
  nombre_ejecutivo?: string | null;
};
interface MetaPipelinePayloadInput {
  anio_inicio?: unknown;
  ultimo_anio?: unknown;
  ultimo_trimestre?: unknown;
  etiqueta_corte?: unknown;
  etiqueta_pesos_base?: unknown;
  inpc_base?: unknown;
  costos_roi?: CostosEscenarioROI | null;
  canasta_alimentaria_urbana?: unknown;
  canasta_completa_urbana?: unknown;
  canasta_alimentaria_rural?: unknown;
  canasta_completa_rural?: unknown;
  etiqueta_canasta?: unknown;
}
interface IngestaRequestBody {
  accion?: unknown;
  dryRun?: unknown;
  tabla?: unknown;
  filas?: unknown;
  offsetFila?: unknown;
  snapshotAntes?: unknown;
  conteos?: Record<string, unknown>;
  aniosDetectadosPred?: unknown;
  meta_pipeline?: MetaPipelinePayloadInput | null;
  predicciones_roi?: FilaCsvCruda[];
  satelites_cultura?: FilaCsvCruda[];
  benchmarks_prepa?: FilaCsvCruda[];
  satelites_prepa?: FilaCsvCruda[];
  dim_carreras?: FilaCsvCruda[];
  perfil_edad_anuies?: FilaCsvCruda[];
  costos_ocultos_carrera?: FilaCsvCruda[];
}

export const maxDuration = 60;

const REGIONES_VALIDAS = new Set(['nacional', 'norte', 'noroeste', 'bajio', 'centro', 'sur']);
const TIPOS_EXPOSICION_IA_VALIDOS = new Set(['automatizacion', 'aumentacion', 'resiliente']);

type TablaIngesta =
  | 'predicciones_roi'
  | 'satelites_cultura'
  | 'benchmarks_prepa'
  | 'satelites_prepa'
  | 'dim_carreras'
  | 'perfil_edad_anuies'
  | 'costos_ocultos_carrera';

function crearSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'Faltan variables de entorno en el servidor: configura NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env.local.'
    );
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

interface SnapshotMercado {
  etiqueta_corte: string;
  rango_anios: string;
  ultimo_anio: number;
  total_carreras_certificadas: number;
  carreras_cves: string[];
  media_salarial_nacional: number;
  sueldo_prepa_nacional: number;
  calidad_oit_prepa_nacional: number | null;
  desempleo_prepa_nacional: number | null;
  total_filas_predicciones: number;
  total_filas_satelites: number;
  total_filas_prepa: number;
  total_filas_satelites_prepa: number;
  total_filas_perfil_edad: number;
  total_filas_costos_ocultos: number;
  sueldo_por_carrera: Record<string, number>;
}

async function capturarSnapshotActual(admin: SupabaseClient): Promise<SnapshotMercado> {
  const [meta, prepaRows, satPrepaRows, satNac, predNac, cntPred, cntSat, cntPrepa, cntPerfilEdad, cntCostosOcultos] = await Promise.all([
    cargarMetaPipeline(admin),
    cargarBenchmarksPrepaRows(admin),
    cargarSatelitesPrepaRows(admin),
    descargarTodoPaginado<FilaSateliteSnap>(() =>
      admin
        .from('satelites_cultura')
        .select('cve_carrera, region, sexo, n_encuestados_reales, n_efectivo_kish')
        .eq('region', 'nacional')
        .eq('sexo', 0)
        .order('cve_carrera', { ascending: true })
    ),
    descargarTodoPaginado<FilaPrediccionSnap>(() =>
      admin
        .from('predicciones_roi')
        .select('cve_carrera, anio, sexo, poblacion_activa_total, sueldo_promedio_mensual')
        .eq('tipo_dato', 'Real')
        .in('cve_ent', ['nacional', '0', '00'])
        .eq('sexo', 0)
        .order('cve_carrera', { ascending: true })
        .order('anio', { ascending: true })
    ),
    admin.from('predicciones_roi').select('anio', { count: 'exact', head: true }),
    admin.from('satelites_cultura').select('cve_carrera', { count: 'exact', head: true }),
    admin.from('benchmarks_prepa').select('anio', { count: 'exact', head: true }),
    admin.from('perfil_edad_anuies').select('cve_carrera', { count: 'exact', head: true }),
    admin.from('costos_ocultos_carrera').select('cve_carrera', { count: 'exact', head: true })
  ]);

  const ventanas = calcularVentanasTemporales(
    predNac.map(r => Number(r.anio)),
    meta
  );
  const prepaMap = construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows);

  const cvesCertificadas = satNac
    .filter(s => padCve(s.cve_carrera) !== '999999' && esCeldaSateliteValida(s, 'nacional', 0))
    .map(s => padCve(s.cve_carrera));
  const setCert = new Set(cvesCertificadas);

  const seriesPorCar: Record<string, FilaPrediccionSnap[]> = {};
  predNac.forEach(r => {
    const cve = padCve(r.cve_carrera);
    if (!setCert.has(cve)) return;
    if (!seriesPorCar[cve]) seriesPorCar[cve] = [];
    seriesPorCar[cve].push(r);
  });

  const sueldoPorCarrera: Record<string, number> = {};
  let sumaProd = 0;
  let sumaPea = 0;

  Object.entries(seriesPorCar).forEach(([cve, filas]) => {
    const sueldo = calcularSueldoConsolidadoCelda(filas, ventanas);
    if (sueldo <= 0) return;
    sueldoPorCarrera[cve] = sueldo;
    const fEmp = filas.filter(f => ventanas.aniosEmpleo.includes(Number(f.anio)));
    const lote = fEmp.length > 0 ? fEmp : filas;
    const pea = lote.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0) / lote.length;
    sumaProd += sueldo * Math.max(1, pea);
    sumaPea += Math.max(1, pea);
  });

  return {
    etiqueta_corte: meta.etiqueta_corte,
    rango_anios: ventanas.rangoTexto,
    ultimo_anio: ventanas.anioMax,
    total_carreras_certificadas: cvesCertificadas.length,
    carreras_cves: cvesCertificadas,
    media_salarial_nacional: sumaPea > 0 ? Math.round(sumaProd / sumaPea) : 0,
    sueldo_prepa_nacional: prepaMap.nacional.sueldo_prepa[0],
    calidad_oit_prepa_nacional: prepaMap.nacional.calidad_oit_prepa_pct[0],
    desempleo_prepa_nacional: prepaMap.nacional.desempleo_prepa_pct[0],
    total_filas_predicciones: cntPred.count ?? 0,
    total_filas_satelites: cntSat.count ?? 0,
    total_filas_prepa: cntPrepa.count ?? 0,
    total_filas_satelites_prepa: satPrepaRows.length,
    total_filas_perfil_edad: cntPerfilEdad?.error ? 0 : (cntPerfilEdad?.count ?? 0),
    total_filas_costos_ocultos: cntCostosOcultos?.error ? 0 : (cntCostosOcultos?.count ?? 0),
    sueldo_por_carrera: sueldoPorCarrera
  };
}

async function upsertEnLotes(
  admin: SupabaseClient,
  tabla: string,
  filas: FilaUpsert[],
  onConflict: string,
  batchSize = 500
): Promise<number> {
  let procesadas = 0;
  for (let i = 0; i < filas.length; i += batchSize) {
    const lote = filas.slice(i, i + batchSize);
    const { error } = await admin.from(tabla).upsert(lote, { onConflict });
    if (error) {
      throw new Error(`Error en UPSERT de ${tabla} (lote ${Math.floor(i / batchSize) + 1}): ${error.message}`);
    }
    procesadas += lote.length;
  }
  return procesadas;
}

function sanitizarPredicciones(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const anio = Math.round(numSeguro(raw.anio, NaN));
    const cve_ent = normalizarRegion(raw.cve_ent);
    const sexo = Math.round(numSeguro(raw.sexo, NaN));
    const cve_carrera = padCve(raw.cve_carrera);
    const tipo_dato = String(raw.tipo_dato || 'Real').trim() || 'Real';

    if (!Number.isFinite(anio) || anio < 2015 || anio > 2050) {
      throw new Error(`predicciones_roi fila ${numFila}: 'anio' inválido (${raw.anio}).`);
    }
    if (!REGIONES_VALIDAS.has(cve_ent)) {
      throw new Error(`predicciones_roi fila ${numFila}: 'cve_ent' inválido (${raw.cve_ent}).`);
    }
    if (![0, 1, 2].includes(sexo)) {
      throw new Error(`predicciones_roi fila ${numFila}: 'sexo' debe ser 0, 1 o 2 (recibido: ${raw.sexo}).`);
    }
    if (!cve_carrera || cve_carrera === '000000' || cve_carrera === '999999') return;

    const sueldo = Number(numSeguro(raw.sueldo_promedio_mensual, 0).toFixed(2));
    const isStemVal =
      raw.is_stem === true || String(raw.is_stem).toLowerCase() === 'true' || Number(raw.is_stem) === 1 ? 1 : 0;

    const key = `${anio}|${cve_ent}|${sexo}|${cve_carrera}|${tipo_dato}`;
    mapaDedup.set(key, {
      anio,
      cve_ent,
      sexo,
      cve_carrera,
      is_stem: isStemVal,
      poblacion_activa_total: Math.max(0, Math.round(numSeguro(raw.poblacion_activa_total, 0))),
      desempleados_reales: Math.max(0, Math.round(numSeguro(raw.desempleados_reales, 0))),
      tasa_desempleo: Number(numSeguro(raw.tasa_desempleo, 0).toFixed(4)),
      sueldo_promedio_mensual: sueldo,
      sueldo_peor_escenario: Number(numSeguro(raw.sueldo_peor_escenario, sueldo * 0.9).toFixed(2)),
      sueldo_mejor_escenario: Number(numSeguro(raw.sueldo_mejor_escenario, sueldo * 1.1).toFixed(2)),
      tipo_dato,
      indice_saturacion_pct: Number(numSeguro(raw.indice_saturacion_pct, 92).toFixed(2))
    });
  });

  return Array.from(mapaDedup.values());
}

function sanitizarSatelites(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const cve_carrera = padCve(raw.cve_carrera);
    const region = normalizarRegion(raw.region);
    const sexo = Math.round(numSeguro(raw.sexo, NaN));

    if (!REGIONES_VALIDAS.has(region)) {
      throw new Error(`satelites_cultura fila ${numFila}: 'region' inválida (${raw.region}).`);
    }
    if (![0, 1, 2].includes(sexo)) {
      throw new Error(`satelites_cultura fila ${numFila}: 'sexo' inválido (${raw.sexo}).`);
    }
    if (!cve_carrera || cve_carrera === '000000' || cve_carrera === '999999') return;

    const key = `${cve_carrera}|${region}|${sexo}`;
    const objSat: FilaUpsert = {
      cve_carrera,
      region,
      sexo,
      n_encuestados_reales: Math.max(0, Math.round(numSeguro(raw.n_encuestados_reales, 0))),
      n_efectivo_kish: Number(numSeguro(raw.n_efectivo_kish, 0).toFixed(1)),
      volumen_muestra_nacional: Math.max(0, Math.round(numSeguro(raw.volumen_muestra_nacional, 0))),
      pct_micro: Number(numSeguro(raw.pct_micro, 0).toFixed(1)),
      pct_pyme: Number(numSeguro(raw.pct_pyme, 0).toFixed(1)),
      pct_corp: Number(numSeguro(raw.pct_corp, 0).toFixed(1)),
      pct_gobierno: Number(numSeguro(raw.pct_gobierno, 0).toFixed(1)),
      pct_home_office: Number(numSeguro(raw.pct_home_office, 0).toFixed(1)),
      pct_nepotismo: Number(numSeguro(raw.pct_nepotismo, 0).toFixed(1)),
      pct_pluriempleo: Number(numSeguro(raw.pct_pluriempleo, 0).toFixed(1)),
      pct_medio_tiempo: Number(numSeguro(raw.pct_medio_tiempo, 0).toFixed(1)),
      pct_desarraigo: Number(numSeguro(raw.pct_desarraigo, 0).toFixed(1)),
      pct_contrato: Number(numSeguro(raw.pct_contrato, 0).toFixed(1)),
      pct_sindicato: Number(numSeguro(raw.pct_sindicato, 0).toFixed(1)),
      pct_aguinaldo: Number(numSeguro(raw.pct_aguinaldo, 0).toFixed(1)),
      pct_afore: Number(numSeguro(raw.pct_afore, 0).toFixed(1)),
      pct_sgmm: Number(numSeguro(raw.pct_sgmm, 0).toFixed(1)),
      pct_materno: Number(numSeguro(raw.pct_materno, 0).toFixed(1)),
      indice_privilegio: Number(numSeguro(raw.indice_privilegio, 2.8).toFixed(2)),
      hrs_doble_jornada_hombres: Number(numSeguro(raw.hrs_doble_jornada_hombres, 0).toFixed(1)),
      hrs_doble_jornada_mujeres: Number(numSeguro(raw.hrs_doble_jornada_mujeres, 0).toFixed(1)),
      brecha_genero_hogar_hrs: Number(numSeguro(raw.brecha_genero_hogar_hrs, 0).toFixed(1)),
      riesgo_ia_score: Math.round(numSeguro(raw.riesgo_ia_score, 40))
    };

    if (raw.pct_formalidad_inegi != null && raw.pct_formalidad_inegi !== '') {
      objSat.pct_formalidad_inegi = Number(numSeguro(raw.pct_formalidad_inegi, 0).toFixed(1));
    }
    if (raw.tipo_exposicion_ia != null && String(raw.tipo_exposicion_ia).trim() !== '') {
      const tNorm = String(raw.tipo_exposicion_ia).trim().toLowerCase();
      objSat.tipo_exposicion_ia = TIPOS_EXPOSICION_IA_VALIDOS.has(tNorm) ? tNorm : 'aumentacion';
    }

    mapaDedup.set(key, objSat);
  });

  return Array.from(mapaDedup.values());
}

function sanitizarSatelitesPrepa(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const region = normalizarRegion(raw.region);
    const sexo = Math.round(numSeguro(raw.sexo, NaN));

    if (!REGIONES_VALIDAS.has(region)) {
      throw new Error(`satelites_prepa fila ${numFila}: 'region' inválida (${raw.region}).`);
    }
    if (![0, 1, 2].includes(sexo)) {
      throw new Error(`satelites_prepa fila ${numFila}: 'sexo' inválido (${raw.sexo}).`);
    }

    const key = `${region}|${sexo}`;
    const objSatPrepa: FilaUpsert = {
      region,
      sexo,
      n_encuestados_reales: Math.max(0, Math.round(numSeguro(raw.n_encuestados_reales, 0))),
      n_efectivo_kish: Number(numSeguro(raw.n_efectivo_kish, 0).toFixed(1)),
      volumen_muestra_nacional: Math.max(0, Math.round(numSeguro(raw.volumen_muestra_nacional, 0))),
      pct_micro: Number(numSeguro(raw.pct_micro, 0).toFixed(1)),
      pct_pyme: Number(numSeguro(raw.pct_pyme, 0).toFixed(1)),
      pct_corp: Number(numSeguro(raw.pct_corp, 0).toFixed(1)),
      pct_gobierno: Number(numSeguro(raw.pct_gobierno, 0).toFixed(1)),
      pct_home_office: Number(numSeguro(raw.pct_home_office, 0).toFixed(1)),
      pct_nepotismo: Number(numSeguro(raw.pct_nepotismo, 0).toFixed(1)),
      pct_pluriempleo: Number(numSeguro(raw.pct_pluriempleo, 0).toFixed(1)),
      pct_medio_tiempo: Number(numSeguro(raw.pct_medio_tiempo, 0).toFixed(1)),
      pct_desarraigo: Number(numSeguro(raw.pct_desarraigo, 0).toFixed(1)),
      pct_contrato: Number(numSeguro(raw.pct_contrato, 0).toFixed(1)),
      pct_sindicato: Number(numSeguro(raw.pct_sindicato, 0).toFixed(1)),
      pct_aguinaldo: Number(numSeguro(raw.pct_aguinaldo, 0).toFixed(1)),
      pct_afore: Number(numSeguro(raw.pct_afore, 0).toFixed(1)),
      pct_sgmm: Number(numSeguro(raw.pct_sgmm, 0).toFixed(1)),
      pct_materno: Number(numSeguro(raw.pct_materno, 0).toFixed(1)),
      indice_privilegio: Number(numSeguro(raw.indice_privilegio, 2.3).toFixed(2)),
      hrs_doble_jornada_hombres: Number(numSeguro(raw.hrs_doble_jornada_hombres, 0).toFixed(1)),
      hrs_doble_jornada_mujeres: Number(numSeguro(raw.hrs_doble_jornada_mujeres, 0).toFixed(1)),
      brecha_genero_hogar_hrs: Number(numSeguro(raw.brecha_genero_hogar_hrs, 0).toFixed(1)),
      updated_at: new Date().toISOString()
    };

    if (raw.pct_formalidad_inegi != null && raw.pct_formalidad_inegi !== '') {
      objSatPrepa.pct_formalidad_inegi = Number(numSeguro(raw.pct_formalidad_inegi, 0).toFixed(1));
    }

    mapaDedup.set(key, objSatPrepa);
  });

  return Array.from(mapaDedup.values());
}

function sanitizarBenchmarksPrepa(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const anio = Math.round(numSeguro(raw.anio, NaN));
    const region = normalizarRegion(raw.region);
    const sexo = Math.round(numSeguro(raw.sexo, NaN));
    const sueldo = Number(numSeguro(raw.sueldo_promedio_mensual, NaN).toFixed(2));

    if (!Number.isFinite(anio) || anio < 2015 || anio > 2050) {
      throw new Error(`benchmarks_prepa fila ${numFila}: 'anio' inválido (${raw.anio}).`);
    }
    if (!REGIONES_VALIDAS.has(region)) {
      throw new Error(`benchmarks_prepa fila ${numFila}: 'region' inválida (${raw.region}).`);
    }
    if (![0, 1, 2].includes(sexo)) {
      throw new Error(`benchmarks_prepa fila ${numFila}: 'sexo' inválido (${raw.sexo}).`);
    }
    if (!Number.isFinite(sueldo) || sueldo <= 0) {
      throw new Error(`benchmarks_prepa fila ${numFila}: 'sueldo_promedio_mensual' inválido (${raw.sueldo_promedio_mensual}).`);
    }

    const formVal = raw.formalidad_pct != null && raw.formalidad_pct !== '' ? Number(numSeguro(raw.formalidad_pct, 0).toFixed(2)) : null;
    const desempVal = raw.tasa_desempleo_pct != null && raw.tasa_desempleo_pct !== '' ? Number(numSeguro(raw.tasa_desempleo_pct, 0).toFixed(2)) : null;

    const key = `${anio}|${region}|${sexo}`;
    const objPrepa: FilaUpsert = {
      anio,
      region,
      sexo,
      sueldo_promedio_mensual: sueldo,
      formalidad_pct: formVal,
      tasa_desempleo_pct: desempVal,
      n_encuestados: Math.max(0, Math.round(numSeguro(raw.n_encuestados, 0))),
      updated_at: new Date().toISOString()
    };

    if (raw.sueldo_joven_22_29 !== undefined) {
      const sj = Number(raw.sueldo_joven_22_29);
      objPrepa.sueldo_joven_22_29 = raw.sueldo_joven_22_29 !== '' && Number.isFinite(sj) && sj > 0 ? Number(sj.toFixed(2)) : null;
    }
    if (raw.sueldo_30_mas !== undefined) {
      const s30 = Number(raw.sueldo_30_mas);
      objPrepa.sueldo_30_mas = raw.sueldo_30_mas !== '' && Number.isFinite(s30) && s30 > 0 ? Number(s30.toFixed(2)) : null;
    }

    mapaDedup.set(key, objPrepa);
  });

  return Array.from(mapaDedup.values());
}

function sanitizarDimCarreras(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();
  const tieneEjecutivo = rows.some(r => r.nombre_ejecutivo !== undefined);
  const tieneSemestres = rows.some(r => r.semestres_default !== undefined);
  const tieneCapex = rows.some(r => r.capex_mxn !== undefined);

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const cve_carrera = padCve(raw.cve_carrera);
    const nombre_carrera = String(raw.nombre_carrera ?? '').trim();

    if (!cve_carrera || cve_carrera === '000000' || cve_carrera === '999999') return;
    if (!nombre_carrera) {
      throw new Error(`dim_carreras fila ${numFila}: 'nombre_carrera' vacío para CVE ${cve_carrera}.`);
    }

    const obj: FilaUpsert = {
      cve_carrera,
      nombre_carrera
    };

    if (tieneEjecutivo) {
      const ej = String(raw.nombre_ejecutivo ?? '').trim();
      obj.nombre_ejecutivo = ej || null;
    }
    if (tieneSemestres) {
      const sem = Number(raw.semestres_default);
      obj.semestres_default = Number.isFinite(sem) && sem >= 4 && sem <= 16 ? Math.round(sem) : null;
    }
    if (tieneCapex) {
      const cap = Number(raw.capex_mxn);
      obj.capex_mxn = Number.isFinite(cap) && cap > 0 ? Math.round(cap) : null;
    }

    mapaDedup.set(cve_carrera, obj);
  });

  return Array.from(mapaDedup.values());
}

function enteroNullable(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
}

function decimalNullable(raw: unknown, decimales = 1): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Number(n.toFixed(decimales)) : null;
}

function sanitizarPerfilEdadAnuies(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const cve_carrera = padCve(raw.cve_carrera);
    const region = normalizarRegion(raw.region);
    const sexo = Math.round(numSeguro(raw.sexo, NaN));

    if (!REGIONES_VALIDAS.has(region)) {
      throw new Error(`perfil_edad_anuies fila ${numFila}: 'region' inválida (${raw.region}).`);
    }
    if (![0, 1, 2].includes(sexo)) {
      throw new Error(`perfil_edad_anuies fila ${numFila}: 'sexo' inválido (${raw.sexo}).`);
    }
    if (!cve_carrera || cve_carrera === '000000' || cve_carrera === '999999') return;

    const p25 = raw.sueldo_p25_mensual !== undefined ? decimalNullable(raw.sueldo_p25_mensual, 2) : undefined;
    const p50 = raw.sueldo_p50_mediana !== undefined ? decimalNullable(raw.sueldo_p50_mediana, 2) : undefined;
    const p75 = raw.sueldo_p75_mensual !== undefined ? decimalNullable(raw.sueldo_p75_mensual, 2) : undefined;
    if (p25 != null && p50 != null && p75 != null && (p25 > p50 || p50 > p75)) {
      throw new Error(`perfil_edad_anuies fila ${numFila}: cuartiles inconsistentes (${p25} <= ${p50} <= ${p75}) para CVE ${cve_carrera}.`);
    }

    const key = `${cve_carrera}|${region}|${sexo}`;
    const objEdad: FilaUpsert = {
      cve_carrera,
      region,
      sexo,
      sueldo_joven_22_29: decimalNullable(raw.sueldo_joven_22_29, 2),
      sueldo_consolidado_30_40: decimalNullable(raw.sueldo_consolidado_30_40, 2),
      sueldo_senior_41_mas: decimalNullable(raw.sueldo_senior_41_mas, 2),
      n_joven_22_29: Math.max(0, Math.round(numSeguro(raw.n_joven_22_29, 0))),
      n_consolidado_30_40: Math.max(0, Math.round(numSeguro(raw.n_consolidado_30_40, 0))),
      n_senior_41_mas: Math.max(0, Math.round(numSeguro(raw.n_senior_41_mas, 0))),
      factor_salario_joven: decimalNullable(raw.factor_salario_joven, 3),
      lugares_ofertados_anual: enteroNullable(raw.lugares_ofertados_anual),
      solicitudes_anual: enteroNullable(raw.solicitudes_anual),
      nuevo_ingreso_anual: enteroNullable(raw.nuevo_ingreso_anual),
      egresados_anual: enteroNullable(raw.egresados_anual),
      titulados_anual: enteroNullable(raw.titulados_anual),
      tasa_admision_pct: decimalNullable(raw.tasa_admision_pct, 1),
      tasa_titulacion_pct: decimalNullable(raw.tasa_titulacion_pct, 1),
      pct_matricula_publica: decimalNullable(raw.pct_matricula_publica, 1),
      updated_at: new Date().toISOString()
    };
    if (p25 !== undefined) objEdad.sueldo_p25_mensual = p25;
    if (p50 !== undefined) objEdad.sueldo_p50_mediana = p50;
    if (p75 !== undefined) objEdad.sueldo_p75_mensual = p75;

    mapaDedup.set(key, objEdad);
  });

  return Array.from(mapaDedup.values());
}

function sanitizarCostosOcultosCarrera(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
  const mapaDedup = new Map<string, FilaUpsert>();

  rows.forEach((raw, idx) => {
    const numFila = offsetFila + idx + 1;
    const cve_carrera = padCve(raw.cve_carrera);
    if (!cve_carrera || cve_carrera === '000000' || cve_carrera === '999999') return;

    const tRaw = String(raw.tipo_exposicion_ia ?? 'aumentacion').trim().toLowerCase();
    const tipo_exposicion_ia = TIPOS_EXPOSICION_IA_VALIDOS.has(tRaw) ? tRaw : 'aumentacion';

    const sTxt = (v: unknown, campo: string, requerido = false) => {
      const txt = String(v ?? '').trim();
      if (requerido && !txt) {
        throw new Error(`costos_ocultos_carrera fila ${numFila}: campo '${campo}' vacío para CVE ${cve_carrera}.`);
      }
      return txt;
    };

    mapaDedup.set(cve_carrera, {
      cve_carrera,
      indice_carga_oculta: Math.max(0, Math.round(numSeguro(raw.indice_carga_oculta, 0))),
      categoria_carga: sTxt(raw.categoria_carga, 'categoria_carga', true),
      inversion_inicial_min_mxn: Math.max(0, Math.round(numSeguro(raw.inversion_inicial_min_mxn, 0))),
      inversion_inicial_max_mxn: Math.max(0, Math.round(numSeguro(raw.inversion_inicial_max_mxn, 0))),
      gasto_semestral_min_mxn: Math.max(0, Math.round(numSeguro(raw.gasto_semestral_min_mxn, 0))),
      gasto_semestral_max_mxn: Math.max(0, Math.round(numSeguro(raw.gasto_semestral_max_mxn, 0))),
      total_estandar_min_mxn: Math.max(0, Math.round(numSeguro(raw.total_estandar_min_mxn, 0))),
      total_estandar_max_mxn: Math.max(0, Math.round(numSeguro(raw.total_estandar_max_mxn, 0))),
      total_supervivencia_min_mxn: Math.max(0, Math.round(numSeguro(raw.total_supervivencia_min_mxn, 0))),
      total_supervivencia_max_mxn: Math.max(0, Math.round(numSeguro(raw.total_supervivencia_max_mxn, 0))),
      etapa_pico_gasto: sTxt(raw.etapa_pico_gasto, 'etapa_pico_gasto'),
      sensibilidad_macro: sTxt(raw.sensibilidad_macro, 'sensibilidad_macro'),
      req_tecnologia_software: sTxt(raw.req_tecnologia_software, 'req_tecnologia_software'),
      req_materiales_instrumental: sTxt(raw.req_materiales_instrumental, 'req_materiales_instrumental'),
      req_uniformes_epp_bioseguridad: sTxt(raw.req_uniformes_epp_bioseguridad, 'req_uniformes_epp_bioseguridad'),
      req_practicas_salidas_otros: sTxt(raw.req_practicas_salidas_otros, 'req_practicas_salidas_otros'),
      gastos_trampa: sTxt(raw.gastos_trampa, 'gastos_trampa'),
      estrategias_ahorro_mx: sTxt(raw.estrategias_ahorro_mx, 'estrategias_ahorro_mx'),
      explicacion_extendida: sTxt(raw.explicacion_extendida, 'explicacion_extendida'),
      categoria_riesgo_ia: sTxt(raw.categoria_riesgo_ia, 'categoria_riesgo_ia'),
      tipo_exposicion_ia,
      justificacion_ia_mx: sTxt(raw.justificacion_ia_mx, 'justificacion_ia_mx'),
      updated_at: new Date().toISOString()
    });
  });

  return Array.from(mapaDedup.values());
}

function verificarTokenAdmin(recibido: string, esperado: string): boolean {
  if (!recibido || !esperado) return false;
  const hashA = createHash('sha256').update(recibido, 'utf8').digest();
  const hashB = createHash('sha256').update(esperado, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

function revalidarTodasLasRutas() {
  revalidateTag('dataroi-datos', { expire: 0 });
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/descubrir');
  revalidatePath('/comparar');
  revalidatePath('/laboratorio');
  revalidatePath('/metodologia');
  revalidatePath('/carrera/[id]', 'page');
}

async function construirReporteImpacto(
  admin: SupabaseClient,
  antes: SnapshotMercado,
  despues: SnapshotMercado
) {
  const setAntes = new Set(antes.carreras_cves || []);
  const cvesNuevas = (despues.carreras_cves || []).filter(cve => !setAntes.has(cve));

  const { data: dimRows } = await admin
    .from('dim_carreras')
    .select('cve_carrera, nombre_carrera, nombre_ejecutivo');
  const mapaNombres: Record<string, string> = {};
  ((dimRows || []) as DimNombreRow[]).forEach(d => {
    mapaNombres[padCve(d.cve_carrera)] = d.nombre_ejecutivo || d.nombre_carrera;
  });

  const variacionesCarreras: {
    cve_carrera: string;
    nombre: string;
    antes: number;
    despues: number;
    diff_mxn: number;
    diff_pct: number;
  }[] = [];

  const mapaAntes = antes.sueldo_por_carrera || {};
  Object.entries(despues.sueldo_por_carrera || {}).forEach(([cve, sDesp]) => {
    const sAnt = mapaAntes[cve];
    if (!sAnt || sAnt <= 0) return;
    const diffMxn = sDesp - sAnt;
    const diffPct = Number(((diffMxn / sAnt) * 100).toFixed(1));
    if (Math.abs(diffMxn) >= 1) {
      variacionesCarreras.push({
        cve_carrera: cve,
        nombre: mapaNombres[cve] || `Carrera ${cve}`,
        antes: sAnt,
        despues: sDesp,
        diff_mxn: diffMxn,
        diff_pct: diffPct
      });
    }
  });

  const topAlzas = [...variacionesCarreras].filter(v => v.diff_mxn > 0).sort((a, b) => b.diff_mxn - a.diff_mxn).slice(0, 5);
  const topBajas = [...variacionesCarreras].filter(v => v.diff_mxn < 0).sort((a, b) => a.diff_mxn - b.diff_mxn).slice(0, 5);

  return {
    antes: {
      etiqueta_corte: antes.etiqueta_corte,
      rango_anios: antes.rango_anios,
      total_carreras_certificadas: antes.total_carreras_certificadas,
      media_salarial_nacional: antes.media_salarial_nacional,
      sueldo_prepa_nacional: antes.sueldo_prepa_nacional,
      calidad_oit_prepa_nacional: antes.calidad_oit_prepa_nacional,
      desempleo_prepa_nacional: antes.desempleo_prepa_nacional,
      total_filas_predicciones: antes.total_filas_predicciones,
      total_filas_satelites_prepa: antes.total_filas_satelites_prepa
    },
    despues: {
      etiqueta_corte: despues.etiqueta_corte,
      rango_anios: despues.rango_anios,
      total_carreras_certificadas: despues.total_carreras_certificadas,
      media_salarial_nacional: despues.media_salarial_nacional,
      sueldo_prepa_nacional: despues.sueldo_prepa_nacional,
      calidad_oit_prepa_nacional: despues.calidad_oit_prepa_nacional,
      desempleo_prepa_nacional: despues.desempleo_prepa_nacional,
      total_filas_predicciones: despues.total_filas_predicciones,
      total_filas_satelites_prepa: despues.total_filas_satelites_prepa
    },
    carreras_nuevas: cvesNuevas.map(cve => ({
      cve_carrera: cve,
      nombre: mapaNombres[cve] || `Carrera ${cve}`
    })),
    topAlzas,
    topBajas
  };
}

async function actualizarMetaPipeline(
  admin: SupabaseClient,
  metaPayload: MetaPipelinePayloadInput | null,
  aniosNuevos: number[]
): Promise<boolean> {
  if (!metaPayload && aniosNuevos.length === 0) return false;
  const metaActual = await cargarMetaPipeline(admin);

  const anioInicioFinal = numSeguro(
    metaPayload?.anio_inicio,
    aniosNuevos.length > 0 ? Math.min(metaActual.anio_inicio, ...aniosNuevos) : metaActual.anio_inicio
  );
  const ultimoAnioFinal = numSeguro(
    metaPayload?.ultimo_anio,
    aniosNuevos.length > 0 ? Math.max(metaActual.ultimo_anio, ...aniosNuevos) : metaActual.ultimo_anio
  );
  const ultimoTrimFinal = Math.min(
    4,
    Math.max(1, Math.round(numSeguro(metaPayload?.ultimo_trimestre, metaActual.ultimo_trimestre)))
  );
  const etiquetaCorteFinal = String(metaPayload?.etiqueta_corte || `${ultimoAnioFinal} Q${ultimoTrimFinal}`).trim();
  const etiquetaPesosFinal = String(metaPayload?.etiqueta_pesos_base || `Pesos constantes ${etiquetaCorteFinal}`).trim();
  const inpcBaseFinal =
    metaPayload?.inpc_base != null && metaPayload.inpc_base !== ''
      ? Number(metaPayload.inpc_base)
      : metaActual.inpc_base;
  const costosRoiFinal = metaPayload?.costos_roi || metaActual.costos_roi;

  const upsertMetaObj: Record<string, unknown> = {
    id: 1,
    anio_inicio: anioInicioFinal,
    ultimo_anio: ultimoAnioFinal,
    ultimo_trimestre: ultimoTrimFinal,
    etiqueta_corte: etiquetaCorteFinal,
    etiqueta_pesos_base: etiquetaPesosFinal,
    inpc_base: inpcBaseFinal,
    costos_roi: costosRoiFinal,
    updated_at: new Date().toISOString()
  };

  if (metaPayload?.canasta_alimentaria_urbana != null) {
    upsertMetaObj.canasta_alimentaria_urbana = Number(metaPayload.canasta_alimentaria_urbana);
  }
  if (metaPayload?.canasta_completa_urbana != null) {
    upsertMetaObj.canasta_completa_urbana = Number(metaPayload.canasta_completa_urbana);
  }
  if (metaPayload?.canasta_alimentaria_rural != null) {
    upsertMetaObj.canasta_alimentaria_rural = Number(metaPayload.canasta_alimentaria_rural);
  }
  if (metaPayload?.canasta_completa_rural != null) {
    upsertMetaObj.canasta_completa_rural = Number(metaPayload.canasta_completa_rural);
  }
  if (metaPayload?.etiqueta_canasta != null && String(metaPayload.etiqueta_canasta).trim() !== '') {
    upsertMetaObj.etiqueta_canasta = String(metaPayload.etiqueta_canasta).trim();
  }

  const { error: errMeta } = await admin.from('meta_pipeline').upsert(upsertMetaObj, { onConflict: 'id' });
  if (errMeta) {
    throw new Error(`Error actualizando meta_pipeline: ${errMeta.message}`);
  }
  return true;
}

// GET /api/ingesta -> Devuelve el estado actual vivo de la base de datos (protegido por token en header)
export async function GET(req: NextRequest) {
  try {
    const tokenEsperado = process.env.INGESTA_ADMIN_TOKEN || '';
    if (!tokenEsperado) {
      return NextResponse.json(
        { error: 'Falta configurar INGESTA_ADMIN_TOKEN en .env.local del servidor.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const tokenRecibido = req.headers.get('x-ingesta-token') || '';
    if (!verificarTokenAdmin(tokenRecibido, tokenEsperado)) {
      return NextResponse.json(
        { error: 'Clave de administrador requerida o incorrecta.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return NextResponse.json(
        { error: 'Variables de Supabase no configuradas.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const client = createClient(url, key, { auth: { persistSession: false } });
    const [snapshot, meta] = await Promise.all([
      capturarSnapshotActual(client),
      cargarMetaPipeline(client)
    ]);

    const payload = {
      ok: true,
      meta,
      snapshot: {
        etiqueta_corte: snapshot.etiqueta_corte,
        rango_anios: snapshot.rango_anios,
        ultimo_anio: snapshot.ultimo_anio,
        total_carreras_certificadas: snapshot.total_carreras_certificadas,
        media_salarial_nacional: snapshot.media_salarial_nacional,
        sueldo_prepa_nacional: snapshot.sueldo_prepa_nacional,
        calidad_oit_prepa_nacional: snapshot.calidad_oit_prepa_nacional,
        desempleo_prepa_nacional: snapshot.desempleo_prepa_nacional,
        total_filas_predicciones: snapshot.total_filas_predicciones,
        total_filas_satelites: snapshot.total_filas_satelites,
        total_filas_prepa: snapshot.total_filas_prepa,
        total_filas_satelites_prepa: snapshot.total_filas_satelites_prepa,
        total_filas_perfil_edad: snapshot.total_filas_perfil_edad,
        total_filas_costos_ocultos: snapshot.total_filas_costos_ocultos
      },
      serviceRoleConfigurado: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      adminTokenConfigurado: Boolean(process.env.INGESTA_ADMIN_TOKEN)
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store'
      }
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error consultando el estado actual.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

// POST /api/ingesta -> Protocolo escalable en 3 fases (iniciar -> lote -> finalizar) + compatibilidad directa
export async function POST(req: NextRequest) {
  try {
    const tokenEsperado = process.env.INGESTA_ADMIN_TOKEN;
    if (!tokenEsperado) {
      return NextResponse.json(
        { error: 'Falta configurar INGESTA_ADMIN_TOKEN en .env.local del servidor.' },
        { status: 500 }
      );
    }

    const tokenRecibido = req.headers.get('x-ingesta-token') || '';
    if (!verificarTokenAdmin(tokenRecibido, tokenEsperado)) {
      return NextResponse.json(
        { error: 'Clave de administrador incorrecta. Acceso denegado.' },
        { status: 401 }
      );
    }

    let body: IngestaRequestBody;
    try {
      body = (await req.json()) as IngestaRequestBody;
    } catch {
      return NextResponse.json(
        { error: 'Cuerpo JSON inválido o malformado.' },
        { status: 400 }
      );
    }
    const accion = typeof body?.accion === 'string' ? body.accion : 'completo';
    const modoDryRun = Boolean(body?.dryRun);
    const admin = crearSupabaseAdmin();

    // ----------------------------------------------------------------------
    // FASE 1: INICIAR (Captura Snapshot "Antes" para el diff final)
    // ----------------------------------------------------------------------
    if (accion === 'iniciar') {
      const snapshotAntes = await capturarSnapshotActual(admin);
      return NextResponse.json({
        ok: true,
        accion: 'iniciar',
        snapshotAntes
      });
    }

    // ----------------------------------------------------------------------
    // FASE 2: LOTE (Valida y sube un paquete pequeño <= 350 KB por request)
    // ----------------------------------------------------------------------
    if (accion === 'lote') {
      const tabla = body?.tabla as TablaIngesta;
      const filasRaw = Array.isArray(body?.filas) ? body.filas : [];
      const offsetFila = Math.max(0, Math.round(numSeguro(body?.offsetFila, 0)));

      if (filasRaw.length === 0) {
        return NextResponse.json({ ok: true, dryRun: modoDryRun, tabla, procesadas: 0, aniosDetectados: [] });
      }

      let limpias: FilaUpsert[] = [];
      let onConflict = '';
      let aniosDetectados: number[] = [];

      if (tabla === 'predicciones_roi') {
        limpias = sanitizarPredicciones(filasRaw, offsetFila);
        onConflict = 'anio,cve_ent,sexo,cve_carrera,tipo_dato';
        aniosDetectados = Array.from(new Set(limpias.map(r => Number(r.anio)).filter(Number.isFinite)));
      } else if (tabla === 'satelites_cultura') {
        limpias = sanitizarSatelites(filasRaw, offsetFila);
        onConflict = 'cve_carrera,region,sexo';
      } else if (tabla === 'benchmarks_prepa') {
        limpias = sanitizarBenchmarksPrepa(filasRaw, offsetFila);
        onConflict = 'anio,region,sexo';
      } else if (tabla === 'satelites_prepa') {
        limpias = sanitizarSatelitesPrepa(filasRaw, offsetFila);
        onConflict = 'region,sexo';
      } else if (tabla === 'dim_carreras') {
        limpias = sanitizarDimCarreras(filasRaw, offsetFila);
        onConflict = 'cve_carrera';
      } else if (tabla === 'perfil_edad_anuies') {
        limpias = sanitizarPerfilEdadAnuies(filasRaw, offsetFila);
        onConflict = 'cve_carrera,region,sexo';
      } else if (tabla === 'costos_ocultos_carrera') {
        limpias = sanitizarCostosOcultosCarrera(filasRaw, offsetFila);
        onConflict = 'cve_carrera';
      } else {
        return NextResponse.json({ error: `Tabla de ingesta no soportada: ${String(tabla)}` }, { status: 400 });
      }

      if (modoDryRun) {
        return NextResponse.json({
          ok: true,
          dryRun: true,
          tabla,
          procesadas: limpias.length,
          aniosDetectados
        });
      }

      const procesadas = await upsertEnLotes(admin, tabla, limpias, onConflict);
      return NextResponse.json({
        ok: true,
        dryRun: false,
        tabla,
        procesadas,
        aniosDetectados
      });
    }

    // ----------------------------------------------------------------------
    // FASE 3: FINALIZAR (Actualiza meta_pipeline, revalida rutas y arma diff)
    // ----------------------------------------------------------------------
    if (accion === 'finalizar') {
      const metaPayload = body?.meta_pipeline && typeof body.meta_pipeline === 'object' ? body.meta_pipeline : null;
      const aniosNuevos = Array.isArray(body?.aniosDetectadosPred)
        ? body.aniosDetectadosPred.map((a: unknown) => Number(a)).filter(Number.isFinite)
        : [];
      const conteos = body?.conteos && typeof body.conteos === 'object' ? body.conteos : {};

      if (modoDryRun) {
        return NextResponse.json({
          ok: true,
          dryRun: true,
          mensaje: 'Validación por lotes exitosa (Modo Simulación: no se modificó la base de datos).',
          resumenValidacion: {
            predicciones_validas: numSeguro(conteos.predicciones_roi, 0),
            satelites_validos: numSeguro(conteos.satelites_cultura, 0),
            benchmarks_prepa_validos: numSeguro(conteos.benchmarks_prepa, 0),
            satelites_prepa_validos: numSeguro(conteos.satelites_prepa, 0),
            dim_carreras_validas: numSeguro(conteos.dim_carreras, 0),
            perfil_edad_anuies_validos: numSeguro(conteos.perfil_edad_anuies, 0),
            costos_ocultos_validos: numSeguro(conteos.costos_ocultos_carrera, 0),
            actualiza_meta: Boolean(metaPayload)
          }
        });
      }

      const actualizoMeta = await actualizarMetaPipeline(admin, metaPayload, aniosNuevos);
      const despues = await capturarSnapshotActual(admin);
      const antes: SnapshotMercado =
        body?.snapshotAntes && typeof body.snapshotAntes === 'object'
          ? (body.snapshotAntes as SnapshotMercado)
          : despues;

      const impacto = await construirReporteImpacto(admin, antes, despues);
      revalidarTodasLasRutas();

      return NextResponse.json({
        ok: true,
        dryRun: false,
        mensaje: `Corte ${despues.etiqueta_corte} publicado en tiempo real por lotes y caché global revalidado.`,
        conteos: {
          ...conteos,
          meta_pipeline: actualizoMeta ? 1 : 0
        },
        impacto
      });
    }

    // ----------------------------------------------------------------------
    // MODO DIRECTO COMPATIBLE (1 sola petición para scripts pequeños)
    // ----------------------------------------------------------------------
    const predRaw = Array.isArray(body?.predicciones_roi) ? body.predicciones_roi : [];
    const satRaw = Array.isArray(body?.satelites_cultura) ? body.satelites_cultura : [];
    const prepaRaw = Array.isArray(body?.benchmarks_prepa) ? body.benchmarks_prepa : [];
    const satPrepaRaw = Array.isArray(body?.satelites_prepa) ? body.satelites_prepa : [];
    const dimRaw = Array.isArray(body?.dim_carreras) ? body.dim_carreras : [];
    const perfilEdadRaw = Array.isArray(body?.perfil_edad_anuies) ? body.perfil_edad_anuies : [];
    const costosOcultosRaw = Array.isArray(body?.costos_ocultos_carrera) ? body.costos_ocultos_carrera : [];
    const metaPayload = body?.meta_pipeline && typeof body.meta_pipeline === 'object' ? body.meta_pipeline : null;

    if (
      predRaw.length === 0 &&
      satRaw.length === 0 &&
      prepaRaw.length === 0 &&
      satPrepaRaw.length === 0 &&
      dimRaw.length === 0 &&
      perfilEdadRaw.length === 0 &&
      costosOcultosRaw.length === 0 &&
      !metaPayload
    ) {
      return NextResponse.json(
        { error: 'No se recibió ningún archivo ni actualización de metadatos para procesar.' },
        { status: 400 }
      );
    }

    const dimLimpias = dimRaw.length > 0 ? sanitizarDimCarreras(dimRaw) : [];
    const predLimpias = predRaw.length > 0 ? sanitizarPredicciones(predRaw) : [];
    const satLimpias = satRaw.length > 0 ? sanitizarSatelites(satRaw) : [];
    const prepaLimpias = prepaRaw.length > 0 ? sanitizarBenchmarksPrepa(prepaRaw) : [];
    const satPrepaLimpias = satPrepaRaw.length > 0 ? sanitizarSatelitesPrepa(satPrepaRaw) : [];
    const perfilEdadLimpias = perfilEdadRaw.length > 0 ? sanitizarPerfilEdadAnuies(perfilEdadRaw) : [];
    const costosOcultosLimpias = costosOcultosRaw.length > 0 ? sanitizarCostosOcultosCarrera(costosOcultosRaw) : [];

    const antes = await capturarSnapshotActual(admin);

    if (modoDryRun) {
      return NextResponse.json({
        ok: true,
        dryRun: true,
        mensaje: 'Validación exitosa (Modo Simulación: no se modificó la base de datos).',
        resumenValidacion: {
          predicciones_validas: predLimpias.length,
          satelites_validos: satLimpias.length,
          benchmarks_prepa_validos: prepaLimpias.length,
          satelites_prepa_validos: satPrepaLimpias.length,
          dim_carreras_validas: dimLimpias.length,
          perfil_edad_anuies_validos: perfilEdadLimpias.length,
          costos_ocultos_validos: costosOcultosLimpias.length,
          actualiza_meta: Boolean(metaPayload)
        }
      });
    }

    const conteos = {
      dim_carreras: 0,
      predicciones_roi: 0,
      satelites_cultura: 0,
      benchmarks_prepa: 0,
      satelites_prepa: 0,
      perfil_edad_anuies: 0,
      costos_ocultos_carrera: 0,
      meta_pipeline: 0
    };

    if (dimLimpias.length > 0) {
      conteos.dim_carreras = await upsertEnLotes(admin, 'dim_carreras', dimLimpias, 'cve_carrera');
    }
    if (satLimpias.length > 0) {
      conteos.satelites_cultura = await upsertEnLotes(admin, 'satelites_cultura', satLimpias, 'cve_carrera,region,sexo');
    }
    if (satPrepaLimpias.length > 0) {
      conteos.satelites_prepa = await upsertEnLotes(admin, 'satelites_prepa', satPrepaLimpias, 'region,sexo');
    }
    if (predLimpias.length > 0) {
      conteos.predicciones_roi = await upsertEnLotes(
        admin,
        'predicciones_roi',
        predLimpias,
        'anio,cve_ent,sexo,cve_carrera,tipo_dato'
      );
    }
    if (prepaLimpias.length > 0) {
      conteos.benchmarks_prepa = await upsertEnLotes(admin, 'benchmarks_prepa', prepaLimpias, 'anio,region,sexo');
    }
    if (perfilEdadLimpias.length > 0) {
      conteos.perfil_edad_anuies = await upsertEnLotes(
        admin,
        'perfil_edad_anuies',
        perfilEdadLimpias,
        'cve_carrera,region,sexo'
      );
    }
    if (costosOcultosLimpias.length > 0) {
      conteos.costos_ocultos_carrera = await upsertEnLotes(
        admin,
        'costos_ocultos_carrera',
        costosOcultosLimpias,
        'cve_carrera'
      );
    }

    const aniosNuevos = predLimpias.map(r => Number(r.anio)).filter(Number.isFinite);
    const actualizoMeta = await actualizarMetaPipeline(admin, metaPayload, aniosNuevos);
    conteos.meta_pipeline = actualizoMeta ? 1 : 0;

    const despues = await capturarSnapshotActual(admin);
    const impacto = await construirReporteImpacto(admin, antes, despues);
    revalidarTodasLasRutas();

    return NextResponse.json({
      ok: true,
      dryRun: false,
      mensaje: `Corte ${despues.etiqueta_corte} publicado en tiempo real y caché global revalidado.`,
      conteos,
      impacto
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error interno durante la ingesta de datos.') },
      { status: 500 }
    );
  }
}