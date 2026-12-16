import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cargarMetaPipeline,
  numSeguro,
  type CostosEscenarioROI
} from '@/lib/dataroiEngine';

export interface MetaPipelinePayloadInput {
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

export const TABLAS_INGESTA_DATOS = [
  'dim_carreras',
  'predicciones_roi',
  'satelites_cultura',
  'benchmarks_prepa',
  'satelites_prepa',
  'perfil_edad_anuies',
  'costos_ocultos_carrera'
] as const;

export function huboEscrituraEnConteos(conteos: Record<string, unknown> | null | undefined): boolean {
  if (!conteos || typeof conteos !== 'object') return false;
  return TABLAS_INGESTA_DATOS.some(tabla => numSeguro(conteos[tabla], 0) > 0);
}

/**
 * Persiste cambios en meta_pipeline o rota updated_at cuando una carga parcial
 * modifica al menos una tabla de datos sin incluir DataROI_Meta_Corte.json.
 */
export async function actualizarMetaPipeline(
  admin: SupabaseClient,
  metaPayload: MetaPipelinePayloadInput | null,
  aniosNuevos: number[],
  forzarRotacionUpdatedAt = false
): Promise<boolean> {
  if (!metaPayload && aniosNuevos.length === 0 && !forzarRotacionUpdatedAt) return false;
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
  const etiquetaCorteFinal = String(metaPayload?.etiqueta_corte || metaActual.etiqueta_corte || `${ultimoAnioFinal} Q${ultimoTrimFinal}`).trim();
  const etiquetaPesosFinal = String(metaPayload?.etiqueta_pesos_base || metaActual.etiqueta_pesos_base || `Pesos constantes ${etiquetaCorteFinal}`).trim();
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
