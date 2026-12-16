import { describe, it, expect } from 'vitest';
import { calcularCostoOcultoROI } from '@/lib/dataroiEngine';
import { generarDiagnosticoEjecutivoV2, BENCHMARK_VACIO_FICHA } from '@/lib/carreraDiagnostico';

describe('calcularCostoOcultoROI', () => {
  it('calcula promedio estándar, modo supervivencia y ahorro porcentual', () => {
    const est = calcularCostoOcultoROI(
      {
        total_estandar_min_mxn: 200000,
        total_estandar_max_mxn: 400000,
        total_supervivencia_min_mxn: 150000,
        total_supervivencia_max_mxn: 250000
      },
      'estandar'
    );
    const sup = calcularCostoOcultoROI(
      {
        total_estandar_min_mxn: 200000,
        total_estandar_max_mxn: 400000,
        total_supervivencia_min_mxn: 150000,
        total_supervivencia_max_mxn: 250000
      },
      'supervivencia'
    );

    expect(est.esParaguas).toBe(false);
    expect(est.montoActivo).toBe(300000);
    expect(sup.montoActivo).toBe(200000);
    expect(sup.ahorroPct).toBe(33);
  });

  it('aplica candado de carrera paraguas (estMax > estMin * 3.5) sin ocultar el rango real completo', () => {
    const res = calcularCostoOcultoROI(
      {
        total_estandar_min_mxn: 40000,
        total_estandar_max_mxn: 500000,
        total_supervivencia_min_mxn: 25000,
        total_supervivencia_max_mxn: 300000
      },
      'estandar'
    );

    expect(res.esParaguas).toBe(true);
    expect(res.montoActivo).toBe(70000); // (40000 + 100000) / 2
    expect(res.rangoMin).toBe(40000);
    expect(res.rangoMax).toBe(500000);
  });
});

describe('generarDiagnosticoEjecutivoV2', () => {
  const baseParams = {
    cve_carrera: '093100',
    sueldoActivo: 19500,
    sueldoPrepaActivo: 10000,
    sueldoLicMediaReg: 16500,
    premioVsPrepaPct: 95,
    tasaDesempleo: 3.1,
    desempleoMediaReg: 3.5,
    saturacion: 105,
    riesgoIA: 22,
    tasaFormalidadPct: 68.5,
    tasaFormalidadContractualPct: 48.0,
    tasaInformalidadPct: 31.5,
    tasaEmpleoCalidadPct: 49.0,
    mediaCalidadContexto: 60.0,
    calidadPrepa: 52.0,
    estrato: 2.45,
    nepotismo: 36.0,
    pSindicato: 12.0,
    pSgmm: 6.0,
    pMicro: 62.0,
    pPyme: 18.0,
    pCorp: 8.0,
    pGob: 12.0,
    pDesarraigo: 2.0,
    pPluriempleo: 5.0,
    pHomeOffice: 1.5,
    nivelCapEx: 3,
    costoCapEx: 320000,
    benchContextual: BENCHMARK_VACIO_FICHA
  };

  it('limita a máximo 3 pros y 3 contras, aplica banda neutral en estrato y evita jerga prohibida', () => {
    const res = generarDiagnosticoEjecutivoV2(baseParams);
    expect(res.topPros.length).toBeLessThanOrEqual(3);
    expect(res.topContras.length).toBeLessThanOrEqual(3);

    const todos = [...res.topPros, ...res.topContras].join(' ');
    expect(todos).not.toMatch(/\b(IRIAM|CapEx|TIL1)\b/);
    expect(todos).not.toMatch(/Concentración socioeconómica|Apertura socioeconómica/);
  });

  it('clasifica nivelCostoOculto === 1 como bajo costo y === 3 como inversión alta', () => {
    const neutro = {
      ...baseParams,
      sueldoActivo: 11000,
      premioVsPrepaPct: 10,
      tasaDesempleo: 3.6,
      riesgoIA: 41,
      tasaFormalidadPct: 45,
      tasaInformalidadPct: 55,
      tasaEmpleoCalidadPct: 35,
      nepotismo: 39.0,
      pSindicato: 14.9,
      pSgmm: 7.9,
      pDesarraigo: 3.0,
      pPluriempleo: 6.0,
      pPyme: 35.0,
      pMicro: 20.0
    };
    const bajo = generarDiagnosticoEjecutivoV2({ ...neutro, nivelCapEx: 1, costoCapEx: 18000 });
    const alto = generarDiagnosticoEjecutivoV2({
      ...baseParams,
      tasaFormalidadPct: 85.0,
      tasaInformalidadPct: 15.0,
      pDesarraigo: 2.7,
      pPluriempleo: 5.5,
      tasaEmpleoCalidadPct: 62.0,
      nivelCapEx: 3,
      costoCapEx: 320000
    });
    expect(bajo.topPros.join(' ')).toContain('Bajo gasto inicial en equipo');
    expect(alto.topContras.join(' ')).toContain('Exige gasto alto en equipo');
  });

  it('matiza la prima salarial positiva frente a Prepa cuando queda debajo de la media universitaria', () => {
    const res = generarDiagnosticoEjecutivoV2({
      ...baseParams,
      sueldoActivo: 13500,
      sueldoPrepaActivo: 10000,
      sueldoLicMediaReg: 19500,
      premioVsPrepaPct: 35,
      tasaDesempleo: 3.5,
      saturacion: 102,
      riesgoIA: 40,
      tasaEmpleoCalidadPct: 60.0,
      nepotismo: 37.5,
      pSindicato: 14.5,
      pSgmm: 7.5,
      pDesarraigo: 2.5,
      pPluriempleo: 5.5,
      pPyme: 35.0,
      pMicro: 15.0,
      nivelCapEx: 1,
      costoCapEx: 15000
    });
    expect(res.topPros.join(' ')).toContain('debajo del promedio universitario');
    expect(res.topContras.join(' ')).toContain('debajo del promedio de licenciaturas');
  });
});
