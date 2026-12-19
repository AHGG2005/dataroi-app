import {
  REGIONES_META,
  ANIO_ESTUDIO_COSTOS,
  type CodigoGenero,
  type RegionClave,
  type DimCarreraRow,
  type MetaPipelineInfo,
  type VentanasTemporales,
  type SateliteCulturaRow,
  type CostoOcultoCarreraRow,
  numSeguro
} from '@/lib/dataroiEngine';
import type {
  BenchmarkSateliteItem,
  RangosDinamicosSatelites,
  LugaresRankingCarreraCell
} from '@/lib/dataroiServerData';
import {
  descargarLibroExcelXLSX,
  descargarCSVEstilizado,
  type EstiloCeldaExcel,
  type ValorCeldaExcel
} from '@/lib/excelReportGenerator';
import { descargarReporteCarreraPDF, type ReporteCarreraPDFPayload } from '@/lib/pdfReportGenerator';
import type { ResumenMercadoRegion } from '@/components/GraficaPredictiva';
import {
  formatoMoneda,
  formatoMonedaCorta,
  formatearAniosROI,
  type ContextoFichaCarrera,
  type NivelTrabajoEstudio
} from '@/lib/carreraDiagnostico';

export interface ParamsExportacionFicha {
  ctx: ContextoFichaCarrera;
  cve_carrera: string;
  carreraInfo: DimCarreraRow;
  metaPipeline: MetaPipelineInfo;
  ventanas: VentanasTemporales;
  regionActiva: RegionClave;
  codigoSexo: CodigoGenero;
  modoGenero: string;
  costoOculto: CostoOcultoCarreraRow | null;
  sateliteActual: SateliteCulturaRow | null;
  benchContextual: BenchmarkSateliteItem;
  rangosDinamicosSatelites: RangosDinamicosSatelites;
  lugaresRankingPorRegSexo: Record<string, LugaresRankingCarreraCell>;
  semestresDefaultCarrera: number;
  semestresROI: number;
  nivelTrabajoEstudio: NivelTrabajoEstudio;
  tasaDescuentoRealPct: number;
  statsMercado: ResumenMercadoRegion | null;
  corteSlug: string;
}

export function construirHojasFichaCarrera(params: ParamsExportacionFicha) {
  const {
    ctx, cve_carrera, carreraInfo, metaPipeline, ventanas, regionActiva,
    codigoSexo, costoOculto, sateliteActual, benchContextual, lugaresRankingPorRegSexo,
    semestresDefaultCarrera, nivelTrabajoEstudio, tasaDescuentoRealPct, statsMercado
  } = params;

  const lugaresActivos = lugaresRankingPorRegSexo[`${regionActiva}_${codigoSexo}`];

  const filasHoja1: ValorCeldaExcel[][] = [
    [{ v: 'Licenciatura', s: 'bold' }, { v: `${ctx.nombreEjecutivoCarrera} (CVE: ${cve_carrera})`, s: 'section' }, carreraInfo.nombre_carrera],
    ['Corte oficial activo', { v: metaPipeline.etiqueta_corte, s: 'bold' }, `Serie histórica ENOE ${ventanas.rangoTexto} (${metaPipeline.etiqueta_pesos_base})`],
    [
      { v: 'Calificación integral DataROI (0–100)', s: 'bold' },
      { v: `${ctx.scoreEnteroActual} / 100 pts (Grado ${ctx.semaforoScoreActual.grado} · ${ctx.semaforoScoreActual.etiqueta})`, s: ctx.semaforoScoreActual.grado === 'A' ? 'winner' : ctx.semaforoScoreActual.grado === 'C' ? 'warning' : 'gold' },
      `Ponderación de 6 pilares: Retorno ${ctx.evalScoreActual.pilares.retornoSalarial}, Empleo ${ctx.evalScoreActual.pilares.empleabilidad}, Empleo estable ${ctx.evalScoreActual.pilares.calidadOIT}, Mérito ${ctx.evalScoreActual.pilares.meritocracia}, Protección IA ${ctx.evalScoreActual.pilares.blindajeFuturo}, Estabilidad ${ctx.evalScoreActual.pilares.estabilidadVida}`
    ],
    ['Macrorregión y sexo', { v: `${REGIONES_META[regionActiva].nombre} (${ctx.etiquetaGeneroActual})`, s: 'bold' }, REGIONES_META[regionActiva].estados],
    ['Muestra ENOE INEGI', { v: `${ctx.nEncuestadosActivos.toLocaleString('es-MX')} profesionistas encuestados`, s: 'bold' }, `En el mercado laboral: ${ctx.peaTotal.toLocaleString('es-MX')} profesionistas (${ctx.ocupadosCount.toLocaleString('es-MX')} ocupados)`],
    [`Salario mensual promedio (${metaPipeline.etiqueta_pesos_base})`, { v: `${formatoMoneda(ctx.sueldoParaRadar)} MXN / mes`, s: 'winner' }, `Media dinámica de todas las licenciaturas en esta región: ${formatoMoneda(ctx.mediaMercadoActiva.sueldoLicMedio)} / mes`],
    ...(ctx.sueldoP50Carrera != null && ctx.sueldoP50Carrera > 0 ? [[
      'Mediana Salarial (P50) y Rango Medio (P25–P75)',
      { v: `Mediana ${formatoMoneda(ctx.sueldoP50Carrera)} MXN / mes`, s: 'bold' as EstiloCeldaExcel },
      ctx.sueldoP25Carrera != null && ctx.sueldoP75Carrera != null
        ? `La mitad central de egresados gana entre ${formatoMoneda(ctx.sueldoP25Carrera)} (P25) y ${formatoMoneda(ctx.sueldoP75Carrera)} (P75) mensuales`
        : 'Sueldo justo a la mitad de la distribución ENOE para esta celda'
    ] as ValorCeldaExcel[]] : []),
    ['Salario solo preparatoria regional', { v: `${formatoMoneda(ctx.sueldoPrepaParaROI)} MXN / mes`, s: 'bold' }, 'Costo de oportunidad mensual de un egresado de bachillerato en la misma región y género'],
    ['Prima Salarial Universitaria vs. Prepa', { v: `${ctx.premioVsPrepaActivo >= 0 ? `+${ctx.premioVsPrepaActivo}%` : `${ctx.premioVsPrepaActivo}%`} sobre bachillerato`, s: ctx.premioVsPrepaActivo >= 25 ? 'winner' : 'bold' }, `Bono salarial anual extra por tener título: ${formatoMoneda(ctx.bonoAnualROI)} MXN / año`],
    ...(ctx.calidadEstablePrepa !== null ? [[
      'Salto en Calidad Laboral vs. Solo Preparatoria',
      {
        v: `Empleo Estable: ${ctx.calidadEstablePrepa}% Prepa -> ${ctx.tasaEmpleoCalidadPct}% Carrera (${ctx.diffCalidadVsPrepa !== null && ctx.diffCalidadVsPrepa >= 0 ? `+${ctx.diffCalidadVsPrepa}` : ctx.diffCalidadVsPrepa} pts)`,
        s: (ctx.diffCalidadVsPrepa !== null && ctx.diffCalidadVsPrepa >= 0 ? 'winner' : 'warning') as EstiloCeldaExcel
      },
      {
        v: `Formalidad: ${ctx.formalidadPrepaExacta}% Prepa -> ${ctx.tasaFormalidadPct}% Carrera (INEGI)${ctx.desempleoPrepa !== null ? ` · Desempleo: ${ctx.desempleoPrepa}% Prepa -> ${ctx.desempleoSeguro.toFixed(1)}% Carrera` : ''}`,
        s: undefined
      }
    ] as ValorCeldaExcel[]] : []),
    [`Tendencia Salarial Real (${ventanas.rangoTexto})`, { v: statsMercado?.tendenciaEtiqueta || 'Estable', s: 'bold' }, 'Evaluada sobre la trayectoria real deflactada con el INPC'],
    ...(!costoOculto ? [['Equipo y Materiales Estimados', { v: `${formatoMoneda(ctx.capex.costoEquipo)} MXN (${ctx.capex.etiquetaLarga})`, s: 'bold' as EstiloCeldaExcel }, ctx.capex.detalle] as ValorCeldaExcel[]] : []),
    ...(ctx.canastasCarrera !== null ? [[
      'Poder Adquisitivo en Canastas Básicas (INEGI)',
      { v: `${ctx.canastasCarrera} Canastas Básicas Urbanas (vs. ${ctx.canastasPrepa ?? 'N/D'} con Solo Prepa)`, s: 'winner' as EstiloCeldaExcel },
      `Canasta Urbana Completa vigente (${metaPipeline.etiqueta_canasta || metaPipeline.etiqueta_corte}): ${formatoMoneda(ctx.canastaCompletaUrbana || 0)} MXN/mes`
    ] as ValorCeldaExcel[]] : []),
    ...(ctx.sueldoJovenCarrera !== null ? [[
      'Curva Salarial por Edad (22–29 → 30–40 → 41+)',
      { v: `Joven 22–29: ${formatoMoneda(ctx.sueldoJovenCarrera)} → Consol. 30–40: ${ctx.sueldoConsolidado30_40 ? formatoMoneda(ctx.sueldoConsolidado30_40) : 'N/D'} → Senior 41+: ${ctx.sueldoSenior41Mas ? formatoMoneda(ctx.sueldoSenior41Mas) : 'N/D'}`, s: 'bold' as EstiloCeldaExcel },
      `Ref. Solo Prepa 22–29: ${formatoMoneda(ctx.sueldoPrepaJoven)} · Factor joven aplicado años 1–5 en VPN/TIR`
    ] as ValorCeldaExcel[]] : []),
    ...(ctx.embudoAnuiesRegion.tasaAdmision !== null || ctx.embudoAnuiesRegion.tasaTitulacion !== null ? [[
      'Embudo Universitario ANUIES (Región Activa)',
      { v: `Admisión: ${ctx.embudoAnuiesRegion.tasaAdmision != null ? `${ctx.embudoAnuiesRegion.tasaAdmision}%` : 'Sin registro'} · Titulación: ${ctx.embudoAnuiesRegion.tasaTitulacion != null ? `${ctx.embudoAnuiesRegion.tasaTitulacion}%` : 'Sin registro'}`, s: 'bold' as EstiloCeldaExcel },
      `Oferta Pública: ${ctx.embudoAnuiesRegion.pctMatriculaPublica != null ? `${ctx.embudoAnuiesRegion.pctMatriculaPublica}%` : 'Sin registro'} (Anuario Estadístico ANUIES)`
    ] as ValorCeldaExcel[]] : []),
    ...(costoOculto && ctx.costoOcultoCalc ? [[
      `Gastos reales durante la carrera en México (${ANIO_ESTUDIO_COSTOS})`,
      { v: `Índice ${costoOculto.indice_carga_oculta}/100 (${costoOculto.categoria_carga}) · Estándar: ${formatoMoneda(ctx.costoOcultoCalc.estMin)}–${formatoMoneda(ctx.costoOcultoCalc.estMax)}`, s: (costoOculto.indice_carga_oculta >= 70 ? 'warning' : 'bold') as EstiloCeldaExcel },
      `Modo Supervivencia: ${formatoMoneda(ctx.costoOcultoCalc.supMin)}–${formatoMoneda(ctx.costoOcultoCalc.supMax)} (-${ctx.costoOcultoCalc.ahorroPct}%)`
    ] as ValorCeldaExcel[]] : []),
    ...(costoOculto ? [[
      'Riesgo frente a IA en México',
      { v: `${ctx.riesgoIA}/100 (${costoOculto.categoria_riesgo_ia})`, s: (ctx.riesgoIA <= 40 ? 'winner' : 'warning') as EstiloCeldaExcel },
      costoOculto.justificacion_ia_mx
    ] as ValorCeldaExcel[]] : []),
    [
      'Escenario ROI 1: Universidad Pública Estándar',
      {
        v: `${formatearAniosROI(ctx.aniosArqPublica, {
          corto: true,
          puedeRecuperarDespues30: ctx.escenarioArqPublica.recuperacionBolsilloDetalle.superaHorizonte
        })} (Inversión: ${formatoMoneda(ctx.invArqPublica)} · VPN 30a: ${formatoMoneda(ctx.escenarioArqPublica.vpn30Anios)})`,
        s: ctx.escenarioArqPublica.vpn30Anios >= 0 ? 'winner' : 'warning'
      },
      `Supuesto: ${semestresDefaultCarrera} semestres · Cuota pública ${formatoMoneda(ctx.costosRoi.publica.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(ctx.costosRoi.publica.titulacion)} + Gasto Operativo ${formatoMoneda(ctx.costoOperativoROI)}`
    ],
    [
      'Escenario ROI 2: Universidad Privada Media',
      {
        v: `${formatearAniosROI(ctx.aniosArqPrivMedia, {
          corto: true,
          puedeRecuperarDespues30: ctx.escenarioArqPrivMedia.recuperacionBolsilloDetalle.superaHorizonte
        })} (Inversión: ${formatoMoneda(ctx.invArqPrivMedia)} · VPN 30a: ${formatoMoneda(ctx.escenarioArqPrivMedia.vpn30Anios)})`,
        s: ctx.escenarioArqPrivMedia.vpn30Anios >= 0 ? 'bold' : 'warning'
      },
      `Supuesto: ${semestresDefaultCarrera} semestres · Colegiatura ${formatoMoneda(ctx.costosRoi.privada_media.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(ctx.costosRoi.privada_media.titulacion)} + Gasto Operativo ${formatoMoneda(ctx.costoOperativoROI)}`
    ],
    [
      'Escenario ROI 3: Universidad Privada Élite',
      {
        v: `${formatearAniosROI(ctx.aniosArqPrivElite, {
          corto: true,
          puedeRecuperarDespues30: ctx.escenarioArqPrivElite.recuperacionBolsilloDetalle.superaHorizonte
        })} (Inversión: ${formatoMoneda(ctx.invArqPrivElite)} · VPN 30a: ${formatoMoneda(ctx.escenarioArqPrivElite.vpn30Anios)})`,
        s: ctx.escenarioArqPrivElite.vpn30Anios >= 0 ? 'bold' : 'warning'
      },
      `Supuesto: ${semestresDefaultCarrera} semestres · Colegiatura ${formatoMoneda(ctx.costosRoi.privada_elite.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(ctx.costosRoi.privada_elite.titulacion)} + Gasto Operativo ${formatoMoneda(ctx.costoOperativoROI)}`
    ],
    [
      'Simulación Personalizada Activa (Bolsillo)',
      {
        v: `${formatearAniosROI(ctx.aniosRetornoBolsillo, {
          corto: true,
          puedeRecuperarDespues30: ctx.analisisFinanciero30A.recuperacionBolsilloDetalle.superaHorizonte
        })} (${ctx.semaforoROI.etiqueta})`,
        s: 'section'
      },
      `${ctx.supuestoROICortoTexto} · Balance de bolsillo a 10 años: ${formatoMoneda(ctx.gananciaNeta10Anios)}`
    ],
    [
      'Simulación Económica Total (Con Costo de Oportunidad)',
      {
        v: `${formatearAniosROI(ctx.aniosRetornoEconomicoMincer, {
          corto: true,
          puedeRecuperarDespues30: ctx.analisisFinanciero30A.recuperacionEconomicaDetalle.superaHorizonte
        })} (Inversión económica total: ${formatoMoneda(ctx.inversionEconomicaTotalMincer)})`,
        s: 'bold'
      },
      `Incluye ${formatoMoneda(ctx.costoOportunidadNeto)} MXN de sueldos de preparatoria joven (${formatoMoneda(ctx.analisisFinanciero30A.sueldoPrepaCostoOportunidad)}/mes) no percibidos durante ${ctx.mesesEstudioTotales} meses de estudio (${
        nivelTrabajoEstudio === 0 ? 'Sin trabajar al estudiar' : nivelTrabajoEstudio === 0.5 ? 'Trabajando medio tiempo 50%' : 'Trabajando tiempo completo 100%'
      }) · Balance económico neto a 10 años: ${formatoMoneda(ctx.gananciaNeta10AniosMincer)}`
    ],
    [
      `Análisis Financiero Avanzado (VPN y TIR a 30 años, tasa real ${tasaDescuentoRealPct.toFixed(1)}%)`,
      {
        v: `VPN: ${formatoMoneda(ctx.analisisFinanciero30A.vpn30Anios)} · TIR: ${ctx.analisisFinanciero30A.tirAnualPct !== null ? `${ctx.analisisFinanciero30A.tirAnualPct}%` : 'N/A'}`,
        s: ctx.analisisFinanciero30A.vpn30Anios >= 0 ? 'winner' : 'warning'
      },
      `Ajustado por ocupación ${(100 - ctx.desempleoSeguro).toFixed(1)}%. Recuperación ajustada al tiempo: ${ctx.analisisFinanciero30A.paybackDescontado !== null ? formatearAniosROI(ctx.analisisFinanciero30A.paybackDescontado) : 'No recupera en 30 años'}`
    ]
  ];

  const filaBench = (
    cat: string,
    ind: string,
    valCar: number,
    valMed: number,
    valPrepa: number | string,
    unidad: string,
    mejorAlto: boolean,
    umbralSignificativo: number,
    lugarReg: string
  ): ValorCeldaExcel[] => {
    const diff = Number((valCar - valMed).toFixed(2));
    const diffFavorable = mejorAlto ? diff : -diff;

    let estiloValor: EstiloCeldaExcel = 'bold';
    let veredictoTxt = 'En rango promedio regional';

    if (diffFavorable >= umbralSignificativo) {
      estiloValor = 'winner';
      veredictoTxt = 'Ventaja Sólida vs. Media';
    } else if (diffFavorable <= -umbralSignificativo) {
      estiloValor = 'warning';
      veredictoTxt = 'Por debajo del promedio';
    }

    return [cat, ind, { v: valCar, s: estiloValor }, valMed, valPrepa, diff, lugarReg, { v: veredictoTxt, s: estiloValor === 'bold' ? 'default' : estiloValor }, unidad];
  };

  const filasHoja2: ValorCeldaExcel[][] = [
    filaBench('1. Remuneración', 'Salario Mensual Consolidado vs. Media Lic.', ctx.sueldoParaRadar, ctx.mediaMercadoActiva.sueldoLicMedio, ctx.sueldoPrepaParaROI, 'MXN / mes', true, 800, 'Dinámico ENOE'),
    filaBench(
      '2. Calidad y Mercado',
      'Empleo Estable con Prestaciones',
      ctx.tasaEmpleoCalidadPct,
      ctx.mediaCalidadContexto,
      ctx.calidadEstablePrepa ?? 'N/D',
      '% entre asalariados',
      true,
      3.0,
      lugaresActivos?.calidadOIT ?? '#1'
    ),
    filaBench(
      '2. Calidad y Mercado',
      'Formalidad Oficial INEGI',
      ctx.tasaFormalidadPct,
      ctx.mediaFormalidadCtx,
      ctx.formalidadPrepaExacta,
      '% de ocupados formales',
      true,
      3.0,
      lugaresActivos?.formalidad ?? '#1'
    ),
    filaBench(
      '2. Calidad y Mercado',
      'Cobertura Contractual Subordinada (45/30/25)',
      ctx.tasaFormalidadContractualPct,
      Number((benchContextual.pct_contrato * 0.45 + benchContextual.pct_aguinaldo * 0.30 + benchContextual.pct_afore * 0.25).toFixed(1)),
      ctx.formalidadContractualPrepa ?? 'N/D',
      '% prestaciones subordinadas',
      true,
      3.0,
      'Desglose subordinado'
    ),
    filaBench('2. Calidad y Mercado', 'Tasa de Desempleo Abierto', Number(ctx.desempleoSeguro.toFixed(1)), ctx.mediaMercadoActiva.desempleoMedio, ctx.desempleoPrepa ?? 'N/D', '% de la PEA', false, 1.2, 'Media ventana ENOE'),
    filaBench('2. Calidad y Mercado', 'Índice de Saturación ANUIES', Number(ctx.saturacionSegura.toFixed(0)), ctx.mediaMercadoActiva.saturacionMedia, 'N/A', `% (${ctx.diagSat.texto})`, false, 12, 'Balance Egresados/Plazas'),
    filaBench('3. Sectores donde trabajan', 'PYME (Empresas 6–100 empleados)', ctx.pPyme, benchContextual.pct_pyme, ctx.satPrepaActivo?.pct_pyme ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_pyme ?? '#1'),
    filaBench('3. Sectores donde trabajan', 'Microempresa y Práctica Independiente', ctx.pMicro, benchContextual.pct_micro, ctx.satPrepaActivo?.pct_micro ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_micro ?? '#1'),
    filaBench('3. Sectores donde trabajan', 'Gran Corporativo y Transnacional', ctx.pCorp, benchContextual.pct_corp, ctx.satPrepaActivo?.pct_corp ?? 'N/D', '% de ocupados', true, 3.0, lugaresActivos?.pct_corp ?? '#1'),
    filaBench('3. Sectores donde trabajan', 'Administración Pública y Gobierno', ctx.pGob, benchContextual.pct_gobierno, ctx.satPrepaActivo?.pct_gobierno ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_gobierno ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Contrato Escrito Estable', ctx.pContrato, benchContextual.pct_contrato, ctx.satPrepaActivo?.pct_contrato ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_contrato ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Aguinaldo de Ley', ctx.pAguinaldo, benchContextual.pct_aguinaldo, ctx.satPrepaActivo?.pct_aguinaldo ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_aguinaldo ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Fondo de Retiro (AFORE)', ctx.pAfore, benchContextual.pct_afore, ctx.satPrepaActivo?.pct_afore ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_afore ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Protección Materna / Paterna', numSeguro(sateliteActual?.pct_materno, 0), benchContextual.pct_materno, ctx.satPrepaActivo?.pct_materno ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_materno ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Afiliación Sindical / Gremial', ctx.pSindicato, benchContextual.pct_sindicato, ctx.satPrepaActivo?.pct_sindicato ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_sindicato ?? '#1'),
    filaBench('4. Escalera de Prestaciones', 'Seguro Médico Privado (SGMM)', ctx.pSgmm, benchContextual.pct_sgmm, ctx.satPrepaActivo?.pct_sgmm ?? 'N/D', '% de cobertura', true, 2.0, lugaresActivos?.pct_sgmm ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Índice de Privilegio (Estrato Origen 1–4)', ctx.social.estrato, benchContextual.indice_privilegio, ctx.satPrepaActivo?.indice_privilegio ?? 'N/D', 'Escala INEGI 1 a 4', false, 0.12, lugaresActivos?.indice_privilegio ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Ingreso por Redes Familiares (Nepotismo)', ctx.social.nepotismo, benchContextual.pct_nepotismo, ctx.satPrepaActivo?.pct_nepotismo ?? 'N/D', '% por contactos', false, 3.0, lugaresActivos?.pct_nepotismo ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Índice de mérito y movilidad', ctx.social.scoreMovilidad, ctx.mediaMercadoActiva.meritocraciaMedia, 'N/A', `% (${ctx.social.cuadrante.nombre})`, true, 2.5, 'Modelo Chetty/CEEY'),
    filaBench('5. Barreras y Modalidad', 'Pluriempleo (Segundo Trabajo)', ctx.pPluriempleo, benchContextual.pct_pluriempleo, ctx.satPrepaActivo?.pct_pluriempleo ?? 'N/D', '% con 2+ empleos', false, 2.0, lugaresActivos?.pct_pluriempleo ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Migración Forzada (Desarraigo)', ctx.pDesarraigo, benchContextual.pct_desarraigo, ctx.satPrepaActivo?.pct_desarraigo ?? 'N/D', '% que emigró de estado', false, 1.5, lugaresActivos?.pct_desarraigo ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Trabajo Doméstico No Remunerado', ctx.hrsHogarActiva, benchContextual.hrs_hogar, ctx.satPrepaActivo?.hrs_hogar_activa ?? 'N/D', 'Horas / semana', false, 1.8, lugaresActivos?.hrs_hogar ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Trabajo desde casa (ENOE)', ctx.pHomeOffice, benchContextual.pct_home_office, ctx.satPrepaActivo?.pct_home_office ?? 'N/D', '% en domicilio', true, 2.0, lugaresActivos?.pct_home_office ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Jornada de Medio Tiempo (<30h)', ctx.pMedioTiempo, benchContextual.pct_medio_tiempo, ctx.satPrepaActivo?.pct_medio_tiempo ?? 'N/D', '% medio tiempo', false, 3.5, lugaresActivos?.pct_medio_tiempo ?? '#1'),
    filaBench('5. Barreras y Modalidad', 'Riesgo de Automatización IA', ctx.riesgoIA, benchContextual.riesgo_ia_score, 'N/A', '% de exposición', false, 8.0, lugaresActivos?.riesgo_ia_score ?? '#1')
  ];

  const dispRegs = ctx.filasComparativaRegional.filter(r => r.celdaDisponible);
  const maxScoreReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.scoreDataROIRegional)) : -1;
  const maxSalReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.sueldoCarrera)) : -1;
  const maxPrimaReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.premioPct)) : -999;
  const minRoiPubReg = dispRegs.length > 0 ? Math.min(...dispRegs.map(r => r.roiPublicaReg ?? 999)) : 999;
  const maxCalEstReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.calidadOitReg)) : -1;
  const maxFormReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.formalidadPct)) : -1;
  const maxDifFormReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.diffFormalidadPts)) : -999;
  const minNepReg = dispRegs.length > 0 ? Math.min(...dispRegs.map(r => r.nepotismoReg)) : 999;

  const filasHoja3: ValorCeldaExcel[][] = ctx.filasComparativaRegional.map(r => {
    const esAct = r.region === regionActiva;
    return [
      { v: esAct ? `${r.nombreCorto} (Activa)` : r.nombreCorto, s: esAct ? 'section' : 'bold' },
      r.estados,
      r.celdaDisponible ? 'Muestra Certificada' : 'Muestra Insuficiente',
      r.celdaDisponible ? { v: r.scoreDataROIRegional, s: r.scoreDataROIRegional === maxScoreReg ? 'winner' : 'bold' } : 'Sin muestra',
      r.celdaDisponible ? { v: r.sueldoCarrera, s: r.sueldoCarrera === maxSalReg ? 'winner' : 'bold' } : 'Sin muestra',
      r.sueldoPrepa,
      r.celdaDisponible ? { v: r.premioPct, s: r.premioPct === maxPrimaReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible && r.roiPublicaReg != null ? { v: formatearAniosROI(r.roiPublicaReg), s: r.roiPublicaReg === minRoiPubReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible && r.roiPrivadaReg != null ? formatearAniosROI(r.roiPrivadaReg) : 'Sin muestra',
      r.celdaDisponible ? { v: r.calidadOitReg, s: r.calidadOitReg === maxCalEstReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible ? { v: r.formalidadPct, s: r.formalidadPct === maxFormReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible ? { v: r.diffFormalidadPts, s: r.diffFormalidadPts === maxDifFormReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible ? r.sectorDominanteReg : 'Sin muestra',
      r.celdaDisponible ? { v: r.nepotismoReg, s: r.nepotismoReg === minNepReg ? 'winner' : 'default' } : 'Sin muestra',
      r.celdaDisponible ? r.estratoReg : 'Sin muestra'
    ];
  });

  const filasHoja4: ValorCeldaExcel[][] = [
    ...ctx.serieReal.map(pt => {
      const sLic = pt.sueldoLic ?? 0;
      const sPre = pt.sueldoPrepa ?? 0;
      const prima = sPre > 0 && sLic > 0 ? Number((((sLic - sPre) / sPre) * 100).toFixed(1)) : 0;
      return [
        `Corte Anual ENOE ${pt.anio}`,
        sLic > 0 ? { v: `${formatoMoneda(sLic)} / mes`, s: 'bold' as const } : 'Sin dato',
        sPre > 0 ? `${formatoMoneda(sPre)} / mes` : 'Sin dato',
        `+${formatoMoneda(sLic - sPre)}/mes (${prima >= 0 ? `+${prima}%` : `${prima}%`} vs. Prepa) · En mercado: ${(pt.pea || ctx.peaTotal).toLocaleString('es-MX')}`
      ];
    }),
    ...(ctx.diagnosticoEjecutivo.topPros.length > 0
      ? ctx.diagnosticoEjecutivo.topPros
      : [ctx.diagnosticoEjecutivo.notaSinPros]
    ).map((pro, idx) => [
      { v: ctx.diagnosticoEjecutivo.topPros.length > 0 ? `Lo que juega a favor #${idx + 1}` : 'Lo que juega a favor', s: 'winner' as const },
      'Ventaja en esta celda',
      `${ctx.diagnosticoEjecutivo.ambito.etiquetaCorta} (${ctx.etiquetaGeneroActual})`,
      pro
    ]),
    ...(ctx.diagnosticoEjecutivo.topContras.length > 0
      ? ctx.diagnosticoEjecutivo.topContras
      : [ctx.diagnosticoEjecutivo.notaSinContras]
    ).map((con, idx) => [
      { v: ctx.diagnosticoEjecutivo.topContras.length > 0 ? `Riesgo #${idx + 1}` : 'Riesgos a considerar', s: 'warning' as const },
      'Factor de Riesgo a Considerar',
      `${ctx.diagnosticoEjecutivo.ambito.etiquetaCorta} (${ctx.etiquetaGeneroActual})`,
      con
    ])
  ];

  return { filasHoja1, filasHoja2, filasHoja3, filasHoja4 };
}

export function construirPayloadPDFCarrera(params: ParamsExportacionFicha): ReporteCarreraPDFPayload {
  const {
    ctx, cve_carrera, metaPipeline, ventanas, regionActiva, codigoSexo, modoGenero,
    costoOculto, sateliteActual, benchContextual, rangosDinamicosSatelites,
    lugaresRankingPorRegSexo, semestresROI, statsMercado, corteSlug
  } = params;

  const lugarScoreRegion = lugaresRankingPorRegSexo[`${regionActiva}_${codigoSexo}`]?.scoreDataROI;

  return {
    cve_carrera,
    nombre_carrera: ctx.nombreEjecutivoCarrera,
    regionNombre: REGIONES_META[regionActiva].nombre,
    regionCorto: ctx.regionCortoUI,
    perfilEtiqueta: ctx.etiquetaGeneroActual,
    nEncuestados: ctx.nEncuestadosActivos,
    capexEtiqueta: ctx.capex.etiquetaLarga,
    riesgoIA: ctx.riesgoIA,
    scoreDataROI: ctx.scoreEnteroActual,
    etiquetaScoreDataROI: `Grado ${ctx.semaforoScoreActual.grado} · ${ctx.semaforoScoreActual.etiqueta}`,
    lugarScoreRegion,
    rangoAniosTexto: ventanas.rangoTexto,
    etiquetaPesosBase: metaPipeline.etiqueta_pesos_base,
    esCorteParcial: metaPipeline.ultimo_trimestre > 0 && metaPipeline.ultimo_trimestre < 4,
    ultimoAnio: metaPipeline.ultimo_anio,
    etiquetaCorteParcial:
      metaPipeline.ultimo_trimestre === 1
        ? 'Ene–Mar'
        : metaPipeline.ultimo_trimestre === 2
          ? 'Ene–Jun'
          : metaPipeline.ultimo_trimestre === 3
            ? 'Ene–Sep'
            : 'Año completo',
    sueldoActivo: ctx.sueldoParaRadar,
    sueldoPrepa: ctx.sueldoPrepaParaROI,
    premioVsPrepaPct: Math.round(ctx.premioVsPrepaActivo),
    bonoAnual: statsMercado?.gananciaAnualExtra ?? ctx.bonoAnualROI,
    tasaEmpleoCalidadPct: ctx.tasaEmpleoCalidadPct,
    diffCalidadVsMediaLic: ctx.diffCalidadVsMediaLic,
    calidadOitPrepa: ctx.calidadEstablePrepa,
    diffCalidadVsPrepa: ctx.diffCalidadVsPrepa,
    informalidadPrepa: ctx.informalidadPrepaExacta,
    desempleoPrepa: ctx.desempleoPrepa,
    saturacionPct: ctx.saturacionSegura,
    diagSatTexto: ctx.diagSat.texto,
    peaTotal: ctx.peaTotal,
    tasaDesempleo: ctx.desempleoSeguro,
    desempleadosCount: ctx.desempleadosCount,
    ocupadosCount: ctx.ocupadosCount,
    tasaFormalidadPct: ctx.tasaFormalidadPct,
    tasaFormalidadContractualPct: ctx.tasaFormalidadContractualPct,
    tasaInformalidadPct: ctx.tasaInformalidadPct,
    countFormalidadTotal: ctx.countFormalidadTotal,
    countInformal: ctx.countInformal,
    sueldoP50Mediana: ctx.sueldoP50Carrera,
    sueldoP25Mensual: ctx.sueldoP25Carrera,
    sueldoP75Mensual: ctx.sueldoP75Carrera,
    canastasBasicas: ctx.canastasCarrera,
    sueldoJoven22_29: ctx.sueldoJovenCarrera,
    tasaAdmisionAnuies: ctx.embudoAnuiesRegion.tasaAdmision,
    tasaTitulacionAnuies: ctx.embudoAnuiesRegion.tasaTitulacion,
    costosOcultosTexto: ctx.costoOcultoCalc
      ? `Carga Oculta: ${costoOculto?.categoria_carga || 'Media'} (${costoOculto?.indice_carga_oculta}/100) · Est. ${formatoMonedaCorta(ctx.costoOcultoCalc.estMin)}-${formatoMonedaCorta(ctx.costoOcultoCalc.estMax)} | Sup. ${formatoMonedaCorta(ctx.costoOcultoCalc.supMin)}-${formatoMonedaCorta(ctx.costoOcultoCalc.supMax)}`
      : null,
    tipoExposicionIA: costoOculto?.tipo_exposicion_ia ?? sateliteActual?.tipo_exposicion_ia ?? null,
    costosOcultosDetalle: costoOculto && ctx.costoOcultoCalc
      ? {
          indiceCarga: costoOculto.indice_carga_oculta,
          categoriaCarga: costoOculto.categoria_carga,
          invInicialMin: costoOculto.inversion_inicial_min_mxn,
          invInicialMax: costoOculto.inversion_inicial_max_mxn,
          gastoSemMin: costoOculto.gasto_semestral_min_mxn,
          gastoSemMax: costoOculto.gasto_semestral_max_mxn,
          totalEstMin: ctx.costoOcultoCalc.estMin,
          totalEstMax: ctx.costoOcultoCalc.estMax,
          totalSupMin: ctx.costoOcultoCalc.supMin,
          totalSupMax: ctx.costoOcultoCalc.supMax,
          ahorroPct: ctx.costoOcultoCalc.ahorroPct,
          esParaguas: ctx.costoOcultoCalc.esParaguas,
          reqTecnologia: costoOculto.req_tecnologia_software,
          reqMateriales: costoOculto.req_materiales_instrumental,
          reqUniformes: costoOculto.req_uniformes_epp_bioseguridad,
          reqPracticas: costoOculto.req_practicas_salidas_otros,
          explicacionExtendida: costoOculto.explicacion_extendida,
          categoriaRiesgoIA: costoOculto.categoria_riesgo_ia,
          tipoExposicionIA: costoOculto.tipo_exposicion_ia,
          justificacionIAMx: costoOculto.justificacion_ia_mx
        }
      : null,
    inversionTotalROI: ctx.inversionDirectaBolsillo,
    aniosRetornoTexto: formatearAniosROI(ctx.aniosRetornoBolsillo, {
      corto: true,
      puedeRecuperarDespues30: ctx.analisisFinanciero30A.recuperacionBolsilloDetalle.superaHorizonte
    }),
    semaforoROI: ctx.semaforoROI.etiqueta,
    gananciaNeta10Anios: ctx.gananciaNeta10Anios,
    supuestoROICorto: `Inv. Bolsillo (${semestresROI} sem): ${formatoMoneda(ctx.inversionDirectaBolsillo)} | Neto 10a: ${formatoMoneda(ctx.gananciaNeta10Anios)}`,
    topPros:
      ctx.diagnosticoEjecutivo.topPros.length > 0
        ? ctx.diagnosticoEjecutivo.topPros
        : [ctx.diagnosticoEjecutivo.notaSinPros],
    topContras:
      ctx.diagnosticoEjecutivo.topContras.length > 0
        ? ctx.diagnosticoEjecutivo.topContras
        : [ctx.diagnosticoEjecutivo.notaSinContras],
    serieAnual: ctx.serieReal,
    tendenciaEtiqueta: statsMercado?.tendenciaEtiqueta || 'Estable',
    datosRadar: ctx.datosPilaresLollipop,
    comparativaRegional: ctx.filasComparativaRegional,
    empleadores: ctx.listaEmpleadores.map(e => ({ name: e.name, value: e.value })),
    prestaciones: ctx.listaPrestaciones.map(pr => ({
      nombre: pr.nombre,
      valor: pr.valor,
      mediaCtx: pr.mediaCtx,
      prepaVal: pr.prepaVal
    })),
    barreras: {
      cuadranteNombre: ctx.social.cuadrante.nombre,
      scoreMovilidad: ctx.social.scoreMovilidad,
      estrato: ctx.social.estrato,
      mediaEstrato: benchContextual.indice_privilegio,
      nepotismo: ctx.social.nepotismo,
      mediaNepotismo: benchContextual.pct_nepotismo,
      pluriempleo: ctx.pPluriempleo,
      mediaPluriempleo: benchContextual.pct_pluriempleo,
      desarraigo: ctx.pDesarraigo,
      mediaDesarraigo: benchContextual.pct_desarraigo,
      hrsHogar: ctx.hrsHogarActiva,
      mediaHrsHogar: benchContextual.hrs_hogar,
      homeOffice: ctx.pHomeOffice,
      mediaHomeOffice: benchContextual.pct_home_office,
      medioTiempo: ctx.pMedioTiempo,
      mediaMedioTiempo: benchContextual.pct_medio_tiempo
    },
    rangosRieles: {
      estrato: [rangosDinamicosSatelites.estrato.min, rangosDinamicosSatelites.estrato.max],
      nepotismo: [rangosDinamicosSatelites.nepotismo.min, rangosDinamicosSatelites.nepotismo.max],
      pluriempleo: [rangosDinamicosSatelites.pluriempleo.min, rangosDinamicosSatelites.pluriempleo.max],
      desarraigo: [rangosDinamicosSatelites.desarraigo.min, rangosDinamicosSatelites.desarraigo.max],
      hrsHogar: [rangosDinamicosSatelites.hrsHogar.min, rangosDinamicosSatelites.hrsHogar.max]
    },
    nombreArchivo: `DataROI_Reporte_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.pdf`
  };
}

const CABECERAS_HOJA2_BENCHMARK = [
  'Categoria',
  'Indicador',
  'Valor_Carrera',
  'Media_Contextual_Region',
  'Ref_Solo_Preparatoria',
  'Diferencial_vs_Media',
  'Lugar_en_Region',
  'Veredicto_Estadistico',
  'Unidad_o_Detalle'
];

export function exportarFichaCarreraExcel(params: ParamsExportacionFicha): void {
  const { filasHoja1, filasHoja2, filasHoja3, filasHoja4 } = construirHojasFichaCarrera(params);
  const { cve_carrera, regionActiva, modoGenero, corteSlug, ventanas } = params;
  descargarLibroExcelXLSX(
    `DataROI_Ficha_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.xlsx`,
    [
      { nombre: '1_Ficha_y_ROI', cabeceras: ['Concepto', 'Valor_en_Esta_Carrera', 'Contexto_y_Explicacion_Metodologica'], filas: filasHoja1 },
      { nombre: '2_Benchmark_vs_Media_y_Prepa', cabeceras: CABECERAS_HOJA2_BENCHMARK, filas: filasHoja2 },
      { nombre: '3_Mejor_Region_para_Ejercer', cabeceras: ['Macro_Region', 'Entidades_Incluidas', 'Estatus_Muestra', 'Calificacion_DataROI_0_100', 'Salario_Carrera_MXN', 'Salario_Prepa_MXN', 'Prima_Salarial_Pct', 'ROI_Univ_Publica', 'ROI_Univ_Privada_Media', 'Empleo_Estable_Pct', 'Formalidad_Oficial_INEGI_Pct', 'Dif_Formalidad_vs_Prepa_Pts', 'Sector_Empleador_Dominante', 'Nepotismo_Pct', 'Estrato_Origen_1_4'], filas: filasHoja3 },
      { nombre: `4_Serie_${ventanas.anioMin}_${ventanas.anioMax}_y_Hallazgos`, cabeceras: ['Periodo_o_Clasificacion', 'Salario_Licenciatura_o_Tipo', 'Base_Prepa_o_Contexto', 'Detalle_del_Corte'], filas: filasHoja4 }
    ]
  );
}

export function exportarFichaCarreraCSV(params: ParamsExportacionFicha): void {
  const { filasHoja2 } = construirHojasFichaCarrera(params);
  const { cve_carrera, regionActiva, modoGenero, corteSlug } = params;
  descargarCSVEstilizado(
    `DataROI_Ficha_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.csv`,
    CABECERAS_HOJA2_BENCHMARK,
    filasHoja2
  );
}

export function exportarFichaCarreraPDF(params: ParamsExportacionFicha): void {
  descargarReporteCarreraPDF(construirPayloadPDFCarrera(params));
}
