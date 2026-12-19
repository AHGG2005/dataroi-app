import { describe, it, expect } from 'vitest';
import { calcularCostoOcultoROI } from '@/lib/dataroiEngine';
import {
  generarDiagnosticoEjecutivoV2,
  resolverAmbitoTexto,
  BENCHMARK_VACIO_FICHA,
  clasificarRiesgoIA5Niveles,
  describirTipoExposicionIA,
  formatearCategoriaEquipoMasculino,
  obtenerCampoAmplioCMPE
} from '@/lib/carreraDiagnostico';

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
    regionActiva: 'nacional' as const,
    etiquetaGeneroActual: 'Total general',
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

  it('mapea correctamente el ámbito geográfico real en resolverAmbitoTexto()', () => {
    expect(resolverAmbitoTexto('nacional').promedioTexto).toBe('el promedio nacional');
    expect(resolverAmbitoTexto('nacional').badgeBase).toBe('Base · Nacional');
    expect(resolverAmbitoTexto('norte').enLugar).toBe('en el Norte');
    expect(resolverAmbitoTexto('noroeste').enLugar).toBe('en el Noroeste');
    expect(resolverAmbitoTexto('bajio').enLugar).toBe('en el Bajío y Occidente');
    expect(resolverAmbitoTexto('bajio_occidente').enLugar).toBe('en el Bajío y Occidente');
    expect(resolverAmbitoTexto('centro').enLugar).toBe('en el Centro');
    expect(resolverAmbitoTexto('sur').enLugar).toBe('en el Sur-Sureste');
    expect(resolverAmbitoTexto('sur_sureste').enLugar).toBe('en el Sur-Sureste');
  });

  it('limita a máximo 3 pros y 3 contras, elimina jerga y cumple reglas editoriales en todos los ámbitos', () => {
    const escenarios = [
      baseParams,
      { ...baseParams, regionActiva: 'noroeste' as const, riesgoIA: 48, saturacion: 196, nepotismo: 58, pDesarraigo: 12 },
      { ...baseParams, regionActiva: 'bajio_occidente' as const, riesgoIA: 70, saturacion: 285, nepotismo: 77, pDesarraigo: 35.1, estrato: 3.4 },
      { ...baseParams, regionActiva: 'sur_sureste' as const, riesgoIA: 88, saturacion: 400, tasaDesempleo: 6.2, sueldoActivo: 10500, premioVsPrepaPct: 5, tasaInformalidadPct: 48, tasaFormalidadPct: 52, pPluriempleo: 12.5 }
    ];

    for (const esc of escenarios) {
      const res = generarDiagnosticoEjecutivoV2(esc);
      expect(res.topPros.length).toBeLessThanOrEqual(3);
      expect(res.topContras.length).toBeLessThanOrEqual(3);

      const todosArr = [...res.topPros, ...res.topContras, res.notaSinPros, res.notaSinContras];
      const todos = todosArr.join(' ');
      expect(todos).not.toMatch(/\b(IRIAM|CapEx|TIL1)\b/);
      expect(todos).not.toMatch(/Concentración socioeconómica|Apertura socioeconómica/);
      expect(todos).not.toMatch(/[:;—]/);
      expect(todos).not.toMatch(/resilien/i);
      expect(todos).not.toMatch(/%\s+de\s+protecci[oó]n/i);
      expect(todos).not.toMatch(/\b(palancas|contactos)\b/i);
      expect(todos).not.toMatch(/%\s*vs\.\s*media/i);
      expect(todos).not.toMatch(/,\s*[a-záéíóúñ]+(?:ando|iendo)\b/i);
      expect(todos).not.toMatch(/no\s+se\s+trata\s+solo\s+de|no\s+es\s+solo\s+un|más\s+que\s+un/i);

      if (esc.regionActiva === 'nacional') {
        expect(todos).not.toMatch(/regional|de la región/i);
      }
    }
  });

  it('aplica escala única XX/100 y umbrales honestos de Riesgo IA (10, 42, 48, 68, 85)', () => {
    const baseNeutroIA = {
      ...baseParams,
      sueldoActivo: 16500,
      sueldoLicMediaReg: 16500,
      premioVsPrepaPct: 25,
      tasaDesempleo: 3.5,
      desempleoMediaReg: 3.5,
      saturacion: 100,
      tasaFormalidadPct: 73.0,
      tasaInformalidadPct: 27.0,
      tasaEmpleoCalidadPct: 60.0,
      mediaCalidadContexto: 60.0,
      nepotismo: 48.3,
      pSindicato: 15.0,
      pSgmm: 8.0,
      pMicro: 25.0,
      pPyme: 30.0,
      pCorp: 20.0,
      pGob: 25.0,
      pDesarraigo: 2.7,
      pPluriempleo: 5.5,
      pHomeOffice: 2.6,
      nivelCapEx: 2,
      costoCapEx: 50000
    };

    const r10 = generarDiagnosticoEjecutivoV2({ ...baseNeutroIA, riesgoIA: 10 });
    expect(r10.topPros.join(' ')).toContain('10/100');
    expect(r10.topPros.join(' ')).not.toMatch(/%\s+de\s+protecci[oó]n/i);

    const r42 = generarDiagnosticoEjecutivoV2({ ...baseNeutroIA, riesgoIA: 42 });
    expect([...r42.topPros, ...r42.topContras].join(' ')).not.toMatch(/\bIA\b|42\/100/);

    const r48 = generarDiagnosticoEjecutivoV2({ ...baseNeutroIA, riesgoIA: 48 });
    expect(r48.topContras.join(' ')).toContain('exposición elevada a la IA (48/100)');
    expect(r48.topContras.join(' ')).not.toMatch(/Exposición alta|alto riesgo/i);

    const r68 = generarDiagnosticoEjecutivoV2({ ...baseNeutroIA, riesgoIA: 68 });
    expect(r68.topContras.join(' ')).toContain('alto riesgo frente a la IA (68/100)');

    const r85 = generarDiagnosticoEjecutivoV2({ ...baseNeutroIA, riesgoIA: 85 });
    expect(r85.topContras.join(' ')).toContain('riesgo crítico frente a la IA (85/100)');
  });

  it('evita falsos hallazgos en desempleo, redes, sindicato, pyme y gradúa saturación ANUIES y migración', () => {
    const neutro = {
      ...baseParams,
      cve_carrera: '062100',
      sueldoActivo: 20500,
      sueldoPrepaActivo: 10000,
      sueldoLicMediaReg: 16500,
      premioVsPrepaPct: 105,
      tasaDesempleo: 2.7,
      desempleoMediaReg: 3.0,
      saturacion: 105,
      riesgoIA: 42,
      tasaFormalidadPct: 84.0,
      tasaInformalidadPct: 16.0,
      tasaEmpleoCalidadPct: 70.0,
      mediaCalidadContexto: 60.0,
      calidadPrepa: 52.0,
      estrato: 2.35,
      nepotismo: 43.5,
      pSindicato: 4.0,
      pSgmm: 9.0,
      pMicro: 15.0,
      pPyme: 40.0,
      pCorp: 25.0,
      pGob: 20.0,
      pDesarraigo: 3.0,
      pPluriempleo: 4.5,
      pHomeOffice: 3.5,
      nivelCapEx: 2,
      costoCapEx: 55000
    };

    const resNeutro = generarDiagnosticoEjecutivoV2(neutro);
    const todoNeutro = [...resNeutro.topPros, ...resNeutro.topContras].join(' ');
    expect(todoNeutro).not.toMatch(/desempleo/i);
    expect(todoNeutro).not.toMatch(/familiares o conocidos|contactos|palancas/i);
    expect(todoNeutro).not.toMatch(/sindical|gremial/i);
    expect(todoNeutro).not.toMatch(/pyme|pequeñas y medianas/i);
    expect(resNeutro.topContras.length).toBe(0);
    expect(resNeutro.notaSinContras).toContain('promedio nacional');

    const resDesempReal = generarDiagnosticoEjecutivoV2({ ...neutro, tasaDesempleo: 1.8, desempleoMediaReg: 3.0 });
    expect(resDesempReal.topPros.join(' ')).toContain('1.2 puntos debajo del promedio nacional');

    const resSat196 = generarDiagnosticoEjecutivoV2({ ...neutro, saturacion: 196 });
    const resSat280 = generarDiagnosticoEjecutivoV2({ ...neutro, saturacion: 280 });
    const resSat400 = generarDiagnosticoEjecutivoV2({ ...neutro, saturacion: 400 });
    expect(resSat196.topContras[0]).toContain('196%');
    expect(resSat280.topContras[0]).toContain('280%');
    expect(resSat280.topContras[0]).not.toBe(resSat196.topContras[0].replace('196%', '280%'));
    expect(resSat400.topContras[0]).toContain('tope del índice');
    expect(resSat400.topContras[0]).toContain('400%');

    const resNep77 = generarDiagnosticoEjecutivoV2({ ...neutro, nepotismo: 77.0, pDesarraigo: 35.1 });
    const contra77 = resNep77.topContras.join(' ');
    expect(contra77).toContain('77.0% consiguió puesto por familiares o conocidos');
    expect(contra77).toContain('35.1% de quienes ejercen cambió de estado para trabajar');
    expect(contra77).not.toMatch(/Obliga a cambiar/i);
  });

  it('usa precisión consistente de 1 decimal en primas salariales y puntos en brechas porcentuales', () => {
    const res = generarDiagnosticoEjecutivoV2({
      ...baseParams,
      sueldoActivo: 20840,
      sueldoLicMediaReg: 16500,
      premioVsPrepaPct: 23.3,
      tasaDesempleo: 1.5,
      desempleoMediaReg: 3.5,
      tasaFormalidadPct: 86.0,
      tasaInformalidadPct: 14.0,
      tasaEmpleoCalidadPct: 72.0,
      mediaCalidadContexto: 60.0,
      calidadPrepa: 52.0
    });
    const prosTxt = res.topPros.join(' ');
    expect(prosTxt).toContain('26.3% arriba del promedio nacional de licenciaturas');
    expect(prosTxt).toContain('23.3%');
    expect(prosTxt).toMatch(/\d+\.\d+ puntos/);
    expect(prosTxt).not.toMatch(/%\s*vs\.\s*media/i);
  });

  it('clasifica nivelCostoOculto === 1 como bajo gasto y === 3 como inversión alta', () => {
    const neutro = {
      ...baseParams,
      sueldoActivo: 11000,
      premioVsPrepaPct: 10,
      tasaDesempleo: 3.6,
      riesgoIA: 42,
      tasaFormalidadPct: 45,
      tasaInformalidadPct: 55,
      tasaEmpleoCalidadPct: 35,
      nepotismo: 48.0,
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
      tasaEmpleoCalidadPct: 70.0,
      nivelCapEx: 3,
      costoCapEx: 320000
    });
    expect(bajo.topPros.join(' ')).toContain('bajo gasto en equipo');
    expect(alto.topContras.join(' ')).toContain('inversión alta en equipo');
  });

  it('matiza la prima salarial positiva frente a Prepa cuando queda debajo del promedio del ámbito', () => {
    const res = generarDiagnosticoEjecutivoV2({
      ...baseParams,
      regionActiva: 'noroeste',
      sueldoActivo: 13500,
      sueldoPrepaActivo: 10000,
      sueldoLicMediaReg: 19500,
      premioVsPrepaPct: 35,
      tasaDesempleo: 3.5,
      saturacion: 102,
      riesgoIA: 40,
      tasaEmpleoCalidadPct: 60.0,
      nepotismo: 45.0,
      pSindicato: 14.5,
      pSgmm: 7.5,
      pDesarraigo: 2.5,
      pPluriempleo: 5.5,
      pPyme: 35.0,
      pMicro: 15.0,
      nivelCapEx: 1,
      costoCapEx: 15000
    });
    expect(res.topPros.join(' ')).toContain('debajo del promedio de licenciaturas en el Noroeste');
    expect(res.topContras.join(' ')).toContain('debajo del promedio de licenciaturas en el Noroeste');
  });
});

describe('utilidades Fase A1 (Riesgo IA 5 niveles, Equipo y Campo CMPE)', () => {
  it('clasifica correctamente las 5 categorías reales de Riesgo IA con colores distintos', () => {
    const bajo = clasificarRiesgoIA5Niveles(12, 'Bajo Riesgo');
    const mod = clasificarRiesgoIA5Niveles(34, 'Riesgo Moderado');
    const elev = clasificarRiesgoIA5Niveles(48, 'Riesgo Elevado');
    const alto = clasificarRiesgoIA5Niveles(72, 'Alto Riesgo');
    const crit = clasificarRiesgoIA5Niveles(85, 'Riesgo Crítico');

    expect([bajo.corto, mod.corto, elev.corto, alto.corto, crit.corto]).toEqual([
      'Bajo',
      'Moderado',
      'Elevado',
      'Alto',
      'Crítico'
    ]);
    expect(new Set([bajo.colorHex, mod.colorHex, elev.colorHex, alto.colorHex, crit.colorHex]).size).toBe(5);
  });

  it('traduce tipo_exposicion_ia sin usar Resiliencia/Resiliente y concuerda Equipo en masculino', () => {
    const res = describirTipoExposicionIA('resiliente');
    const aum = describirTipoExposicionIA('aumentacion');
    const aut = describirTipoExposicionIA('automatizacion');
    const todoCopy = `${res.etiqueta} ${res.detalle} ${aum.etiqueta} ${aum.detalle} ${aut.etiqueta} ${aut.detalle}`;
    expect(todoCopy).not.toMatch(/resilien/i);

    expect(formatearCategoriaEquipoMasculino('Media')).toBe('Medio');
    expect(formatearCategoriaEquipoMasculino('Muy Baja')).toBe('Muy bajo');
    expect(formatearCategoriaEquipoMasculino('Baja-Moderada')).toBe('Bajo-moderado');
    expect(formatearCategoriaEquipoMasculino('Alta')).toBe('Alto');
    expect(formatearCategoriaEquipoMasculino('Crítica')).toBe('Crítico');
    expect(obtenerCampoAmplioCMPE('062100')).toBe('Tecnologías de la información y la comunicación');
    expect(obtenerCampoAmplioCMPE('033100')).toBe('Ciencias sociales y derecho');
  });
});
