import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { actualizarMetaPipeline, huboEscrituraEnConteos } from '@/lib/ingestaMeta';
import { construirVersionCorte, COSTOS_ROI_DEFAULT } from '@/lib/dataroiEngine';

function crearMockSupabaseAdmin(metaRow: Record<string, unknown>) {
  const upserts: Array<{ payload: Record<string, unknown>; options: unknown }> = [];

  const admin = {
    from(table: string) {
      if (table !== 'meta_pipeline') {
        throw new Error(`Tabla inesperada: ${table}`);
      }
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: metaRow, error: null };
                }
              };
            }
          };
        },
        async upsert(payload: Record<string, unknown>, options: unknown) {
          upserts.push({ payload, options });
          return { error: null };
        }
      };
    }
  } as unknown as SupabaseClient;

  return { admin, upserts };
}

describe('actualizarMetaPipeline y rotación de versión en subidas parciales', () => {
  it('rota updated_at y ?corte= al subir solo un CSV parcial sin metaPayload ni aniosNuevos', async () => {
    const fechaAnterior = '2026-10-01T12:00:00.000Z';
    const { admin, upserts } = crearMockSupabaseAdmin({
      id: 1,
      anio_inicio: 2021,
      ultimo_anio: 2026,
      ultimo_trimestre: 3,
      etiqueta_corte: '2026 Q3',
      etiqueta_pesos_base: 'Pesos constantes 2026 Q3',
      inpc_base: 145.5687,
      costos_roi: COSTOS_ROI_DEFAULT,
      updated_at: fechaAnterior
    });

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T18:00:00.000Z'));

    try {
      const huboEscritura = huboEscrituraEnConteos({ costos_ocultos_carrera: 120 });
      expect(huboEscritura).toBe(true);

      const actualizado = await actualizarMetaPipeline(admin, null, [], huboEscritura);
      expect(actualizado).toBe(true);
      expect(upserts).toHaveLength(1);

      const row = upserts[0].payload;
      expect(row.id).toBe(1);
      expect(row.etiqueta_corte).toBe('2026 Q3');
      expect(row.ultimo_trimestre).toBe(3);
      expect(row.inpc_base).toBe(145.5687);
      expect(row.updated_at).toBe('2026-12-16T18:00:00.000Z');

      const corteAntes = construirVersionCorte({
        etiqueta_corte: '2026 Q3',
        updated_at: fechaAnterior
      });
      const corteDespues = construirVersionCorte({
        etiqueta_corte: String(row.etiqueta_corte),
        updated_at: String(row.updated_at)
      });
      expect(corteDespues).not.toBe(corteAntes);
    } finally {
      vi.useRealTimers();
    }
  });

  it('no escribe en meta_pipeline cuando no hubo cambios en tablas ni metaPayload', async () => {
    const { admin, upserts } = crearMockSupabaseAdmin({ id: 1 });
    expect(huboEscrituraEnConteos({ dim_carreras: 0, meta_pipeline: 1 })).toBe(false);

    const actualizado = await actualizarMetaPipeline(admin, null, [], false);
    expect(actualizado).toBe(false);
    expect(upserts).toHaveLength(0);
  });

  it('detecta escrituras en cualquiera de las 7 tablas de ingesta', () => {
    expect(huboEscrituraEnConteos({ dim_carreras: 3 })).toBe(true);
    expect(huboEscrituraEnConteos({ satelites_cultura: 1 })).toBe(true);
    expect(huboEscrituraEnConteos({ perfil_edad_anuies: 5 })).toBe(true);
    expect(huboEscrituraEnConteos({})).toBe(false);
  });
});
