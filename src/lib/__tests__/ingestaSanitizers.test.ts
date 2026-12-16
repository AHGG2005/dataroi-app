import { describe, it, expect } from 'vitest';
import {
  sanitizarDimCarreras,
  sanitizarPerfilEdadAnuies,
  sanitizarCostosOcultosCarrera
} from '@/lib/ingestaSanitizers';

describe('ingestaSanitizers', () => {
  it('sanitizarDimCarreras normaliza cve_carrera a 6 dígitos y jamás emite cve_4_digitos', () => {
    const out = sanitizarDimCarreras([
      {
        cve_carrera: '61300',
        cve_4_digitos: '0613',
        nombre_carrera: 'Ciencias Computacionales',
        nombre_ejecutivo: 'Ciencias Computacionales',
        semestres_default: 9,
        capex_mxn: 32000
      },
      { cve_carrera: '000000', nombre_carrera: 'Ignorar' },
      { cve_carrera: '999999', nombre_carrera: 'Ignorar' }
    ]);

    expect(out).toHaveLength(1);
    expect(out[0].cve_carrera).toBe('061300');
    expect('cve_4_digitos' in out[0]).toBe(false);
    expect(Object.keys(out[0])).not.toContain('cve_4_digitos');
    expect(out[0].semestres_default).toBe(9);
    expect(out[0].capex_mxn).toBe(32000);
  });

  it('sanitizarPerfilEdadAnuies valida orden P25 <= P50 <= P75 y rechaza cuartiles invertidos', () => {
    const valido = sanitizarPerfilEdadAnuies([
      {
        cve_carrera: '61300',
        region: 'bajio',
        sexo: 0,
        sueldo_p25_mensual: 14000,
        sueldo_p50_mediana: 19000,
        sueldo_p75_mensual: 26000
      }
    ]);
    expect(valido[0].region).toBe('bajio');
    expect(valido[0].sueldo_p50_mediana).toBe(19000);

    expect(() =>
      sanitizarPerfilEdadAnuies([
        {
          cve_carrera: '61300',
          region: 'nacional',
          sexo: 0,
          sueldo_p25_mensual: 25000,
          sueldo_p50_mediana: 19000,
          sueldo_p75_mensual: 26000
        }
      ])
    ).toThrow(/cuartiles inconsistentes/);
  });

  it('sanitizarCostosOcultosCarrera conserva el enum interno resiliente y normaliza desconocidos', () => {
    const out = sanitizarCostosOcultosCarrera([
      {
        cve_carrera: '91200',
        indice_carga_oculta: 78,
        categoria_carga: 'Alta',
        tipo_exposicion_ia: 'resiliente'
      },
      {
        cve_carrera: '61300',
        indice_carga_oculta: 32,
        categoria_carga: 'Baja',
        tipo_exposicion_ia: 'valor_desconocido'
      }
    ]);

    expect(out[0].cve_carrera).toBe('091200');
    expect(out[0].tipo_exposicion_ia).toBe('resiliente');
    expect(out[1].tipo_exposicion_ia).toBe('aumentacion');
  });
});
