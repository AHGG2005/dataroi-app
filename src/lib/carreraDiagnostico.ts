import {
  REGIONES_ORDEN,
  MACRO_REGIONES_5,
  REGIONES_META,
  PREPA_FALLBACK_EMERGENCIA,
  type CodigoGenero,
  type CodigoTendencia,
  type RegionClave,
  type BenchmarksPrepaMap,
  type SatelitesPrepaMap,
  type MetaPipelineInfo,
  type VentanasTemporales,
  type DimCarreraRow,
  type SateliteCulturaRow,
  type PrediccionRoiRow,
  type PerfilEdadAnuiesRow,
  type CostoOcultoCarreraRow,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  calcularIndicadoresSatelite,
  calcularAnalisisFinancieroAvanzadoROI,
  calcularCostoOcultoROI,
  obtenerCapExDinamico,
  normalizarRegion,
  esCeldaSateliteValida,
  padCve,
  numSeguro
} from '@/lib/dataroiEngine';
import type { BenchmarkSateliteItem, MediaMercadoRegionItem } from '@/lib/dataroiServerData';
import {
  calcularScoreDataROIUniversal,
  obtenerSemaforoScoreDataROI,
  formatearNombreCarreraEjecutivo,
  PILARES_DATAROI_DEF,
  type ClavePilarDataROI
} from '@/lib/excelReportGenerator';
import type {
  ModoGeneroEstricto,
  ResumenMercadoRegion,
  SueldoRegionalItem
} from '@/components/GraficaPredictiva';

export type TipoUniversidadROI = 'publica' | 'privada_media' | 'privada_elite' | 'personalizada';
export type NivelTrabajoEstudio = 0 | 0.5 | 1;
export type SegmentoCalidadHover = 'formal' | 'informal' | null;
export type ModoReferenciaPrestaciones = 'licenciatura' | 'preparatoria';
export type SeccionFichaId = 'resumen-roi' | 'salario-pilares' | 'regiones-empleo' | 'prestaciones-barreras';
export type TabCostosOcultos = 'necesitar' | 'reparto';

export const BENCHMARK_VACIO_FICHA: BenchmarkSateliteItem = {
  pct_contrato: 65,
  pct_aguinaldo: 63,
  pct_afore: 55,
  pct_materno: 23,
  pct_sindicato: 15,
  pct_sgmm: 8,
  pct_formalidad_inegi: 73.0,
  pct_home_office: 2.6,
  pct_medio_tiempo: 14,
  pct_pluriempleo: 5.5,
  pct_desarraigo: 2.7,
  pct_nepotismo: 48.3,
  indice_privilegio: 2.35,
  pct_micro: 25,
  pct_pyme: 28,
  pct_corp: 20,
  pct_gobierno: 27,
  hrs_hogar: 12.4,
  riesgo_ia_score: 40
};

export interface EstiloEmpleadorUI {
  hex: string;
  barClass: string;
  dotClass: string;
  badgeClass: string;
}

export const PALETA_EMPLEADORES_ACCESIBLE: EstiloEmpleadorUI[] = [
  { hex: '#1D4ED8', barClass: 'bg-blue-700', dotClass: 'bg-blue-700', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  { hex: '#0F766E', barClass: 'bg-teal-700', dotClass: 'bg-teal-700', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  { hex: '#B45309', barClass: 'bg-amber-700', dotClass: 'bg-amber-700', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200' },
  { hex: '#4F46E5', barClass: 'bg-indigo-600', dotClass: 'bg-indigo-600', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  { hex: '#94A3B8', barClass: 'bg-slate-400', dotClass: 'bg-slate-400', badgeClass: 'bg-slate-50 text-slate-700 border-slate-200' }
];

export const ESTILO_EMPLEADOR_POR_ID: Record<'corp' | 'pyme' | 'micro' | 'gob' | 'acad', EstiloEmpleadorUI> = {
  corp: PALETA_EMPLEADORES_ACCESIBLE[0],
  pyme: PALETA_EMPLEADORES_ACCESIBLE[1],
  micro: PALETA_EMPLEADORES_ACCESIBLE[2],
  gob: PALETA_EMPLEADORES_ACCESIBLE[3],
  acad: PALETA_EMPLEADORES_ACCESIBLE[4]
};

export interface FilaComparativaRegionalUI {
  region: RegionClave;
  nombreCorto: string;
  estados: string;
  sueldoCarrera: number;
  sueldoPrepa: number;
  premioPct: number;
  formalidadPct: number;
  formalidadPrepaPct: number;
  diffFormalidadPts: number;
  celdaDisponible: boolean;
  scoreDataROIRegional: number;
  roiPublicaReg: number | null;
  roiPrivadaReg: number | null;
  calidadOitReg: number;
  sectorDominanteReg: string;
  nepotismoReg: number;
  estratoReg: number;
}

export interface MetricaMercadoRegionalItem {
  tasaDesempleo: number;
  saturacion: number;
  tendenciaCodigo: CodigoTendencia;
  cambioRealPct: number;
}

export interface EmbudoAnuiesRegionData {
  tasaAdmision: number | null;
  solicitudesAnual: number | null;
  nuevoIngresoAnual: number | null;
  lugaresOfertadosAnual: number | null;
  tasaTitulacion: number | null;
  egresadosAnual: number | null;
  tituladosAnual: number | null;
  pctMatriculaPublica: number | null;
}

export interface PrestacionItemUI {
  nombre: string;
  valor: number;
  mediaCtx: number;
  prepaVal: number | null;
}

export interface EmpleadorItemUI {
  id: 'pyme' | 'micro' | 'corp' | 'gob' | 'acad';
  name: string;
  value: number;
  estilo: EstiloEmpleadorUI;
}

export interface PilarLollipopItem {
  key: ClavePilarDataROI;
  label: string;
  nombreCorto: string;
  pesoPct: number;
  Carrera: number;
  'Media Contextual': number;
  diff: number;
}

export interface SemaforoROIItem {
  etiqueta: string;
  claseBadge: string;
  colorBarra: string;
  tono: 'emerald' | 'amber' | 'rose';
}

export interface ParamsSemaforoROI {
  recuperacionBolsillo: number | null;
  recuperacionEconomica: number | null;
  balanceEconomico10Anios: number;
  vpn30Anios: number;
  paybackDescontado: number | null;
}

export const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

export const formatoMonedaCorta = (valor: number) => {
  const n = Number(valor) || 0;
  const signo = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${signo}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1000) return `${signo}$${(abs / 1000).toFixed(1)}k`;
  return `${signo}$${Math.round(abs)}`;
};

export const formatoVpnCorto = (valor: number) => {
  const n = Number(valor) || 0;
  const signo = n >= 0 ? '+' : '-';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${signo}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${signo}$${Math.round(abs / 1000)}k`;
  if (abs >= 1000) return `${signo}$${(abs / 1000).toFixed(1)}k`;
  return `${signo}$${Math.round(abs)}`;
};

export function splitListaPipe(texto?: string | null): string[] {
  return String(texto || '')
    .split('|')
    .map(item => item.trim())
    .filter(Boolean);
}

export function splitParrafos(texto?: string | null): string[] {
  return String(texto || '')
    .split(/\r?\n\s*\r?\n/)
    .map(p => p.trim())
    .filter(Boolean);
}

export function formatearAniosROI(
  anios: number | null,
  opciones?: { corto?: boolean; puedeRecuperarDespues30?: boolean }
): string {
  if (anios === null || !Number.isFinite(anios)) {
    if (opciones?.puedeRecuperarDespues30) return '>30 años';
    return opciones?.corto ? 'Sin retorno' : 'Sin retorno positivo vs. Prepa';
  }
  if (anios > 30) return '>30 años';
  if (anios === 1) return '1 año';
  return `${anios} años`;
}

export function describirRecuperacionROI(
  detalle: { anios: number | null; superaHorizonte: boolean; aniosEstimadosSinTope: number | null }
): string | undefined {
  if (detalle.anios !== null && detalle.anios <= 30) {
    return `Recuperación estimada en ${detalle.anios} años laborales integrando la curva por edad y la tasa de ocupación.`;
  }
  if (detalle.superaHorizonte) {
    return detalle.aniosEstimadosSinTope !== null
      ? `Supera 30 años laborales (estimado teórico: ${detalle.aniosEstimadosSinTope} años al ritmo de la etapa senior).`
      : 'Supera el horizonte laboral de 30 años tras el egreso.';
  }
  return 'Los flujos salariales frente a preparatoria no alcanzan a recuperar la inversión en el horizonte laboral.';
}

export function obtenerSectorDominanteCorto(sat: Partial<SateliteCulturaRow> | null | undefined): string {
  const sectores = [
    { label: 'PYME', val: numSeguro(sat?.pct_pyme, 0) },
    { label: 'Independiente / Micro', val: numSeguro(sat?.pct_micro, 0) },
    { label: 'Gran Corporativo', val: numSeguro(sat?.pct_corp, 0) },
    { label: 'Gobierno', val: numSeguro(sat?.pct_gobierno, 0) }
  ].sort((a, b) => b.val - a.val);
  return `${sectores[0].val.toFixed(1)}% ${sectores[0].label}`;
}

export function obtenerDetalleCapEx(cve: string, capexMxn?: number | null) {
  const base = obtenerCapExDinamico(cve, capexMxn);
  const pad = padCve(cve);
  const pref2 = pad.slice(0, 2);
  const pref3 = pad.slice(0, 3);
  const pref4 = pad.slice(0, 4);

  if (base.nivel === 3) {
    let detalle = 'Exige equipo especializado, instrumental profesional e insumos continuos de práctica.';
    if (pref4 === '0911' || pref4 === '0912' || pref4 === '0913' || pref4 === '0931' || pref4 === '0932') {
      detalle = 'Exige instrumental clínico u odontológico propio, uniformes quirúrgicos e insumos continuos de práctica hospitalaria.';
    } else if (pref4 === '0821') {
      detalle = 'Exige instrumental clínico veterinario, equipo de diagnóstico y materiales continuos de práctica zootécnica.';
    } else if (pref4 === '0731') {
      detalle = 'Exige estación gráfica de alto rendimiento para modelado CAD/BIM, impresión de planos y materiales de maquetación arquitectónica.';
    } else if (pref4 === '0214' || pref4 === '0215' || pref4 === '0216') {
      detalle = 'Exige equipo de producción audiovisual o fotográfica, software creativo y estación de diseño de alto rendimiento.';
    } else if (pref4 === '1015') {
      detalle = 'Exige cuchillería profesional, uniformes técnicos e insumos continuos para prácticas de laboratorio gastronómico.';
    }
    return {
      ...base,
      etiquetaLarga: 'Inversión Alta en Equipo',
      badgeDark: 'text-rose-200 bg-rose-500/25 border-rose-400/50 shadow-2xs',
      detalle
    };
  }
  if (base.nivel === 2) {
    let detalle = 'Requiere equipo de cómputo especializado e insumos periódicos de prácticas de laboratorio.';
    if (pref4 === '0211' || pref4 === '0213') {
      detalle = 'Requiere materiales de taller artístico, producción de obra o instrumento musical profesional de estudio y ensayo.';
    } else if (pref4 === '0732') {
      detalle = 'Requiere equipo de cómputo para cálculo estructural CAD/BIM e insumos de prácticas de topografía y obra civil.';
    } else if (pref4 === '0921' || pref4 === '0941' || pref4 === '0942' || pref4 === '0954') {
      detalle = 'Requiere equipo clínico básico, uniformes hospitalarios, instrumental de antropometría o material de laboratorio de salud.';
    } else if (pref4 === '1013') {
      detalle = 'Requiere instrumental estético profesional, kits de cuidado personal e insumos consumibles de práctica técnica.';
    } else if (pref2 === '06') {
      detalle = 'Requiere equipo de cómputo de gama media-alta para programación, compilación de software, redes y virtualización.';
    } else if (pref3 === '071' || pref3 === '072' || pref3 === '051' || pref3 === '052' || pref3 === '081') {
      detalle = 'Requiere equipo de cómputo para simulación/modelado especializado e insumos periódicos de prácticas de laboratorio.';
    }
    return {
      ...base,
      etiquetaLarga: 'Inversión Media en Equipo',
      badgeDark: 'text-amber-200 bg-amber-500/25 border-amber-400/50 shadow-2xs',
      detalle
    };
  }
  return {
    ...base,
    etiquetaLarga: 'Inversión Básica',
    badgeDark: 'text-emerald-200 bg-emerald-500/25 border-emerald-400/45 shadow-2xs',
    detalle:
      pref4 === '1014' || pref4 === '0531' || pref4 === '0532'
        ? 'Se cursa con equipo de cómputo estándar de ofimática, software analítico ligero y bibliografía académica.'
        : 'Se cursa con equipo de cómputo estándar de ofimática y bibliografía académica.'
  };
}

export function diagnosticarSaturacion(sat: number) {
  if (sat <= 85) return { texto: 'Alta demanda (baja saturación)', claseDark: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45' };
  if (sat <= 110) return { texto: 'Mercado equilibrado', claseDark: 'bg-blue-500/25 text-blue-200 border-blue-400/45' };
  if (sat <= 135) return { texto: 'Mercado competido', claseDark: 'bg-amber-500/25 text-amber-200 border-amber-400/45' };
  return { texto: 'Alta saturación de egresados', claseDark: 'bg-rose-500/25 text-rose-200 border-rose-400/45' };
}

export function calcularMetricasSocialesContextual({
  indicePrivilegioRaw,
  pctNepotismoRaw,
  scoreMovilidad,
  nEfectivoKish,
  mediaEstratoContexto,
  mediaNepotismoContexto
}: {
  indicePrivilegioRaw: number | null | undefined;
  pctNepotismoRaw: number | null | undefined;
  scoreMovilidad: number;
  nEfectivoKish: number | null | undefined;
  mediaEstratoContexto: number;
  mediaNepotismoContexto: number;
}) {
  const estrato = numSeguro(indicePrivilegioRaw, 0) > 0 ? Number(indicePrivilegioRaw) : mediaEstratoContexto;
  const nepotismo = numSeguro(pctNepotismoRaw, mediaNepotismoContexto);
  const nKish = Math.max(18, numSeguro(nEfectivoKish, 80));

  const tolEst = Math.max(0.05, (1.5 * 0.85) / Math.sqrt(nKish));
  const tolNep = Math.max(1.8, (1.5 * 50) / Math.sqrt(nKish));
  const enBandaEst = Math.abs(estrato - mediaEstratoContexto) <= tolEst;
  const enBandaNep = Math.abs(nepotismo - mediaNepotismoContexto) <= tolNep;

  const esBajoNepotismo = nepotismo < mediaNepotismoContexto - tolNep;
  const esAltoEstrato = estrato > mediaEstratoContexto + tolEst;

  let cuadrante = {
    nombre: 'Mayor movilidad por mérito',
    desc: 'Menos peso de contactos y origen socioeconómico más diverso que el promedio regional fuera del margen de empate estadístico.',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };

  if (enBandaEst || enBandaNep) {
    cuadrante = {
      nombre: 'Perfil intermedio',
      desc: 'El punto cae cerca del promedio de la región; por eso se clasifica como perfil intermedio.',
      badge: 'bg-slate-100 text-slate-700 border-slate-300'
    };
  } else if (esBajoNepotismo && esAltoEstrato) {
    cuadrante = {
      nombre: 'Acceso competitivo',
      desc: 'El ingreso responde más a desempeño que a contactos familiares, con mayor presencia de estudiantes de estratos medios-altos.',
      badge: 'bg-blue-50 text-blue-700 border-blue-200'
    };
  } else if (!esBajoNepotismo && !esAltoEstrato) {
    cuadrante = {
      nombre: 'Acceso apoyado en contactos o gremio',
      desc: 'Abierta a estudiantes de distintos estratos en la región, pero buena parte del primer empleo pasa por contactos o sindicatos.',
      badge: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  } else if (!esBajoNepotismo && esAltoEstrato) {
    cuadrante = {
      nombre: 'Entrada concentrada en contactos',
      desc: 'Combina estudiantes de mayor estrato socioeconómico con alta contratación por redes familiares o conocidos.',
      badge: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }

  return {
    estrato: Number(estrato.toFixed(2)),
    nepotismo: Number(nepotismo.toFixed(1)),
    scoreMovilidad: Number(scoreMovilidad.toFixed(1)),
    tolEst: Number(tolEst.toFixed(2)),
    tolNep: Number(tolNep.toFixed(1)),
    cuadrante
  };
}

export function generarDiagnosticoEjecutivoV2(params: {
  cve_carrera: string;
  sueldoActivo: number;
  sueldoPrepaActivo: number;
  sueldoLicMediaReg: number;
  premioVsPrepaPct: number;
  tasaDesempleo: number;
  desempleoMediaReg: number;
  saturacion: number;
  riesgoIA: number;
  tasaFormalidadPct: number;
  tasaFormalidadContractualPct: number;
  tasaInformalidadPct: number;
  tasaEmpleoCalidadPct: number;
  mediaCalidadContexto: number;
  calidadPrepa: number | null;
  estrato: number;
  nepotismo: number;
  pSindicato: number;
  pSgmm: number;
  pMicro: number;
  pPyme: number;
  pCorp: number;
  pGob: number;
  pDesarraigo: number;
  pPluriempleo: number;
  pHomeOffice: number;
  nivelCapEx: number;
  costoCapEx: number;
  benchContextual: BenchmarkSateliteItem;
}) {
  const {
    cve_carrera, sueldoActivo, sueldoPrepaActivo, sueldoLicMediaReg, premioVsPrepaPct,
    tasaDesempleo, desempleoMediaReg, saturacion, riesgoIA,
    tasaFormalidadPct, tasaFormalidadContractualPct, tasaInformalidadPct, tasaEmpleoCalidadPct, mediaCalidadContexto,
    calidadPrepa, estrato, nepotismo, pSindicato, pSgmm, pMicro, pPyme, pCorp, pGob, pDesarraigo,
    pPluriempleo, pHomeOffice, nivelCapEx, costoCapEx, benchContextual
  } = params;

  const pros: { score: number; texto: string }[] = [];
  const contras: { score: number; texto: string }[] = [];

  const diffSueldoLicPct = sueldoLicMediaReg > 0
    ? Number((((sueldoActivo - sueldoLicMediaReg) / sueldoLicMediaReg) * 100).toFixed(1))
    : 0;
  const bonoMensual = sueldoActivo - sueldoPrepaActivo;

  if (diffSueldoLicPct >= 2.0) {
    pros.push({ score: 25 + Math.abs(diffSueldoLicPct) * 1.5, texto: `Sueldo arriba de la media: supera en +${diffSueldoLicPct}% el promedio de licenciaturas de la región (+${premioVsPrepaPct}% vs. Prepa).` });
  } else if (premioVsPrepaPct >= 12.0) {
    const matizMedia = diffSueldoLicPct < 0 ? ' (aunque queda debajo del promedio universitario regional)' : '';
    pros.push({ score: 15 + premioVsPrepaPct * 0.5, texto: `Paga mejor que preparatoria: +${premioVsPrepaPct}%, unos +${formatoMoneda(bonoMensual)}/mes adicionales${matizMedia}.` });
  } else {
    contras.push({ score: 35 + (20 - premioVsPrepaPct) * 1.8, texto: `Poca diferencia salarial frente a preparatoria (${premioVsPrepaPct >= 0 ? `+${premioVsPrepaPct}%` : `${premioVsPrepaPct}%`}, ${formatoMoneda(bonoMensual)}/mes de margen).` });
  }

  if (diffSueldoLicPct < 0 && premioVsPrepaPct >= 12.0) {
    contras.push({ score: 14 + Math.abs(diffSueldoLicPct) * 1.2, texto: `Aunque supera a preparatoria, su sueldo queda ${diffSueldoLicPct}% debajo del promedio de licenciaturas de la región.` });
  }

  if (tasaDesempleo <= desempleoMediaReg) {
    pros.push({ score: 20 + (desempleoMediaReg + 0.5 - tasaDesempleo) * 8, texto: `Buena colocación laboral: desempleo abierto de ${tasaDesempleo.toFixed(1)}% frente a ${desempleoMediaReg.toFixed(1)}% en otras licenciaturas.` });
  } else {
    contras.push({ score: 20 + (tasaDesempleo - desempleoMediaReg) * 9, texto: `Cuesta más encontrar empleo: ${tasaDesempleo.toFixed(1)}% de quienes buscan trabajo en esta área no tienen puesto (vs. ${desempleoMediaReg.toFixed(1)}% en otras carreras).` });
  }

  if (saturacion <= 95) {
    pros.push({ score: 18 + (100 - saturacion) * 0.6, texto: `Poca saturación escolar: índice ANUIES de ${saturacion.toFixed(0)}%, con margen frente a las plazas del mercado.` });
  } else if (saturacion > 110) {
    contras.push({ score: 18 + (saturacion - 100) * 0.45, texto: `Mucha competencia de recién egresados: la saturación ANUIES llega a ${saturacion.toFixed(0)}% frente a las vacantes disponibles.` });
  }

  const diffPriv = Number((estrato - benchContextual.indice_privilegio).toFixed(2));
  if (diffPriv < -0.15) {
    pros.push({ score: 18 + Math.abs(diffPriv) * 65, texto: `Origen socioeconómico diverso: llega a hogares de estratos medios y populares (estrato ${estrato.toFixed(2)}/4).` });
  } else if (diffPriv > 0.15) {
    contras.push({ score: 16 + diffPriv * 65, texto: `Predominan egresados de hogares acomodados: estrato ${estrato.toFixed(2)}/4 (+${diffPriv} arriba de la media regional).` });
  }

  const diffNep = Number((nepotismo - benchContextual.pct_nepotismo).toFixed(1));
  if (nepotismo <= 38.0 && nepotismo <= benchContextual.pct_nepotismo) {
    pros.push({ score: 18 + Math.abs(diffNep) * 2.5, texto: `Menor peso de palancas al entrar: ${nepotismo.toFixed(1)}% llega por conocidos o familia frente al ${benchContextual.pct_nepotismo}% regional.` });
  } else if (nepotismo > 40.0 || nepotismo > benchContextual.pct_nepotismo + 1.0) {
    contras.push({ score: 17 + Math.max(1, Math.max(diffNep, nepotismo - 38)) * 1.8, texto: `Pesan los contactos al conseguir puesto: ${nepotismo.toFixed(1)}% entra por medio de familiares o conocidos.` });
  }

  if (riesgoIA <= 40) {
    pros.push({ score: 20 + (45 - riesgoIA) * 1.1, texto: `Exposición baja a la IA (${100 - riesgoIA}% de protección): el trabajo diario sigue exigiendo presencia o criterio en campo.` });
  } else {
    contras.push({ score: 18 + (riesgoIA - 39) * 1.1, texto: `Exposición alta a la IA en México (${riesgoIA}/100 en riesgo, sobre todo en tareas repetitivas o de oficina inicial).` });
  }

  const diffCalidad = Number((tasaEmpleoCalidadPct - mediaCalidadContexto).toFixed(1));
  const notaPrepaCalidad = calidadPrepa !== null
    ? `, ${tasaEmpleoCalidadPct - calidadPrepa >= 0 ? '+' : ''}${(tasaEmpleoCalidadPct - calidadPrepa).toFixed(1)} pts arriba de Prepa con ${calidadPrepa.toFixed(1)}%`
    : '';
  const formalidadMediaReg = benchContextual.pct_formalidad_inegi || 73.0;
  if (diffCalidad >= 1.5 && tasaInformalidadPct < 36.0) {
    pros.push({ score: 20 + diffCalidad * 2.0, texto: `Buen empleo estable entre asalariados (${tasaEmpleoCalidadPct.toFixed(1)}% tiene contrato escrito y AFORE${notaPrepaCalidad}).` });
    if (tasaInformalidadPct >= 22.0) {
      contras.push({ score: 9 + tasaInformalidadPct * 0.2, texto: `Informalidad presente según INEGI: ${tasaInformalidadPct.toFixed(1)}% trabaja sin seguridad social ni registro fiscal (${tasaFormalidadPct.toFixed(1)}% formalidad oficial).` });
    }
  } else if (tasaFormalidadPct >= formalidadMediaReg - 6.0 && tasaInformalidadPct <= 35.0) {
    pros.push({ score: 17 + (tasaFormalidadPct - 50) * 0.4, texto: `Buena formalidad oficial INEGI (${tasaFormalidadPct.toFixed(1)}%, ${tasaFormalidadPct >= formalidadMediaReg ? 'arriba de' : 'cerca de'} la media regional; ${tasaFormalidadContractualPct.toFixed(1)}% con prestaciones entre asalariados).` });
    if (diffCalidad < -4.0) {
      contras.push({ score: 13 + Math.abs(diffCalidad) * 0.4, texto: `Menor empleo asalariado en nómina (${tasaEmpleoCalidadPct.toFixed(1)}% con contrato y AFORE; pesa más el ejercicio independiente formal).` });
    }
  } else {
    contras.push({ score: 19 + tasaInformalidadPct * 0.5, texto: `Alta informalidad laboral (${tasaInformalidadPct.toFixed(1)}% fuera de registro INEGI; ${tasaFormalidadPct.toFixed(1)}% de formalidad total y ${tasaFormalidadContractualPct.toFixed(1)}% en nómina).` });
  }

  const sectores = [
    { id: 'micro', val: pMicro, bench: benchContextual.pct_micro },
    { id: 'corp', val: pCorp, bench: benchContextual.pct_corp },
    { id: 'pyme', val: pPyme, bench: benchContextual.pct_pyme },
    { id: 'gob', val: pGob, bench: benchContextual.pct_gobierno }
  ].sort((a, b) => b.val - a.val);
  const sectorLider = sectores[0];
  const diffLider = Number((sectorLider.val - sectorLider.bench).toFixed(1));
  const pref2 = cve_carrera.slice(0, 2);

  if (sectorLider.id === 'micro') {
    const signo = diffLider >= 0 ? `+${diffLider}%` : `${diffLider}%`;
    const msgMicro =
      pref2 === '09' || cve_carrera.startsWith('082') || cve_carrera === '031100'
        ? `Peso del consultorio propio y práctica independiente (${pMicro.toFixed(1)}% en microempresa o cuenta propia, ${signo} vs. media).`
        : pref2 === '06'
          ? `Fuerte peso de consultoría y trabajo independiente en tecnología (${pMicro.toFixed(1)}% trabaja por su cuenta o en microempresas).`
          : `Peso del trabajo independiente y microempresa (${pMicro.toFixed(1)}% de quienes ejercen, ${signo} vs. media).`;
    pros.push({ score: 15 + pMicro * 0.35, texto: msgMicro });
  } else if (sectorLider.id === 'corp') {
    pros.push({ score: 15 + pCorp * 0.55, texto: `Empleo concentrado en empresas grandes y corporativos (${pCorp.toFixed(1)}% trabaja en compañías de más de 100 empleados).` });
  } else if (sectorLider.id === 'gob') {
    pros.push({ score: 15 + pGob * 0.45, texto: `Peso importante del sector público y plazas estatales (${pGob.toFixed(1)}% trabaja en gobierno, escuelas u hospitales públicos).` });
  } else {
    pros.push({ score: 14 + pPyme * 0.35, texto: `Mayor contratación en pequeñas y medianas empresas (${pPyme.toFixed(1)}% ejerce en pymes).` });
  }

  const diffSind = Number((pSindicato - benchContextual.pct_sindicato).toFixed(1));
  if (diffSind >= 0) {
    pros.push({ score: 14 + diffSind * 1.4, texto: `Presencia sindical o colegiada por encima de la media (${pSindicato.toFixed(1)}% afiliado vs. ${benchContextual.pct_sindicato}% regional).` });
  } else {
    contras.push({ score: 11 + Math.abs(diffSind), texto: `Poca afiliación sindical o gremial (${pSindicato.toFixed(1)}% frente al ${benchContextual.pct_sindicato}% regional).` });
  }

  const diffSgmm = Number((pSgmm - benchContextual.pct_sgmm).toFixed(1));
  if (diffSgmm >= 0) {
    pros.push({ score: 13 + diffSgmm * 2.0, texto: `Mayor acceso a seguro médico privado SGMM (${pSgmm.toFixed(1)}% frente al ${benchContextual.pct_sgmm}% regional).` });
  } else {
    contras.push({ score: 12 + Math.abs(diffSgmm) * 1.5, texto: `Pocas empresas ofrecen seguro médico privado SGMM (${pSgmm.toFixed(1)}% vs. ${benchContextual.pct_sgmm}% regional).` });
  }

  const arraigoLocal = Number((100 - pDesarraigo).toFixed(1));
  if (pDesarraigo <= benchContextual.pct_desarraigo) {
    pros.push({ score: 13, texto: `Buen arraigo estatal: ${arraigoLocal}% consigue ejercer sin salir de su entidad.` });
  } else {
    contras.push({ score: 14 + pDesarraigo * 2.5, texto: `Obliga a cambiar de ciudad o estado: ${pDesarraigo.toFixed(1)}% tuvo que migrar para ejercer.` });
  }

  const empleoUnico = Number((100 - pPluriempleo).toFixed(1));
  if (pPluriempleo <= benchContextual.pct_pluriempleo) {
    pros.push({ score: 12, texto: `${empleoUnico}% de quienes ejercen vive de un solo trabajo, sin necesidad de buscar un segundo ingreso.` });
  } else {
    contras.push({ score: 14 + (pPluriempleo - benchContextual.pct_pluriempleo) * 3.0, texto: `Más personas combinan dos empleos (${pPluriempleo.toFixed(1)}% tiene segundo trabajo para completar ingreso).` });
  }

  if (pHomeOffice >= benchContextual.pct_home_office && pHomeOffice >= 3.0) {
    pros.push({ score: 12 + pHomeOffice, texto: `Permite más trabajo desde casa (${pHomeOffice.toFixed(1)}% en domicilio registrado en ENOE vs. ${benchContextual.pct_home_office}% regional).` });
  } else if (benchContextual.pct_home_office >= 5.0 && pHomeOffice < benchContextual.pct_home_office) {
    contras.push({ score: 10 + Math.max(0, 8.0 - pHomeOffice), texto: `Exige presencialidad constante (${(100 - pHomeOffice).toFixed(1)}% presencial; solo ${pHomeOffice.toFixed(1)}% desde casa en ENOE).` });
  }

  if (nivelCapEx === 1) {
    pros.push({ score: 10, texto: 'Bajo gasto inicial en equipo: se cursa con computadora estándar y bibliografía básica.' });
  } else {
    contras.push({
      score: nivelCapEx === 3 ? 13 : 9.5,
      texto: `Exige gasto ${nivelCapEx === 3 ? 'alto' : 'moderado'} en equipo y materiales (${formatoMoneda(costoCapEx)} MXN adicionales durante la carrera).`
    });
  }

  return {
    topPros: pros.sort((a, b) => b.score - a.score).slice(0, 3).map(p => p.texto),
    topContras: contras.sort((a, b) => b.score - a.score).slice(0, 3).map(c => c.texto)
  };
}

export function calcularMetricasMercadoPorRegion(
  filasPrediccionesCarrera: PrediccionRoiRow[],
  codigoSexo: CodigoGenero,
  ventanas: VentanasTemporales
): Record<RegionClave, MetricaMercadoRegionalItem> {
  const extraerSerieZona = (zona: RegionClave, sx: CodigoGenero) => {
    const directas = filasPrediccionesCarrera.filter(r => r.cve_ent === zona && r.sexo === sx);
    if (directas.length > 0) return directas;
    if (sx === 0) {
      return filasPrediccionesCarrera.filter(r => r.cve_ent === zona && (r.sexo === 1 || r.sexo === 2));
    }
    return [];
  };

  const filasNac = extraerSerieZona('nacional', codigoSexo);
  const filasNacConSat = filasNac.filter(r => numSeguro(r.indice_saturacion_pct, 0) > 5);
  const saturacionNacionalBase = filasNacConSat.length > 0
    ? filasNacConSat.reduce((acc, c) => acc + numSeguro(c.indice_saturacion_pct, 92), 0) / filasNacConSat.length
    : 92;

  const mapa = {} as Record<RegionClave, MetricaMercadoRegionalItem>;

  REGIONES_ORDEN.forEach(zona => {
    let filasCandidatas = extraerSerieZona(zona, codigoSexo);
    if (zona !== 'nacional' && filasCandidatas.filter(r => numSeguro(r.sueldo_promedio_mensual, 0) > 0).length < 3) {
      filasCandidatas = filasNac;
    }

    const fEmp = filasCandidatas.filter(r => ventanas.aniosEmpleo.includes(r.anio) && numSeguro(r.poblacion_activa_total, 0) > 0);
    const lote = fEmp.length > 0 ? fEmp : filasCandidatas.filter(r => numSeguro(r.poblacion_activa_total, 0) > 0);
    const sumaPea = lote.reduce((acc, d) => acc + numSeguro(d.poblacion_activa_total, 0), 0);
    const sumaDes = lote.reduce((acc, d) => acc + numSeguro(d.desempleados_reales, 0), 0);
    const tasaDesempleo = sumaPea > 0 ? Math.max(0, (sumaDes / sumaPea) * 100) : 3.2;

    const filaRec = filasCandidatas.find(d => d.anio === ventanas.anioMax) || filasCandidatas[filasCandidatas.length - 1];
    const satVal = numSeguro(filaRec?.indice_saturacion_pct, 0);
    const saturacion = satVal > 5 ? satVal : saturacionNacionalBase;
    const tendencia = clasificarTendenciaRealDinamica(filasCandidatas, ventanas);

    mapa[zona] = {
      tasaDesempleo: Number(tasaDesempleo.toFixed(1)),
      saturacion: Math.round(saturacion),
      tendenciaCodigo: tendencia.codigo,
      cambioRealPct: tendencia.cambioRealPct
    };
  });

  return mapa;
}

export function construirEmbudoAnuiesRegion(
  perfilEdadExacto: PerfilEdadAnuiesRow | null,
  perfilEdadReg0: PerfilEdadAnuiesRow | null
): EmbudoAnuiesRegionData {
  const candidatos = [perfilEdadExacto, perfilEdadReg0].filter((x): x is PerfilEdadAnuiesRow => Boolean(x));
  const conAdm = candidatos.find(r => r.tasa_admision_pct != null) || null;
  const conTit = candidatos.find(r => r.tasa_titulacion_pct != null) || null;
  const conPub = candidatos.find(r => r.pct_matricula_publica != null) || null;
  return {
    tasaAdmision: conAdm?.tasa_admision_pct ?? null,
    solicitudesAnual: conAdm?.solicitudes_anual ?? null,
    nuevoIngresoAnual: conAdm?.nuevo_ingreso_anual ?? null,
    lugaresOfertadosAnual: conAdm?.lugares_ofertados_anual ?? null,
    tasaTitulacion: conTit?.tasa_titulacion_pct ?? null,
    egresadosAnual: conTit?.egresados_anual ?? null,
    tituladosAnual: conTit?.titulados_anual ?? null,
    pctMatriculaPublica: conPub?.pct_matricula_publica ?? null
  };
}

export function resolverSemaforoROI(params: ParamsSemaforoROI): SemaforoROIItem {
  const {
    recuperacionBolsillo,
    recuperacionEconomica,
    balanceEconomico10Anios,
    vpn30Anios,
    paybackDescontado
  } = params;

  if (recuperacionBolsillo === null || recuperacionBolsillo > 30) {
    return {
      etiqueta: 'No recupera en 30 años',
      claseBadge: 'bg-rose-50 text-rose-800 border-rose-200',
      colorBarra: 'bg-rose-600',
      tono: 'rose'
    };
  }

  const bolsilloRapido = recuperacionBolsillo <= 7.5;

  if (vpn30Anios <= 0) {
    if (bolsilloRapido) {
      return {
        etiqueta: 'Bolsillo rápido · No supera CETES',
        claseBadge: 'bg-amber-50 text-amber-900 border-amber-300',
        colorBarra: 'bg-amber-500',
        tono: 'amber'
      };
    }
    return {
      etiqueta: 'Retorno económico negativo',
      claseBadge: 'bg-rose-50 text-rose-800 border-rose-200',
      colorBarra: 'bg-rose-600',
      tono: 'rose'
    };
  }

  if (
    bolsilloRapido &&
    balanceEconomico10Anios >= 0 &&
    recuperacionEconomica !== null &&
    recuperacionEconomica <= 15 &&
    paybackDescontado !== null &&
    paybackDescontado <= 20
  ) {
    return {
      etiqueta: 'Alta viabilidad económica',
      claseBadge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      colorBarra: 'bg-emerald-600',
      tono: 'emerald'
    };
  }

  return {
    etiqueta: bolsilloRapido ? 'Bolsillo rápido · Retorno económico lento' : 'Retorno económico lento',
    claseBadge: 'bg-amber-50 text-amber-900 border-amber-300',
    colorBarra: 'bg-amber-500',
    tono: 'amber'
  };
}

export function resolverEtiquetaLider(
  regionesConMuestra: FilaComparativaRegionalUI[],
  regKey: RegionClave,
  vista: 'sueldo' | 'formalidad'
): 'lider' | 'calificacion' | null {
  const ordenadas =
    vista === 'sueldo'
      ? [...regionesConMuestra].sort((a, b) => b.sueldoCarrera - a.sueldoCarrera)
      : [...regionesConMuestra].sort((a, b) => b.formalidadPct - a.formalidadPct);

  if (ordenadas.length === 0 || ordenadas[0].region !== regKey) return null;
  if (ordenadas.length === 1) return 'lider';
  const top1 = ordenadas[0];
  const top2 = ordenadas[1];
  if (vista === 'sueldo') {
    const gapPct = top2.sueldoCarrera > 0 ? ((top1.sueldoCarrera - top2.sueldoCarrera) / top2.sueldoCarrera) * 100 : 100;
    if (gapPct >= 1.0) return 'lider';
  } else {
    const gapPts = top1.formalidadPct - top2.formalidadPct;
    if (gapPts >= 1.0) return 'lider';
  }
  const ordenadasScore = [...regionesConMuestra].sort((a, b) => b.scoreDataROIRegional - a.scoreDataROIRegional);
  if (
    ordenadasScore[0]?.region === regKey &&
    (ordenadasScore.length === 1 || ordenadasScore[0].scoreDataROIRegional - ordenadasScore[1].scoreDataROIRegional >= 1)
  ) {
    return 'calificacion';
  }
  return null;
}

export function calcularComparativaRegionalCarrera(params: {
  benchmarksPrepa: BenchmarksPrepaMap;
  comparativaRegionesStats?: SueldoRegionalItem[];
  tieneMuestraCelda: (reg: RegionClave, sx: CodigoGenero) => boolean;
  obtenerSateliteRegion: (reg: RegionClave) => SateliteCulturaRow | null;
  filasPrediccionesCarrera: PrediccionRoiRow[];
  benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem>;
  metricasMercadoPorRegion: Record<RegionClave, MetricaMercadoRegionalItem>;
  ventanas: VentanasTemporales;
  codigoSexo: CodigoGenero;
  sueldoBaseNacRef: number;
  pPluriempleoFallback: number;
  pDesarraigoFallback: number;
  nepotismoFallback: number;
  estratoFallback: number;
  riesgoIA: number;
  invArqPublica: number;
  invArqPrivMedia: number;
}): FilaComparativaRegionalUI[] {
  const {
    benchmarksPrepa,
    comparativaRegionesStats,
    tieneMuestraCelda,
    obtenerSateliteRegion,
    filasPrediccionesCarrera,
    benchmarksSatPorRegSexo,
    metricasMercadoPorRegion,
    ventanas,
    codigoSexo,
    sueldoBaseNacRef,
    pPluriempleoFallback,
    pDesarraigoFallback,
    nepotismoFallback,
    estratoFallback,
    riesgoIA,
    invArqPublica,
    invArqPrivMedia
  } = params;

  return MACRO_REGIONES_5.map((regKey) => {
    const prepaR = benchmarksPrepa[regKey] || benchmarksPrepa.nacional;
    const itemDesdeStats = comparativaRegionesStats?.find(r => r.region === regKey);
    const celdaDisp = tieneMuestraCelda(regKey, codigoSexo);

    const sueldoCarreraReg = (itemDesdeStats && itemDesdeStats.sueldoCarrera > 0)
      ? itemDesdeStats.sueldoCarrera
      : calcularSueldoConsolidadoCelda(
          filasPrediccionesCarrera.filter(r => r.cve_ent === regKey && r.sexo === codigoSexo),
          ventanas,
          sueldoBaseNacRef
        );

    const sueldoPrepaReg = prepaR.sueldo_prepa[codigoSexo] || prepaR.sueldo_prepa[0];
    const premioPctReg = sueldoPrepaReg > 0
      ? Number((((sueldoCarreraReg - sueldoPrepaReg) / sueldoPrepaReg) * 100).toFixed(1))
      : 0;

    const satR = obtenerSateliteRegion(regKey);
    const pPlurR = numSeguro(satR?.pct_pluriempleo, pPluriempleoFallback);
    const pDesaR = numSeguro(satR?.pct_desarraigo, pDesarraigoFallback);
    const pNepR = numSeguro(satR?.pct_nepotismo, nepotismoFallback);
    const pEstR = numSeguro(satR?.indice_privilegio, estratoFallback);

    const benchCtxReg = benchmarksSatPorRegSexo[`${regKey}_${codigoSexo}`] || BENCHMARK_VACIO_FICHA;
    const indR = calcularIndicadoresSatelite({
      sat: satR,
      sueldoMensual: sueldoCarreraReg,
      sueldoPrepa: sueldoPrepaReg,
      mediaEstratoContexto: benchCtxReg.indice_privilegio,
      mediaNepotismoContexto: benchCtxReg.pct_nepotismo
    });
    const formR = indR.formalidadTotalPct;
    const calEstReg = indR.calidadOitPct;
    const formPrepaReg = prepaR.formalidad_prepa_pct[codigoSexo] ?? prepaR.formalidad_prepa_pct[0] ?? PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct;
    const diffFormPts = Number((formR - formPrepaReg).toFixed(1));

    const socialReg = calcularMetricasSocialesContextual({
      indicePrivilegioRaw: pEstR,
      pctNepotismoRaw: pNepR,
      scoreMovilidad: indR.meritocraciaPct,
      nEfectivoKish: satR?.n_efectivo_kish,
      mediaEstratoContexto: benchCtxReg.indice_privilegio,
      mediaNepotismoContexto: benchCtxReg.pct_nepotismo
    });

    const metMercadoReg = metricasMercadoPorRegion[regKey];
    const evalReg = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: premioPctReg,
      Desempleo_Abierto_Pct: Number((metMercadoReg?.tasaDesempleo ?? 3.5).toFixed(1)),
      Saturacion_ANUIES_Pct: Math.round(metMercadoReg?.saturacion ?? 92),
      Empleo_Calidad_OIT_Pct: calEstReg,
      Formalidad_Total_Pct: formR,
      Meritocracia_Pct: socialReg.scoreMovilidad,
      Blindaje_IA_Pct: 100 - riesgoIA,
      Cambio_Real_PostPandemia_Pct: metMercadoReg?.cambioRealPct ?? 0,
      Tendencia_Codigo: metMercadoReg?.tendenciaCodigo ?? 'estable',
      Empleo_Unico_Pct: Number(Math.max(0, 100 - pPlurR).toFixed(1)),
      Arraigo_Local_Pct: Number(Math.max(0, 100 - pDesaR).toFixed(1))
    });

    const bonoAnualReg = (sueldoCarreraReg - sueldoPrepaReg) * 12;

    return {
      region: regKey,
      nombreCorto: REGIONES_META[regKey].corto,
      estados: REGIONES_META[regKey].estadosCorto,
      sueldoCarrera: sueldoCarreraReg,
      sueldoPrepa: sueldoPrepaReg,
      premioPct: premioPctReg,
      formalidadPct: formR,
      formalidadPrepaPct: formPrepaReg,
      diffFormalidadPts: diffFormPts,
      celdaDisponible: celdaDisp,
      scoreDataROIRegional: Math.round(evalReg.score),
      roiPublicaReg: bonoAnualReg > 0 ? Number((invArqPublica / bonoAnualReg).toFixed(1)) : null,
      roiPrivadaReg: bonoAnualReg > 0 ? Number((invArqPrivMedia / bonoAnualReg).toFixed(1)) : null,
      calidadOitReg: calEstReg,
      sectorDominanteReg: obtenerSectorDominanteCorto(satR),
      nepotismoReg: Number(pNepR.toFixed(1)),
      estratoReg: Number(pEstR.toFixed(2))
    };
  });
}

export interface ParamsContextoFichaCarrera {
  cve_carrera: string;
  carreraInfo: DimCarreraRow;
  metaPipeline: MetaPipelineInfo;
  ventanas: VentanasTemporales;
  regionActiva: RegionClave;
  modoGenero: ModoGeneroEstricto;
  codigoSexo: CodigoGenero;
  semestresDefaultCarrera: number;
  semestresROI: number;
  colegiaturaMensualROI: number;
  costoTitulacionROI: number;
  nivelTrabajoEstudio: NivelTrabajoEstudio;
  modoGastoOculto: 'estandar' | 'supervivencia';
  tasaDescuentoRealPct: number;
  benchmarksPrepa: BenchmarksPrepaMap;
  satelitesPrepaMap: SatelitesPrepaMap;
  mediasMercadoPorRegion: Record<RegionClave, MediaMercadoRegionItem>;
  metricasMercadoPorRegion: Record<RegionClave, MetricaMercadoRegionalItem>;
  benchContextual: BenchmarkSateliteItem;
  sateliteActual: SateliteCulturaRow | null;
  obtenerSateliteRegion: (reg: RegionClave) => SateliteCulturaRow | null;
  tieneMuestraCelda: (reg: RegionClave, sx: CodigoGenero) => boolean;
  filasPrediccionesCarrera: PrediccionRoiRow[];
  benchmarksSatPorRegSexo: Record<string, BenchmarkSateliteItem>;
  perfilEdadAnuiesCarrera: PerfilEdadAnuiesRow[];
  costoOculto: CostoOcultoCarreraRow | null;
  statsMercado: ResumenMercadoRegion | null;
}

export function calcularContextoFichaCarrera(params: ParamsContextoFichaCarrera) {
  const {
    cve_carrera, carreraInfo, metaPipeline, ventanas, regionActiva, modoGenero, codigoSexo,
    semestresDefaultCarrera, semestresROI, colegiaturaMensualROI, costoTitulacionROI,
    nivelTrabajoEstudio, modoGastoOculto, tasaDescuentoRealPct, benchmarksPrepa,
    satelitesPrepaMap, mediasMercadoPorRegion, metricasMercadoPorRegion, benchContextual,
    sateliteActual, obtenerSateliteRegion, tieneMuestraCelda, filasPrediccionesCarrera,
    benchmarksSatPorRegSexo, perfilEdadAnuiesCarrera, costoOculto, statsMercado
  } = params;

  const nombreEjecutivoCarrera =
    carreraInfo.nombre_ejecutivo || formatearNombreCarreraEjecutivo(cve_carrera, carreraInfo.nombre_carrera);
  const tieneSubtituloOficial = nombreEjecutivoCarrera !== carreraInfo.nombre_carrera;

  const esVistaRegional = regionActiva !== 'nacional';
  const regionCortoUI = regionActiva === 'nacional' ? 'Nacional' : REGIONES_META[regionActiva].corto;
  const mediaMercadoActiva = mediasMercadoPorRegion[regionActiva] || mediasMercadoPorRegion.nacional;
  const prepaActivaReg = benchmarksPrepa[regionActiva] || benchmarksPrepa.nacional;

  const satPrepaActivo =
    satelitesPrepaMap[regionActiva]?.[codigoSexo] ||
    satelitesPrepaMap[regionActiva]?.[0] ||
    satelitesPrepaMap.nacional?.[codigoSexo] ||
    satelitesPrepaMap.nacional?.[0] ||
    null;

  const calidadEstablePrepa = satPrepaActivo?.calidad_oit_pct ?? prepaActivaReg.calidad_oit_prepa_pct?.[codigoSexo] ?? null;
  const formalidadPrepaExacta = prepaActivaReg.formalidad_prepa_pct[codigoSexo] ?? satPrepaActivo?.formalidad_total_pct ?? PREPA_FALLBACK_EMERGENCIA.formalidad_prepa_pct;
  const formalidadContractualPrepa = prepaActivaReg.formalidad_contractual_prepa_pct?.[codigoSexo] ?? satPrepaActivo?.formalidad_contractual_pct ?? null;
  const informalidadPrepaExacta = Number(Math.max(0, 100 - formalidadPrepaExacta).toFixed(1));
  const desempleoPrepa = prepaActivaReg.desempleo_prepa_pct?.[codigoSexo] ?? prepaActivaReg.desempleo_prepa_pct?.[0] ?? null;

  const riesgoIA = numSeguro(sateliteActual?.riesgo_ia_score, 40);
  const nEncuestadosActivos = numSeguro(sateliteActual?.n_encuestados_reales, 0);
  const capex = obtenerDetalleCapEx(cve_carrera, carreraInfo.capex_mxn);

  const pContrato = numSeguro(sateliteActual?.pct_contrato, 0);
  const pAguinaldo = numSeguro(sateliteActual?.pct_aguinaldo, 0);
  const pAfore = numSeguro(sateliteActual?.pct_afore, 0);
  const pPluriempleo = numSeguro(sateliteActual?.pct_pluriempleo, 0);
  const pDesarraigo = numSeguro(sateliteActual?.pct_desarraigo, 0);
  const pHomeOffice = numSeguro(sateliteActual?.pct_home_office, 0);
  const pMedioTiempo = numSeguro(sateliteActual?.pct_medio_tiempo, 0);
  const pSindicato = numSeguro(sateliteActual?.pct_sindicato, 0);
  const pSgmm = numSeguro(sateliteActual?.pct_sgmm, 0);
  const pMicro = numSeguro(sateliteActual?.pct_micro, 0);
  const pCorp = numSeguro(sateliteActual?.pct_corp, 0);
  const pPyme = numSeguro(sateliteActual?.pct_pyme, 0);
  const pGob = numSeguro(sateliteActual?.pct_gobierno, 0);

  const filasZonaActivaSync = (() => {
    const dir = filasPrediccionesCarrera.filter(r => r.cve_ent === regionActiva && r.sexo === codigoSexo);
    if (dir.length > 0) return dir;
    if (codigoSexo === 0) {
      const comb = filasPrediccionesCarrera.filter(r => r.cve_ent === regionActiva && (r.sexo === 1 || r.sexo === 2));
      if (comb.length > 0) return comb;
    }
    const nacDir = filasPrediccionesCarrera.filter(r => r.cve_ent === 'nacional' && r.sexo === codigoSexo);
    if (nacDir.length > 0) return nacDir;
    return filasPrediccionesCarrera.filter(r => r.cve_ent === 'nacional' && (r.sexo === 1 || r.sexo === 2));
  })();
  const loteEmpSync = (() => {
    const fEmp = filasZonaActivaSync.filter(r => ventanas.aniosEmpleo.includes(r.anio) && numSeguro(r.poblacion_activa_total, 0) > 0);
    return fEmp.length > 0 ? fEmp : filasZonaActivaSync.filter(r => numSeguro(r.poblacion_activa_total, 0) > 0);
  })();
  const peaFallback = loteEmpSync.length > 0
    ? Math.round(loteEmpSync.reduce((acc, d) => acc + numSeguro(d.poblacion_activa_total, 0), 0) / loteEmpSync.length)
    : 0;
  const metricasRegActiva = metricasMercadoPorRegion[regionActiva];
  const desempleoPctSync = metricasRegActiva?.tasaDesempleo ?? mediaMercadoActiva.desempleoMedio;
  const desempleadosFallback = Math.round(peaFallback * (desempleoPctSync / 100));
  const sueldoObsSync = calcularSueldoConsolidadoCelda(filasZonaActivaSync, ventanas, 0);
  const sueldoNacSync = calcularSueldoConsolidadoCelda(
    filasPrediccionesCarrera.filter(r => r.cve_ent === 'nacional' && r.sexo === codigoSexo),
    ventanas,
    0
  );
  const sueldoFallbackSync = sueldoObsSync > 0 ? sueldoObsSync : sueldoNacSync;

  const peaTotal = statsMercado?.poblacionActiva ?? peaFallback;
  const desempleadosCount = statsMercado?.desempleadosActivos ?? desempleadosFallback;
  const ocupadosCount = Math.max(0, peaTotal - desempleadosCount);

  const sueldoParaRadar =
    statsMercado?.sueldoActivo && statsMercado.sueldoActivo > 0
      ? statsMercado.sueldoActivo
      : sueldoFallbackSync > 0
        ? sueldoFallbackSync
        : mediaMercadoActiva.sueldoLicMedio;
  const sueldoPrepaParaROI = statsMercado?.sueldoPrepaActivo || prepaActivaReg.sueldo_prepa[codigoSexo];

  const indActivo = calcularIndicadoresSatelite({
    sat: sateliteActual,
    sueldoMensual: sueldoParaRadar,
    sueldoPrepa: sueldoPrepaParaROI,
    mediaEstratoContexto: benchContextual.indice_privilegio,
    mediaNepotismoContexto: benchContextual.pct_nepotismo
  });

  const tasaFormalidadPct = sateliteActual
    ? indActivo.formalidadTotalPct
    : Number((pContrato * 0.45 + pAguinaldo * 0.30 + pAfore * 0.25).toFixed(1));
  const tasaFormalidadContractualPct = sateliteActual
    ? indActivo.formalidadContractualPct
    : Number((pContrato * 0.45 + pAguinaldo * 0.30 + pAfore * 0.25).toFixed(1));
  const rawCalidadEstAct = (Math.min(pContrato, pAfore) * 0.70 + pContrato * 0.30) * (1 - pPluriempleo / 200);
  const tasaEmpleoCalidadPct = sateliteActual
    ? indActivo.calidadOitPct
    : Number(Math.min(rawCalidadEstAct, tasaFormalidadContractualPct, tasaFormalidadPct).toFixed(1));
  const tasaInformalidadPct = Number(Math.max(0, 100 - tasaFormalidadPct).toFixed(1));

  const mediaFormalidadCtx = Number(
    (benchContextual.pct_formalidad_inegi ?? (benchContextual.pct_contrato * 0.45 + benchContextual.pct_aguinaldo * 0.30 + benchContextual.pct_afore * 0.25)).toFixed(1)
  );
  const rawMediaCalEst = (Math.min(benchContextual.pct_contrato, benchContextual.pct_afore) * 0.70 + benchContextual.pct_contrato * 0.30) * (1 - benchContextual.pct_pluriempleo / 200);
  const mediaCalidadContexto = Number(Math.min(rawMediaCalEst, mediaFormalidadCtx).toFixed(1));
  const diffCalidadVsMediaLic = Number((tasaEmpleoCalidadPct - mediaCalidadContexto).toFixed(1));
  const diffCalidadVsPrepa = calidadEstablePrepa !== null ? Number((tasaEmpleoCalidadPct - calidadEstablePrepa).toFixed(1)) : null;
  const diffInformalidadVsPrepa = informalidadPrepaExacta !== null ? Number((tasaInformalidadPct - informalidadPrepaExacta).toFixed(1)) : null;

  const countFormalidadTotal = Math.round(ocupadosCount * (tasaFormalidadPct / 100));
  const countInformal = Math.max(0, ocupadosCount - countFormalidadTotal);

  const premioVsPrepaActivo =
    statsMercado?.premioVsPrepaPct ??
    (sueldoPrepaParaROI > 0 ? Number((((sueldoParaRadar - sueldoPrepaParaROI) / sueldoPrepaParaROI) * 100).toFixed(1)) : 0);

  const satRaw = metricasRegActiva?.saturacion ?? statsMercado?.saturacion ?? 100;
  const saturacionSegura = satRaw > 5 ? satRaw : 100;
  const desempleoSeguro = metricasRegActiva?.tasaDesempleo ?? statsMercado?.tasaDesempleo ?? mediaMercadoActiva.desempleoMedio;
  const tendenciaSegura = metricasRegActiva?.tendenciaCodigo ?? statsMercado?.tendenciaCodigo ?? 'estable';
  const cambioRealActivo = metricasRegActiva?.cambioRealPct ?? 0;
  const diffDesempleoVsPrepa = desempleoPrepa !== null ? Number((desempleoSeguro - desempleoPrepa).toFixed(1)) : null;

  const social = calcularMetricasSocialesContextual({
    indicePrivilegioRaw: sateliteActual?.indice_privilegio,
    pctNepotismoRaw: sateliteActual?.pct_nepotismo,
    scoreMovilidad: indActivo.meritocraciaPct,
    nEfectivoKish: sateliteActual?.n_efectivo_kish,
    mediaEstratoContexto: benchContextual.indice_privilegio,
    mediaNepotismoContexto: benchContextual.pct_nepotismo
  });

  const evalScoreActual = calcularScoreDataROIUniversal({
    Prima_vs_Prepa_Pct: premioVsPrepaActivo,
    Desempleo_Abierto_Pct: Number(desempleoSeguro.toFixed(1)),
    Saturacion_ANUIES_Pct: Math.round(saturacionSegura),
    Empleo_Calidad_OIT_Pct: tasaEmpleoCalidadPct,
    Formalidad_Total_Pct: tasaFormalidadPct,
    Meritocracia_Pct: social.scoreMovilidad,
    Blindaje_IA_Pct: 100 - riesgoIA,
    Cambio_Real_PostPandemia_Pct: cambioRealActivo,
    Tendencia_Codigo: tendenciaSegura,
    Empleo_Unico_Pct: Number(Math.max(0, 100 - pPluriempleo).toFixed(1)),
    Arraigo_Local_Pct: Number(Math.max(0, 100 - pDesarraigo).toFixed(1))
  });

  const scoreEnteroActual = Math.round(evalScoreActual.score);
  const semaforoScoreActual = obtenerSemaforoScoreDataROI(evalScoreActual.score);

  const costosRoi = metaPipeline.costos_roi;
  const costoOcultoCalc = costoOculto ? calcularCostoOcultoROI(costoOculto, modoGastoOculto) : null;
  const costoOperativoROI = costoOcultoCalc ? costoOcultoCalc.montoActivo : capex.costoEquipo;
  const nivelCostoOculto: 1 | 2 | 3 =
    costoOculto && costoOcultoCalc
      ? costoOculto.indice_carga_oculta >= 61
        ? 3
        : costoOculto.indice_carga_oculta <= 25 && costoOcultoCalc.montoActivo <= 35000
          ? 1
          : 2
      : capex.nivel;

  const diagnosticoEjecutivo = generarDiagnosticoEjecutivoV2({
    cve_carrera,
    sueldoActivo: sueldoParaRadar,
    sueldoPrepaActivo: sueldoPrepaParaROI,
    sueldoLicMediaReg: mediaMercadoActiva.sueldoLicMedio,
    premioVsPrepaPct: premioVsPrepaActivo,
    tasaDesempleo: desempleoSeguro,
    desempleoMediaReg: mediaMercadoActiva.desempleoMedio,
    saturacion: saturacionSegura,
    riesgoIA,
    tasaFormalidadPct,
    tasaFormalidadContractualPct,
    tasaInformalidadPct,
    tasaEmpleoCalidadPct,
    mediaCalidadContexto,
    calidadPrepa: calidadEstablePrepa,
    estrato: social.estrato,
    nepotismo: social.nepotismo,
    pSindicato,
    pSgmm,
    pMicro,
    pPyme,
    pCorp,
    pGob,
    pDesarraigo,
    pPluriempleo,
    pHomeOffice,
    nivelCapEx: nivelCostoOculto,
    costoCapEx: costoOperativoROI,
    benchContextual
  });

  const canastaCompletaUrbana =
    metaPipeline.canasta_completa_urbana && Number(metaPipeline.canasta_completa_urbana) > 0
      ? Number(metaPipeline.canasta_completa_urbana)
      : null;
  const canastasCarrera = canastaCompletaUrbana
    ? Number((sueldoParaRadar / canastaCompletaUrbana).toFixed(1))
    : null;
  const canastasPrepa = canastaCompletaUrbana
    ? Number((sueldoPrepaParaROI / canastaCompletaUrbana).toFixed(1))
    : null;

  const buscarPerfilEdad = (regTarget: RegionClave, sxTarget: CodigoGenero) =>
    perfilEdadAnuiesCarrera.find(r => normalizarRegion(r.region) === regTarget && Number(r.sexo ?? 0) === sxTarget) || null;

  const perfilEdadExacto = buscarPerfilEdad(regionActiva, codigoSexo);
  const perfilEdadReg0 = buscarPerfilEdad(regionActiva, 0);
  const perfilEdadNacSx = buscarPerfilEdad('nacional', codigoSexo);
  const perfilEdadNac0 = buscarPerfilEdad('nacional', 0);

  const perfilEdadUI = perfilEdadExacto || perfilEdadReg0 || perfilEdadNacSx || perfilEdadNac0;
  const edadUsaRespaldoNacional = Boolean(
    regionActiva !== 'nacional' && !perfilEdadExacto && !perfilEdadReg0 && (perfilEdadNacSx || perfilEdadNac0)
  );

  const embudoAnuiesRegion = construirEmbudoAnuiesRegion(perfilEdadExacto, perfilEdadReg0);

  const sueldoJovenCarrera = perfilEdadUI?.sueldo_joven_22_29 ?? null;
  const sueldoConsolidado30_40 = perfilEdadUI?.sueldo_consolidado_30_40 ?? null;
  const sueldoSenior41Mas = perfilEdadUI?.sueldo_senior_41_mas ?? null;
  const sueldoP25Carrera = perfilEdadUI?.sueldo_p25_mensual ?? null;
  const sueldoP50Carrera = perfilEdadUI?.sueldo_p50_mediana ?? null;
  const sueldoP75Carrera = perfilEdadUI?.sueldo_p75_mensual ?? null;
  const sueldoPrepaJoven = prepaActivaReg.sueldo_prepa_joven?.[codigoSexo] || sueldoPrepaParaROI;
  const sueldoPrepa30Mas = prepaActivaReg.sueldo_prepa_30_mas?.[codigoSexo] || sueldoPrepaParaROI;

  const costoAcademicoSemestral = colegiaturaMensualROI * 6;
  const costoColegiaturaTotal = costoAcademicoSemestral * semestresROI;
  const mesesEstudioTotales = semestresROI * 6;
  const bonoAnualROI = (sueldoParaRadar - sueldoPrepaParaROI) * 12;

  const baseParamsRoiUnificado = {
    sueldoCarrera: sueldoParaRadar,
    sueldoPrepa: sueldoPrepaParaROI,
    costoEquipo: costoOperativoROI,
    nivelTrabajoEstudio,
    tasaDesempleoPct: desempleoSeguro,
    tasaDescuentoRealAnual: tasaDescuentoRealPct / 100,
    factorSalarioJoven: perfilEdadUI?.factor_salario_joven ?? 1.0,
    sueldoCarreraJoven: sueldoJovenCarrera,
    sueldoPrepaJoven,
    sueldoCarreraConsolidado30Mas: sueldoConsolidado30_40,
    sueldoCarreraSenior41Mas: sueldoSenior41Mas,
    sueldoPrepa30Mas
  };

  const analisisFinanciero30A = calcularAnalisisFinancieroAvanzadoROI({
    ...baseParamsRoiUnificado,
    colegiaturaMensual: colegiaturaMensualROI,
    semestres: semestresROI,
    costoTitulacion: costoTitulacionROI
  });

  const inversionDirectaBolsillo = analisisFinanciero30A.inversionDirectaBolsillo;
  const costoOportunidadNeto = analisisFinanciero30A.costoOportunidadNeto;
  const costoOportunidadSinTrabajo = Math.round(analisisFinanciero30A.sueldoPrepaCostoOportunidad * mesesEstudioTotales);
  const ahorroOportunidadTrabajo = Math.max(0, costoOportunidadSinTrabajo - costoOportunidadNeto);
  const inversionEconomicaTotalMincer = analisisFinanciero30A.inversionEconomicaTotal;
  const aniosRetornoBolsillo = analisisFinanciero30A.recuperacionBolsillo;
  const aniosRetornoEconomicoMincer = analisisFinanciero30A.recuperacionEconomica;
  const gananciaNeta10Anios = analisisFinanciero30A.balanceBolsillo10Anios;
  const gananciaNeta10AniosMincer = analisisFinanciero30A.balanceEconomico10Anios;

  const escenarioArqPublica = calcularAnalisisFinancieroAvanzadoROI({
    ...baseParamsRoiUnificado,
    colegiaturaMensual: costosRoi.publica.colegiatura_mensual,
    semestres: semestresDefaultCarrera,
    costoTitulacion: costosRoi.publica.titulacion
  });
  const escenarioArqPrivMedia = calcularAnalisisFinancieroAvanzadoROI({
    ...baseParamsRoiUnificado,
    colegiaturaMensual: costosRoi.privada_media.colegiatura_mensual,
    semestres: semestresDefaultCarrera,
    costoTitulacion: costosRoi.privada_media.titulacion
  });
  const escenarioArqPrivElite = calcularAnalisisFinancieroAvanzadoROI({
    ...baseParamsRoiUnificado,
    colegiaturaMensual: costosRoi.privada_elite.colegiatura_mensual,
    semestres: semestresDefaultCarrera,
    costoTitulacion: costosRoi.privada_elite.titulacion
  });

  const invArqPublica = escenarioArqPublica.inversionDirectaBolsillo;
  const invArqPrivMedia = escenarioArqPrivMedia.inversionDirectaBolsillo;
  const invArqPrivElite = escenarioArqPrivElite.inversionDirectaBolsillo;

  const aniosArqPublica = escenarioArqPublica.recuperacionBolsillo;
  const aniosArqPrivMedia = escenarioArqPrivMedia.recuperacionBolsillo;
  const aniosArqPrivElite = escenarioArqPrivElite.recuperacionBolsillo;

  const etiquetaColegiaturaReceta =
    colegiaturaMensualROI === 0
      ? 'Colegiatura $0/mes (Beca 100% / Gratuita)'
      : colegiaturaMensualROI <= 600
        ? `Cuota pública ${formatoMoneda(colegiaturaMensualROI)}/mes (${formatoMoneda(costoAcademicoSemestral)}/sem)`
        : `Colegiatura ${formatoMoneda(colegiaturaMensualROI)}/mes`;

  const etiquetaCostoOperativoCorto = costoOcultoCalc
    ? `Gasto operativo (${modoGastoOculto === 'supervivencia' ? 'Supervivencia' : 'Estándar'}) ${formatoMoneda(costoOperativoROI)}`
    : `Equipo ${formatoMoneda(costoOperativoROI)}`;
  const supuestoROICortoTexto = `${semestresROI} semestres (${(semestresROI / 2).toFixed(1)} años) · ${etiquetaColegiaturaReceta} · Titulación ${formatoMoneda(costoTitulacionROI)} · ${etiquetaCostoOperativoCorto}`;

  const semaforoROI = resolverSemaforoROI({
    recuperacionBolsillo: aniosRetornoBolsillo,
    recuperacionEconomica: aniosRetornoEconomicoMincer,
    balanceEconomico10Anios: gananciaNeta10AniosMincer,
    vpn30Anios: analisisFinanciero30A.vpn30Anios,
    paybackDescontado: analisisFinanciero30A.paybackDescontado
  });

  const pilaresMedios = mediaMercadoActiva.pilaresMedios;
  const datosPilaresLollipop: PilarLollipopItem[] = [...PILARES_DATAROI_DEF]
    .sort((a, b) => b.pesoPct - a.pesoPct)
    .map(p => {
      const valCar = Math.max(0, Math.min(100, Math.round(evalScoreActual.pilares[p.key])));
      const valMed = Math.max(0, Math.min(100, Math.round(pilaresMedios?.[p.key] ?? 55)));
      const nombreCorto = p.key === 'blindajeFuturo' ? 'Protección IA' : p.corto;
      return {
        key: p.key,
        label: p.label,
        nombreCorto,
        pesoPct: p.pesoPct,
        Carrera: valCar,
        'Media Contextual': valMed,
        diff: valCar - valMed
      };
    });

  const desglose6PilaresScore = [...PILARES_DATAROI_DEF]
    .sort((a, b) => b.pesoPct - a.pesoPct)
    .map(p => {
      const nombreCorto = p.key === 'blindajeFuturo' ? 'Protección IA' : p.corto;
      return {
        label: `${nombreCorto} (${p.pesoPct}%)`,
        val: evalScoreActual.pilares[p.key]
      };
    });

  const pAcademiaOtros = Math.max(0, Number((100 - (pCorp + pPyme + pMicro + pGob)).toFixed(1)));
  const listaEmpleadores: EmpleadorItemUI[] = [
    { id: 'pyme' as const, name: 'Pyme (empresas y planteles de 6–100 emp.)', value: pPyme },
    { id: 'micro' as const, name: 'Microempresa y práctica independiente', value: pMicro },
    { id: 'corp' as const, name: 'Gran corporativo y transnacional', value: pCorp },
    { id: 'gob' as const, name: 'Administración pública y gobierno', value: pGob },
    ...(pAcademiaOtros > 0.5 ? [{ id: 'acad' as const, name: 'Otros sectores / tamaño no especificado', value: pAcademiaOtros }] : [])
  ]
    .sort((a, b) => b.value - a.value)
    .map((item) => ({
      ...item,
      estilo: ESTILO_EMPLEADOR_POR_ID[item.id]
    }));

  const listaPrestaciones: PrestacionItemUI[] = [
    { nombre: 'Contrato escrito estable', valor: pContrato, mediaCtx: benchContextual.pct_contrato, prepaVal: satPrepaActivo?.pct_contrato ?? null },
    { nombre: 'Aguinaldo de ley', valor: pAguinaldo, mediaCtx: benchContextual.pct_aguinaldo, prepaVal: satPrepaActivo?.pct_aguinaldo ?? null },
    { nombre: 'Fondo de retiro (AFORE)', valor: pAfore, mediaCtx: benchContextual.pct_afore, prepaVal: satPrepaActivo?.pct_afore ?? null },
    { nombre: 'Protección materna / paterna', valor: numSeguro(sateliteActual?.pct_materno, 0), mediaCtx: benchContextual.pct_materno, prepaVal: satPrepaActivo?.pct_materno ?? null },
    { nombre: 'Afiliación sindical / gremial', valor: pSindicato, mediaCtx: benchContextual.pct_sindicato, prepaVal: satPrepaActivo?.pct_sindicato ?? null },
    { nombre: 'Seguro médico privado (SGMM)', valor: pSgmm, mediaCtx: benchContextual.pct_sgmm, prepaVal: satPrepaActivo?.pct_sgmm ?? null }
  ];

  const hrsH = numSeguro(sateliteActual?.hrs_doble_jornada_hombres, 0);
  const hrsM = numSeguro(sateliteActual?.hrs_doble_jornada_mujeres, 0);
  const hrsTotalEstandarizado = Number(((hrsH + hrsM) / 2).toFixed(1));
  const hrsHogarActiva = modoGenero === 'mujeres' ? hrsM : modoGenero === 'hombres' ? hrsH : hrsTotalEstandarizado;

  const sueldoBaseNacRef =
    statsMercado?.sueldoNacionalBase ||
    calcularSueldoConsolidadoCelda(
      filasPrediccionesCarrera.filter(r => r.cve_ent === 'nacional' && r.sexo === codigoSexo),
      ventanas,
      mediasMercadoPorRegion.nacional.sueldoLicMedio
    );

  const filasComparativaRegional = calcularComparativaRegionalCarrera({
    benchmarksPrepa,
    comparativaRegionesStats: statsMercado?.comparativaRegiones,
    tieneMuestraCelda,
    obtenerSateliteRegion,
    filasPrediccionesCarrera,
    benchmarksSatPorRegSexo,
    metricasMercadoPorRegion,
    ventanas,
    codigoSexo,
    sueldoBaseNacRef,
    pPluriempleoFallback: pPluriempleo,
    pDesarraigoFallback: pDesarraigo,
    nepotismoFallback: social.nepotismo,
    estratoFallback: social.estrato,
    riesgoIA,
    invArqPublica,
    invArqPrivMedia
  });

  const maxSueldoCarreraReg = Math.max(...filasComparativaRegional.map(r => Math.max(r.sueldoCarrera, r.sueldoPrepa)));
  const techoDinamicoSueldoRegional = Math.max(14000, Math.ceil((maxSueldoCarreraReg * 1.15) / 1000) * 1000);

  const diagSat = diagnosticarSaturacion(saturacionSegura);
  const diffHomeOffice = Number((pHomeOffice - benchContextual.pct_home_office).toFixed(1));
  const diffMedioTiempo = Number((pMedioTiempo - benchContextual.pct_medio_tiempo).toFixed(1));
  const totalHallazgos = diagnosticoEjecutivo.topPros.length + diagnosticoEjecutivo.topContras.length;
  const etiquetaGeneroActual = modoGenero === 'mujeres' ? 'Solo mujeres' : modoGenero === 'hombres' ? 'Solo hombres' : 'Total general';

  const serieReal = (() => {
    if (statsMercado?.serieAnualReal && statsMercado.serieAnualReal.length > 0) {
      return statsMercado.serieAnualReal;
    }
    const histPrepa = prepaActivaReg.historico_por_sexo[codigoSexo] || prepaActivaReg.historico_por_sexo[0] || {};
    return ventanas.aniosOrdenados.map(anio => ({
      anio,
      sueldoLic: sueldoParaRadar,
      sueldoPrepa: histPrepa[anio] ?? sueldoPrepaParaROI,
      pea: peaTotal
    }));
  })();

  const maxSliderColegiatura = Math.max(
    30000,
    Math.ceil((costosRoi.privada_elite.colegiatura_mensual * 1.5) / 1000) * 1000
  );
  const pctSliderColegiatura = Math.min(100, Math.max(0, (colegiaturaMensualROI / maxSliderColegiatura) * 100));
  const pctSliderSemestres = Math.min(100, Math.max(0, ((semestresROI - 6) / (14 - 6)) * 100));
  const pctSliderTitulacion = Math.min(100, Math.max(0, (costoTitulacionROI / 45000) * 100));

  return {
    nombreEjecutivoCarrera,
    tieneSubtituloOficial,
    esVistaRegional,
    regionCortoUI,
    mediaMercadoActiva,
    satPrepaActivo,
    calidadEstablePrepa,
    formalidadPrepaExacta,
    formalidadContractualPrepa,
    informalidadPrepaExacta,
    desempleoPrepa,
    riesgoIA,
    nEncuestadosActivos,
    capex,
    pContrato,
    pAguinaldo,
    pAfore,
    pPluriempleo,
    pDesarraigo,
    pHomeOffice,
    pMedioTiempo,
    pSindicato,
    pSgmm,
    pMicro,
    pCorp,
    pPyme,
    pGob,
    peaTotal,
    desempleadosCount,
    ocupadosCount,
    sueldoParaRadar,
    sueldoPrepaParaROI,
    tasaFormalidadPct,
    tasaFormalidadContractualPct,
    tasaEmpleoCalidadPct,
    tasaInformalidadPct,
    mediaFormalidadCtx,
    mediaCalidadContexto,
    diffCalidadVsMediaLic,
    diffCalidadVsPrepa,
    diffInformalidadVsPrepa,
    countFormalidadTotal,
    countInformal,
    premioVsPrepaActivo,
    saturacionSegura,
    desempleoSeguro,
    diffDesempleoVsPrepa,
    social,
    evalScoreActual,
    scoreEnteroActual,
    semaforoScoreActual,
    costosRoi,
    costoOcultoCalc,
    costoOperativoROI,
    diagnosticoEjecutivo,
    canastaCompletaUrbana,
    canastasCarrera,
    canastasPrepa,
    perfilEdadUI,
    edadUsaRespaldoNacional,
    embudoAnuiesRegion,
    sueldoJovenCarrera,
    sueldoConsolidado30_40,
    sueldoSenior41Mas,
    sueldoP25Carrera,
    sueldoP50Carrera,
    sueldoP75Carrera,
    sueldoPrepaJoven,
    sueldoPrepa30Mas,
    costoColegiaturaTotal,
    inversionDirectaBolsillo,
    mesesEstudioTotales,
    costoOportunidadNeto,
    costoOportunidadSinTrabajo,
    ahorroOportunidadTrabajo,
    inversionEconomicaTotalMincer,
    bonoAnualROI,
    aniosRetornoBolsillo,
    aniosRetornoEconomicoMincer,
    gananciaNeta10Anios,
    gananciaNeta10AniosMincer,
    analisisFinanciero30A,
    escenarioArqPublica,
    escenarioArqPrivMedia,
    escenarioArqPrivElite,
    invArqPublica,
    invArqPrivMedia,
    invArqPrivElite,
    aniosArqPublica,
    aniosArqPrivMedia,
    aniosArqPrivElite,
    supuestoROICortoTexto,
    semaforoROI,
    datosPilaresLollipop,
    desglose6PilaresScore,
    listaEmpleadores,
    listaPrestaciones,
    hrsHogarActiva,
    filasComparativaRegional,
    techoDinamicoSueldoRegional,
    diagSat,
    diffHomeOffice,
    diffMedioTiempo,
    totalHallazgos,
    etiquetaGeneroActual,
    serieReal,
    maxSliderColegiatura,
    pctSliderColegiatura,
    pctSliderSemestres,
    pctSliderTitulacion
  };
}

export type ContextoFichaCarrera = ReturnType<typeof calcularContextoFichaCarrera>;

export interface QuerySyncCarreraParsed {
  hasParams: boolean;
  region?: RegionClave;
  genero?: ModoGeneroEstricto;
  vinoDeDescubridor: boolean;
  uni?: TipoUniversidadROI;
  gaveta?: boolean;
  sem?: number;
  col?: number;
  tit?: number;
  trab?: NivelTrabajoEstudio;
  gasto?: 'estandar' | 'supervivencia';
  tasa?: number;
  abrirZona30A?: boolean;
  tab?: SeccionFichaId | 'todas';
}

export function parsearQueryCarrera(
  searchParams: Pick<URLSearchParams, 'get'>,
  costosRoi: MetaPipelineInfo['costos_roi'],
  semestresDefault: number
): QuerySyncCarreraParsed {
  const regionParam = searchParams.get('region');
  const generoParam = searchParams.get('genero');
  const uniParam = searchParams.get('uni');
  const semParam = searchParams.get('sem');
  const colParam = searchParams.get('col');
  const titParam = searchParams.get('tit');
  const trabParam = searchParams.get('trab');
  const gastoParam = searchParams.get('gasto');
  const tasaParam = searchParams.get('tasa');
  const tabParam = searchParams.get('tab');

  const region =
    regionParam && (REGIONES_ORDEN as readonly string[]).includes(regionParam)
      ? (regionParam as RegionClave)
      : undefined;
  const genero: ModoGeneroEstricto | undefined =
    generoParam === 'mujeres' || generoParam === 'hombres' || generoParam === 'total'
      ? generoParam
      : undefined;
  const uni: TipoUniversidadROI | undefined =
    uniParam === 'privada_media' || uniParam === 'privada_elite' || uniParam === 'personalizada' || uniParam === 'publica'
      ? uniParam
      : undefined;
  const gasto: 'estandar' | 'supervivencia' | undefined =
    gastoParam === 'supervivencia' || gastoParam === 'estandar' ? gastoParam : undefined;
  const tab: SeccionFichaId | 'todas' | undefined =
    tabParam === 'resumen-roi' ||
    tabParam === 'salario-pilares' ||
    tabParam === 'regiones-empleo' ||
    tabParam === 'prestaciones-barreras' ||
    tabParam === 'todas'
      ? tabParam
      : undefined;

  const sem = semParam && Number(semParam) >= 6 && Number(semParam) <= 14 ? Number(semParam) : semestresDefault;
  const baseUni = uni || 'publica';
  const cfgUni = baseUni !== 'personalizada' ? costosRoi[baseUni] : costosRoi.publica;
  const col = colParam !== null && colParam !== '' && Number(colParam) >= 0 ? Number(colParam) : cfgUni.colegiatura_mensual;
  const tit = titParam !== null && titParam !== '' && Number(titParam) >= 0 ? Number(titParam) : cfgUni.titulacion;
  const trab: NivelTrabajoEstudio = trabParam === '0.5' ? 0.5 : trabParam === '1' ? 1 : 0;

  const tasaNum = tasaParam !== null && tasaParam !== '' ? Number(tasaParam) : NaN;
  const tasa =
    Number.isFinite(tasaNum) && tasaNum >= 2.0 && tasaNum <= 8.0
      ? Number(tasaNum.toFixed(1))
      : undefined;
  const abrirZona30A = tasa !== undefined;

  return {
    hasParams: Boolean(region || genero || uni || semParam || colParam || titParam || trabParam || gasto || tasa !== undefined || tab),
    region,
    genero,
    vinoDeDescubridor: Boolean(regionParam || generoParam),
    uni,
    gaveta: uni === 'personalizada',
    sem,
    col,
    tit,
    trab,
    gasto,
    tasa,
    abrirZona30A,
    tab
  };
}

export function obtenerMediasMercadoPorRegion(
  mediasMercadoPorRegionPorSexo: Record<number, Record<RegionClave, MediaMercadoRegionItem>> | undefined,
  codigoSexo: CodigoGenero
): Record<RegionClave, MediaMercadoRegionItem> {
  const precalc = mediasMercadoPorRegionPorSexo?.[codigoSexo];
  if (precalc) return precalc;
  const fallback = {} as Record<RegionClave, MediaMercadoRegionItem>;
  REGIONES_ORDEN.forEach(reg => {
    fallback[reg] = {
      sueldoLicMedio: 15500,
      desempleoMedio: 3.5,
      saturacionMedia: 100,
      meritocraciaMedia: 58,
      futuroMedia: 60,
      pilaresMedios: {
        retornoSalarial: 55,
        empleabilidad: 62,
        calidadOIT: 62,
        meritocracia: 58,
        blindajeFuturo: 60,
        estabilidadVida: 74
      }
    };
  });
  return fallback;
}

export function resolverSatelitesCarrera(
  satelitesCarrera: SateliteCulturaRow[],
  regionActiva: RegionClave,
  codigoSexo: CodigoGenero
) {
  const existeCelda = (reg: RegionClave, sx: CodigoGenero) => {
    const fila = satelitesCarrera.find(
      s => normalizarRegion(s.region) === reg && Number(s.sexo ?? 0) === sx
    );
    return esCeldaSateliteValida(fila, reg, sx);
  };

  const buscarFilaExactaORespaldo = (regTarget: RegionClave, sxTarget: CodigoGenero): SateliteCulturaRow | null => {
    return (
      satelitesCarrera.find(s => normalizarRegion(s.region) === regTarget && Number(s.sexo ?? 0) === sxTarget) ||
      satelitesCarrera.find(s => normalizarRegion(s.region) === regTarget && Number(s.sexo ?? 0) === 0) ||
      satelitesCarrera.find(s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === sxTarget) ||
      satelitesCarrera.find(s => normalizarRegion(s.region) === 'nacional' && Number(s.sexo ?? 0) === 0) ||
      satelitesCarrera[0] ||
      null
    );
  };

  return {
    sateliteActual: buscarFilaExactaORespaldo(regionActiva, codigoSexo),
    obtenerSateliteRegion: (reg: RegionClave) => buscarFilaExactaORespaldo(reg, codigoSexo),
    tieneMuestraCelda: existeCelda,
    carreraCertificadaNacional: existeCelda('nacional', 0)
  };
}

export function construirUrlRetornoDescubridor(
  regionActiva: RegionClave,
  modoGenero: ModoGeneroEstricto,
  guardadoRaw: string | null
): string {
  try {
    if (guardadoRaw) {
      const parsed = JSON.parse(guardadoRaw) as { modoEvaluacion?: string; activos?: string[]; sueldoMinimo?: number };
      const paramsRet = new URLSearchParams();
      paramsRet.set('region', regionActiva);
      paramsRet.set('genero', modoGenero);
      if (parsed.modoEvaluacion === 'afinidad' && Array.isArray(parsed.activos) && parsed.activos.length > 0) {
        paramsRet.set('modo', 'afinidad');
        if (parsed.sueldoMinimo) paramsRet.set('sueldo', String(parsed.sueldoMinimo));
        paramsRet.set('prio', parsed.activos.join(','));
      } else {
        paramsRet.set('modo', 'calificacion');
      }
      return `/descubrir?${paramsRet.toString().replace(/%2C/gi, ',')}`;
    }
  } catch {
    // Fallback a ruta limpia
  }
  return `/descubrir?region=${regionActiva}&genero=${modoGenero}`;
}

