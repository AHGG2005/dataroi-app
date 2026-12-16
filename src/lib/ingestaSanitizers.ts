import {
  padCve,
  numSeguro,
  normalizarRegion
} from '@/lib/dataroiEngine';

export type FilaCsvCruda = Record<string, unknown>;
export type ValorUpsert = string | number | boolean | null;
export type FilaUpsert = Record<string, ValorUpsert>;

export const REGIONES_VALIDAS = new Set(['nacional', 'norte', 'noroeste', 'bajio', 'centro', 'sur']);
export const TIPOS_EXPOSICION_IA_VALIDOS = new Set(['automatizacion', 'aumentacion', 'resiliente']);

export function sanitizarPredicciones(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarSatelites(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarSatelitesPrepa(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarBenchmarksPrepa(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarDimCarreras(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarPerfilEdadAnuies(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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

export function sanitizarCostosOcultosCarrera(rows: FilaCsvCruda[], offsetFila = 0): FilaUpsert[] {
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
