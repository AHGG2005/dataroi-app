import { describe, it, expect } from 'vitest';
import {
  META_PIPELINE_FALLBACK,
  calcularVentanasTemporales,
  construirSatelitesPrepaMap,
  construirBenchmarksPrepaMap
} from '@/lib/dataroiEngine';

describe('calcularVentanasTemporales', () => {
  it('calcula rango completo, años de cierre y ventana de tendencia dinámicamente', () => {
    const v = calcularVentanasTemporales([2021, 2022, 2023, 2024, 2025, 2026], META_PIPELINE_FALLBACK);
    expect(v.anioMin).toBe(2021);
    expect(v.anioMax).toBe(2026);
    expect(v.aniosCierre).toEqual([2025, 2026]);
    expect(v.aniosEmpleo).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(v.aniosBaseTendencia).toEqual([2022, 2023]);
    expect(v.rangoTexto).toBe('2021–2026');
    expect(v.cierreTexto).toBe('2025–2026');
  });

  it('usa los límites de metaPipeline cuando no recibe años en filas', () => {
    const v = calcularVentanasTemporales([], { ...META_PIPELINE_FALLBACK, anio_inicio: 2022, ultimo_anio: 2025 });
    expect(v.anioMin).toBe(2022);
    expect(v.anioMax).toBe(2025);
    expect(v.aniosCierre).toEqual([2024, 2025]);
  });
});

describe('construirSatelitesPrepaMap y construirBenchmarksPrepaMap', () => {
  const satPrepaRows = [
    {
      region: 'nacional',
      sexo: 0,
      n_encuestados_reales: 12000,
      n_efectivo_kish: 5000,
      volumen_muestra_nacional: 1000000,
      pct_contrato: 55,
      pct_aguinaldo: 60,
      pct_afore: 50,
      pct_formalidad_inegi: 42,
      pct_pluriempleo: 8,
      hrs_doble_jornada_hombres: 10,
      hrs_doble_jornada_mujeres: 26,
      brecha_genero_hogar_hrs: 16,
      pct_materno: 25,
      pct_sindicato: 9,
      pct_sgmm: 4,
      pct_micro: 30,
      pct_pyme: 40,
      pct_corp: 20,
      pct_gobierno: 10,
      pct_home_office: 2,
      pct_medio_tiempo: 18,
      pct_desarraigo: 3,
      pct_nepotismo: 45,
      indice_privilegio: 2.1
    }
  ];

  it('acota calidad_oit_pct por formalidad oficial INEGI y promedia horas hogar para sexo=0', () => {
    const mapa = construirSatelitesPrepaMap(satPrepaRows);
    const nac0 = mapa.nacional[0];
    expect(nac0).not.toBeNull();
    // contractual = 55*0.45 + 60*0.30 + 50*0.25 = 55.25 -> 55.3
    expect(nac0?.formalidad_contractual_pct).toBe(55.3);
    expect(nac0?.formalidad_total_pct).toBe(42.0);
    // raw = (50*0.7 + 55*0.3)*(1 - 0.04) = 49.44, pero tope formalidad_total_pct = 42.0
    expect(nac0?.calidad_oit_pct).toBe(42.0);
    expect(nac0?.hrs_hogar_activa).toBe(18.0);
  });

  it('calcula sueldo_prepa, sueldo_prepa_joven y formalidad por región', () => {
    const rows = [
      {
        region: 'nacional',
        sexo: 0,
        anio: 2025,
        sueldo_promedio_mensual: 9800,
        formalidad_pct: 41.5,
        tasa_desempleo_pct: 3.1,
        sueldo_joven_22_29: 8400,
        sueldo_30_mas: 10300
      },
      {
        region: 'nacional',
        sexo: 0,
        anio: 2026,
        sueldo_promedio_mensual: 10200,
        formalidad_pct: 42.5,
        tasa_desempleo_pct: 3.3,
        sueldo_joven_22_29: 8800,
        sueldo_30_mas: 10700
      }
    ];
    const ventanas = calcularVentanasTemporales([2025, 2026], META_PIPELINE_FALLBACK);
    const bench = construirBenchmarksPrepaMap(rows, ventanas, satPrepaRows);
    expect(bench.nacional.sueldo_prepa[0]).toBe(10000);
    expect(bench.nacional.sueldo_prepa_joven[0]).toBe(8600);
    expect(bench.nacional.formalidad_prepa_pct[0]).toBe(42.0);
    expect(bench.nacional.calidad_oit_prepa_pct[0]).toBe(42.0);
    expect(bench.nacional.historico_por_sexo[0][2026]).toBe(10200);
  });
});
