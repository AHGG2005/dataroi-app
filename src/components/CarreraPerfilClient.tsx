"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { descargarReporteCarreraPDF } from '@/lib/pdfReportGenerator';
import {
  descargarLibroExcelXLSX,
  descargarCSVEstilizado,
  calcularScoreDataROIUniversal,
  obtenerSemaforoScoreDataROI,
  formatearNombreCarreraEjecutivo,
  leerEstadoDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  PILARES_DATAROI_DEF,
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC,
  ValorCeldaExcel,
  EstiloCeldaExcel
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  MACRO_REGIONES_5,
  REGIONES_META,
  EVENTO_DATOS_ACTUALIZADOS,
  PREPA_FALLBACK_EMERGENCIA,
  CodigoGenero,
  RegionClave,
  DimCarreraRow,
  BenchmarkPrepaRow,
  SatelitePrepaRow,
  MetaPipelineInfo,
  VentanasTemporales,
  construirBenchmarksPrepaMap,
  construirSatelitesPrepaMap,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  calcularIndicadoresSatelite,
  calcularAnalisisFinancieroAvanzadoROI,
  calcularCostoOcultoROI,
  obtenerCapExDinamico,
  esCeldaSateliteValida,
  normalizarRegion,
  padCve,
  numSeguro
} from '@/lib/dataroiEngine';
import type {
  BenchmarkSateliteItem,
  CarreraDetallePayload,
  MediaMercadoRegionItem,
  RangosDinamicosSatelites,
  LugaresRankingCarreraCell
} from '@/lib/dataroiServerData';

const BENCHMARK_VACIO: BenchmarkSateliteItem = {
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
import GraficaPredictiva, {
  ResumenMercadoRegion,
  SueldoRegionalItem,
  ModoGeneroEstricto
} from '@/components/GraficaPredictiva';
import MicroAyuda from '@/components/MicroAyuda';
import {
  ArrowLeft, ArrowRight, Building2, ShieldAlert, ShieldCheck,
  Scale, Award, AlertCircle,
  MapPin, CheckCircle2, Compass, Users, Home, Clock, Lock,
  Calculator, ThumbsUp, AlertTriangle, Share2, Download, Printer, Check,
  FileSpreadsheet, SlidersHorizontal, Briefcase, Landmark, GraduationCap, Crown, ChevronDown, TrendingUp,
  Wallet, Cpu, Layers, Info
} from 'lucide-react';

type TipoUniversidadROI = 'publica' | 'privada_media' | 'privada_elite' | 'personalizada';
type NivelTrabajoEstudio = 0 | 0.5 | 1;
type SegmentoCalidadHover = 'calidad' | 'basico' | 'informal' | null;
type ModoReferenciaPrestaciones = 'licenciatura' | 'preparatoria';
type SeccionFichaId = 'resumen-roi' | 'salario-pilares' | 'regiones-empleo' | 'prestaciones-barreras';
type TabCostosOcultos = 'necesitar' | 'reparto';

const COLORES_SLOTS_VERSUS = [
  { hex: '#2563EB', btnClass: 'bg-blue-600 text-white border-blue-600 shadow-xs' },
  { hex: '#BE185D', btnClass: 'bg-pink-700 text-white border-pink-700 shadow-xs' },
  { hex: '#C2410C', btnClass: 'bg-orange-700 text-white border-orange-700 shadow-xs' }
];

const PALETA_EMPLEADORES_ACCESIBLE = [
  { hex: '#1D4ED8', barClass: 'bg-blue-700', dotClass: 'bg-blue-700', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  { hex: '#0F766E', barClass: 'bg-teal-700', dotClass: 'bg-teal-700', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  { hex: '#B45309', barClass: 'bg-amber-700', dotClass: 'bg-amber-700', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200' },
  { hex: '#475569', barClass: 'bg-slate-600', dotClass: 'bg-slate-600', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
  { hex: '#94A3B8', barClass: 'bg-slate-400', dotClass: 'bg-slate-400', badgeClass: 'bg-slate-50 text-slate-700 border-slate-200' }
];

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

const formatoMonedaCorta = (valor: number) => {
  const abs = Math.abs(valor || 0);
  if (abs >= 1_000_000) return `$${(valor / 1_000_000).toFixed(2)}M`;
  if (abs >= 1000) return `$${(valor / 1000).toFixed(1)}k`;
  return `$${Math.round(valor || 0)}`;
};

function splitListaPipe(texto?: string | null): string[] {
  return String(texto || '')
    .split('|')
    .map(item => item.trim())
    .filter(Boolean);
}

function splitParrafos(texto?: string | null): string[] {
  return String(texto || '')
    .split(/\r?\n\s*\r?\n/)
    .map(p => p.trim())
    .filter(Boolean);
}

function formatearAniosROI(anios: number | null): string {
  if (anios === null) return 'Sin retorno positivo frente a Prepa';
  if (anios === 1) return '1 año';
  return `${anios} años`;
}

function obtenerSectorDominanteCorto(sat: any): string {
  const sectores = [
    { label: 'PYME', val: numSeguro(sat?.pct_pyme, 0) },
    { label: 'Independiente / Micro', val: numSeguro(sat?.pct_micro, 0) },
    { label: 'Gran Corporativo', val: numSeguro(sat?.pct_corp, 0) },
    { label: 'Gobierno', val: numSeguro(sat?.pct_gobierno, 0) }
  ].sort((a, b) => b.val - a.val);
  return `${sectores[0].val.toFixed(1)}% ${sectores[0].label}`;
}

function obtenerDetalleCapEx(cve: string, capexMxn?: number | null) {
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
    badgeDark: 'text-emerald-200 bg-emerald-500/25 border-emerald-400/50 shadow-2xs',
    detalle:
      pref4 === '1014' || pref4 === '0531' || pref4 === '0532'
        ? 'Se cursa con equipo de cómputo estándar de ofimática, software analítico ligero y bibliografía académica.'
        : 'Se cursa con equipo de cómputo estándar de ofimática y bibliografía académica.'
  };
}

function diagnosticarSaturacion(sat: number) {
  if (sat <= 85) return { texto: 'Alta Demanda (Baja saturación)', claseDark: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45' };
  if (sat <= 110) return { texto: 'Mercado Equilibrado', claseDark: 'bg-blue-500/25 text-blue-200 border-blue-400/45' };
  if (sat <= 135) return { texto: 'Mercado Competido', claseDark: 'bg-amber-500/25 text-amber-200 border-amber-400/45' };
  return { texto: 'Alta Saturación de Egresados', claseDark: 'bg-rose-500/25 text-rose-200 border-rose-400/45' };
}

function calcularMetricasSocialesContextual({
  indicePrivilegioRaw,
  pctNepotismoRaw,
  scoreMovilidad,
  nEfectivoKish,
  mediaEstratoContexto,
  mediaNepotismoContexto
}: {
  indicePrivilegioRaw: any;
  pctNepotismoRaw: any;
  scoreMovilidad: number;
  nEfectivoKish: any;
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
    nombre: 'Ascensor Meritocrático',
    desc: 'Menor nepotismo y mayor apertura socioeconómica que el promedio regional fuera de la banda de error muestral.',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };

  if (enBandaEst || enBandaNep) {
    cuadrante = {
      nombre: 'Perfil Intermedio (En Transición)',
      desc: `Dentro del margen de tolerancia muestral (±${tolEst.toFixed(2)} estrato, ±${tolNep.toFixed(1)}% contactos).`,
      badge: 'bg-slate-100 text-slate-700 border-slate-300'
    };
  } else if (esBajoNepotismo && esAltoEstrato) {
    cuadrante = {
      nombre: 'Élite Competitiva',
      desc: 'Se ingresa por mérito académico (bajo nepotismo), con concentración de estrato superior a la media regional.',
      badge: 'bg-blue-50 text-blue-700 border-blue-200'
    };
  } else if (!esBajoNepotismo && !esAltoEstrato) {
    cuadrante = {
      nombre: 'Red Gremial / Familiar',
      desc: 'Alta apertura a estratos populares de la región, pero el ingreso depende fuertemente de contactos o sindicatos.',
      badge: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  } else if (!esBajoNepotismo && esAltoEstrato) {
    cuadrante = {
      nombre: 'Cúpula de Contactos',
      desc: 'Concentración de estrato alto local combinada con fuerte contratación por redes familiares.',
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

function generarDiagnosticoEjecutivoV2(params: {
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
    pros.push({ score: 25 + Math.abs(diffSueldoLicPct) * 1.5, texto: `Sueldo competitivo: supera en +${diffSueldoLicPct}% al promedio universitario regional (+${premioVsPrepaPct}% vs. Prepa).` });
  } else if (premioVsPrepaPct >= 12.0) {
    pros.push({ score: 15 + premioVsPrepaPct * 0.5, texto: `Prima salarial positiva sobre bachillerato (+${premioVsPrepaPct}%, equivalente a +${formatoMoneda(bonoMensual)}/mes adicionales).` });
  } else {
    contras.push({ score: 35 + (20 - premioVsPrepaPct) * 1.8, texto: `Baja prima salarial frente a Preparatoria (${premioVsPrepaPct >= 0 ? `+${premioVsPrepaPct}%` : `${premioVsPrepaPct}%`}, diferencia de ${formatoMoneda(bonoMensual)}/mes).` });
  }

  if (diffSueldoLicPct < 0 && premioVsPrepaPct >= 12.0) {
    contras.push({ score: 14 + Math.abs(diffSueldoLicPct) * 1.2, texto: `Remuneración por debajo del promedio de otras licenciaturas en la región (${diffSueldoLicPct}% vs. Media Lic.).` });
  }

  if (tasaDesempleo <= desempleoMediaReg) {
    pros.push({ score: 20 + (desempleoMediaReg + 0.5 - tasaDesempleo) * 8, texto: `Rápida absorción laboral: tasa de desempleo abierto baja (${tasaDesempleo.toFixed(1)}% vs. ${desempleoMediaReg.toFixed(1)}% regional).` });
  } else {
    contras.push({ score: 20 + (tasaDesempleo - desempleoMediaReg) * 9, texto: `Fricción de colocación: tasa de desempleo abierto del ${tasaDesempleo.toFixed(1)}% en la PEA activa (media ${desempleoMediaReg.toFixed(1)}%).` });
  }

  // Saturación evaluada estrictamente vs. 100% (alineada a diagnosticarSaturacion)
  if (saturacion <= 95) {
    pros.push({ score: 18 + (100 - saturacion) * 0.6, texto: `Demanda favorable de egresados (${saturacion.toFixed(0)}% de índice de saturación ANUIES, sin sobreoferta).` });
  } else if (saturacion > 110) {
    contras.push({ score: 18 + (saturacion - 100) * 0.45, texto: `Alta competencia de egresados: índice de saturación del ${saturacion.toFixed(0)}% frente a las plazas disponibles.` });
  }

  const diffPriv = Number((estrato - benchContextual.indice_privilegio).toFixed(2));
  if (diffPriv < -0.15) {
    pros.push({ score: 18 + Math.abs(diffPriv) * 65, texto: `Apertura socioeconómica: accesible a estudiantes de estratos medios y populares (estrato ${estrato.toFixed(2)}/4).` });
  } else if (diffPriv > 0.15) {
    contras.push({ score: 16 + diffPriv * 65, texto: `Concentración socioeconómica: predominan egresados ocupados de estrato superior al promedio regional (${estrato.toFixed(2)}/4, +${diffPriv} vs. media).` });
  }

  // Nepotismo: exige <= 38% absoluto además de <= media regional para felicitar meritocracia
  const diffNep = Number((nepotismo - benchContextual.pct_nepotismo).toFixed(1));
  if (nepotismo <= 38.0 && nepotismo <= benchContextual.pct_nepotismo) {
    pros.push({ score: 18 + Math.abs(diffNep) * 2.5, texto: `Ingreso meritocrático: baja dependencia de redes familiares (${nepotismo.toFixed(1)}% vs. ${benchContextual.pct_nepotismo}% regional).` });
  } else if (nepotismo > 40.0 || nepotismo > benchContextual.pct_nepotismo + 1.0) {
    contras.push({ score: 17 + Math.max(1, Math.max(diffNep, nepotismo - 38)) * 1.8, texto: `Barrera de contactos: el ${nepotismo.toFixed(1)}% del acceso laboral depende de redes familiares o conocidos.` });
  }

  // Umbral único de Riesgo IA: <= 40% (Blindaje >= 60%)
  if (riesgoIA <= 40) {
    pros.push({ score: 20 + (45 - riesgoIA) * 1.1, texto: `Blindaje humano sólido (${100 - riesgoIA}% de resiliencia frente al reemplazo por Inteligencia Artificial).` });
  } else {
    contras.push({ score: 18 + (riesgoIA - 39) * 1.1, texto: `Exposición alta frente a la IA en México (${riesgoIA}/100 en el índice de riesgo, sobre todo en puestos de entrada o de oficina).` });
  }

  const diffCalidad = Number((tasaEmpleoCalidadPct - mediaCalidadContexto).toFixed(1));
  const notaPrepaCalidad = calidadPrepa !== null
    ? `, salto de ${tasaEmpleoCalidadPct - calidadPrepa >= 0 ? '+' : ''}${(tasaEmpleoCalidadPct - calidadPrepa).toFixed(1)} pts vs. Prepa (${calidadPrepa}%)`
    : '';
  const formalidadMediaReg = benchContextual.pct_formalidad_inegi || 73.0;
  if (diffCalidad >= 1.5 && tasaInformalidadPct < 36.0) {
    pros.push({ score: 20 + diffCalidad * 2.0, texto: `Sólida cobertura de Empleo Estable con Prestaciones (${tasaEmpleoCalidadPct}% con contrato y retiro pleno${notaPrepaCalidad}).` });
    if (tasaInformalidadPct >= 22.0) {
      contras.push({ score: 9 + tasaInformalidadPct * 0.2, texto: `Informalidad residual INEGI: el ${tasaInformalidadPct}% aún ejerce fuera de la formalidad (${tasaFormalidadPct}% Formalidad Oficial INEGI).` });
    }
  } else if (tasaFormalidadPct >= formalidadMediaReg - 6.0 && tasaInformalidadPct <= 35.0) {
    pros.push({ score: 17 + (tasaFormalidadPct - 50) * 0.4, texto: `Alta Formalidad Oficial INEGI (${tasaFormalidadPct}%, ${tasaFormalidadPct >= formalidadMediaReg ? 'sobre' : 'cerca de'} la media regional, ${tasaFormalidadContractualPct}% con prestaciones patronales subordinadas).` });
    if (diffCalidad < -4.0) {
      contras.push({ score: 13 + Math.abs(diffCalidad) * 0.4, texto: `Menor empleo asalariado tradicional (${tasaEmpleoCalidadPct}% subordinado con contrato y AFORE, predomina práctica formal independiente).` });
    }
  } else {
    contras.push({ score: 19 + tasaInformalidadPct * 0.5, texto: `Incidencia de informalidad laboral (${tasaInformalidadPct}% según registro oficial INEGI, ${tasaFormalidadPct}% de formalidad total y ${tasaFormalidadContractualPct}% de cobertura subordinada).` });
  }

  // Ecosistema empleador consolidado en un único hallazgo por sector dominante (sin auto-contradicciones)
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
        ? `Predomina el ejercicio independiente y consultorio propio (${pMicro.toFixed(1)}% en microunidad, ${signo} vs. media).`
        : pref2 === '06'
          ? `Fuerte ecosistema de consultoría tecnológica, desarrollo freelance o agencia TI (${pMicro.toFixed(1)}% independiente).`
          : `Predomina la práctica independiente y microempresa (${pMicro.toFixed(1)}% de ocupados, ${signo} vs. media).`;
    pros.push({ score: 15 + pMicro * 0.35, texto: msgMicro });
  } else if (sectorLider.id === 'corp') {
    pros.push({ score: 15 + pCorp * 0.55, texto: `Inserción predominante en grandes corporativos y empresas transnacionales (${pCorp.toFixed(1)}% de los ocupados).` });
  } else if (sectorLider.id === 'gob') {
    pros.push({ score: 15 + pGob * 0.45, texto: `Fuerte absorción en sector público, docencia estatal o instituciones gubernamentales (${pGob.toFixed(1)}% de ocupados).` });
  } else {
    pros.push({ score: 14 + pPyme * 0.35, texto: `Principal absorción laboral en empresas pequeñas y medianas (${pPyme.toFixed(1)}% en sector PYME).` });
  }

  const diffSind = Number((pSindicato - benchContextual.pct_sindicato).toFixed(1));
  if (diffSind >= 0) {
    pros.push({ score: 14 + diffSind * 1.4, texto: `Respaldo gremial y sindical activo (${pSindicato.toFixed(1)}% de afiliación frente a ${benchContextual.pct_sindicato}% regional).` });
  } else {
    contras.push({ score: 11 + Math.abs(diffSind), texto: `Menor cobertura sindical o gremial (${pSindicato.toFixed(1)}% vs. ${benchContextual.pct_sindicato}% del promedio regional).` });
  }

  const diffSgmm = Number((pSgmm - benchContextual.pct_sgmm).toFixed(1));
  if (diffSgmm >= 0) {
    pros.push({ score: 13 + diffSgmm * 2.0, texto: `Cobertura superior de Seguro de Gastos Médicos Mayores (${pSgmm.toFixed(1)}% vs. ${benchContextual.pct_sgmm}% regional).` });
  } else {
    contras.push({ score: 12 + Math.abs(diffSgmm) * 1.5, texto: `Limitada prestación de Seguro Médico Privado (SGMM) (${pSgmm.toFixed(1)}% vs. ${benchContextual.pct_sgmm}% de la media regional).` });
  }

  const arraigoLocal = Number((100 - pDesarraigo).toFixed(1));
  if (pDesarraigo <= benchContextual.pct_desarraigo) {
    pros.push({ score: 13, texto: `Alto arraigo regional (${arraigoLocal}% logra ejercer su profesión sin emigrar de su estado).` });
  } else {
    contras.push({ score: 14 + pDesarraigo * 2.5, texto: `Presión de migración laboral (${pDesarraigo.toFixed(1)}% tuvo que cambiar de entidad federativa para ejercer).` });
  }

  const empleoUnico = Number((100 - pPluriempleo).toFixed(1));
  if (pPluriempleo <= benchContextual.pct_pluriempleo) {
    pros.push({ score: 12, texto: `Estabilidad de jornada única (${empleoUnico}% vive de un solo empleo sin requerir segundo trabajo).` });
  } else {
    contras.push({ score: 14 + (pPluriempleo - benchContextual.pct_pluriempleo) * 3.0, texto: `Mayor necesidad de pluriempleo (${pPluriempleo.toFixed(1)}% requiere dos o más trabajos simultáneos).` });
  }

  // Trabajo desde casa (ENOE): suprime contra cuando la media regional es < 5%
  if (pHomeOffice >= benchContextual.pct_home_office && pHomeOffice >= 3.0) {
    pros.push({ score: 12 + pHomeOffice, texto: `Mayor flexibilidad de ubicación (${pHomeOffice.toFixed(1)}% trabajando desde casa en ENOE vs. ${benchContextual.pct_home_office}% regional).` });
  } else if (benchContextual.pct_home_office >= 5.0 && pHomeOffice < benchContextual.pct_home_office) {
    contras.push({ score: 10 + Math.max(0, 8.0 - pHomeOffice), texto: `Alta exigencia de presencialidad física (${(100 - pHomeOffice).toFixed(1)}% presencial, solo ${pHomeOffice.toFixed(1)}% desde casa en ENOE).` });
  }

  if (nivelCapEx === 1) {
    pros.push({ score: 10, texto: 'Bajo costo de entrada en equipamiento: se cursa con equipo estándar de cómputo y bibliografía.' });
  } else {
    contras.push({
      score: nivelCapEx === 3 ? 13 : 9.5,
      texto: `Exige inversión ${nivelCapEx === 3 ? 'alta' : 'media'} en equipamiento (${formatoMoneda(costoCapEx)} MXN adicionales durante la formación).`
    });
  }

  return {
    topPros: pros.sort((a, b) => b.score - a.score).slice(0, 3).map(p => p.texto),
    topContras: contras.sort((a, b) => b.score - a.score).slice(0, 3).map(c => c.texto)
  };
}

function MarcadorMediaVectorial({
  leftPct,
  titulo,
  altura = 24,
  colorHex = '#0F172A'
}: {
  leftPct: number;
  titulo: string;
  altura?: number;
  colorHex?: string;
}) {
  return (
    <div
      title={titulo}
      className="absolute -top-2 z-10 -translate-x-1/2 pointer-events-none flex items-center justify-center"
      style={{ left: `${Math.max(0, Math.min(99, leftPct))}%` }}
    >
      <svg
        width="10"
        height={altura}
        viewBox={`0 0 10 ${altura}`}
        className="overflow-visible block"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        <polygon points="5,0 9.5,4.5 5,9 0.5,4.5" fill={colorHex} />
        <rect x="4" y="5" width="2" height={altura - 5} rx="1" fill={colorHex} />
      </svg>
    </div>
  );
}

function RielFriccionDivergente({
  titulo,
  subtitulo,
  ayudaTermino,
  valor,
  mediaContextual,
  mediaNacional,
  esVistaRegional,
  minEscala,
  maxEscala,
  unidad = '%'
}: {
  titulo: string;
  subtitulo: string;
  ayudaTermino?: 'desarraigo' | 'pluriempleo';
  valor: number;
  mediaContextual: number;
  mediaNacional: number;
  esVistaRegional: boolean;
  maxDesviacionEscala?: number;
  minEscala: number;
  maxEscala: number;
  unidad?: string;
}) {
  const esEscalaEstrato = unidad === 'estrato';
  const diff = Number((valor - mediaContextual).toFixed(esEscalaEstrato ? 2 : 1));
  const umbralNeutro = esEscalaEstrato ? 0.05 : 0.3;

  const minRealBase = esEscalaEstrato ? Math.min(1, minEscala) : Math.min(0, minEscala);
  const minRiel = Math.min(minRealBase, valor, mediaContextual);
  const maxRiel = Math.max(maxEscala, valor, mediaContextual);
  const spanRiel = Math.max(maxRiel - minRiel, esEscalaEstrato ? 0.5 : 5);

  const posMedia = Math.max(2, Math.min(98, ((mediaContextual - minRiel) / spanRiel) * 100));
  const posNodo = Math.max(2, Math.min(98, ((valor - minRiel) / spanRiel) * 100));
  const leftTallo = Math.min(posMedia, posNodo);
  const widthTallo = Math.abs(posNodo - posMedia);

  let colorBadge = 'bg-slate-100 text-slate-700 border border-slate-200';
  let colorTallo = 'bg-slate-500/70';
  let colorNodo = 'bg-slate-600 ring-slate-200';

  if (Math.abs(diff) >= umbralNeutro) {
    if (diff < 0) {
      colorBadge = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
      colorTallo = 'bg-gradient-to-r from-emerald-700/85 to-emerald-600/70';
      colorNodo = 'bg-emerald-700 ring-emerald-700/20';
    } else {
      colorBadge = 'bg-amber-50 text-amber-800 border border-amber-200';
      colorTallo = 'bg-gradient-to-r from-amber-500/70 to-amber-700/85';
      colorNodo = 'bg-amber-700 ring-amber-700/25';
    }
  }

  const sufijoDiff = esEscalaEstrato ? ' pts' : unidad;
  const textoValor = esEscalaEstrato ? `${valor.toFixed(2)} / 4` : `${valor.toFixed(1)}${unidad}`;
  const textoMin = esEscalaEstrato ? `${minRiel.toFixed(1)}` : `${Math.round(minRiel)}${unidad}`;
  const textoMediaCtx = esEscalaEstrato ? `${mediaContextual.toFixed(2)}` : `${mediaContextual}${unidad}`;
  const textoMediaNac = esEscalaEstrato ? `${mediaNacional.toFixed(2)}` : `${mediaNacional}${unidad}`;
  const textoMax = esEscalaEstrato ? `${maxRiel.toFixed(1)}` : `${Math.round(maxRiel)}${unidad}`;

  return (
    <div className="py-2.5 border-b border-slate-100 last:border-b-0 group">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 mb-1.5">
        <div className="min-w-0 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700 transition-colors">
            {titulo}
          </span>
          {ayudaTermino && <MicroAyuda termino={ayudaTermino} />}
          <span className="text-[11px] text-slate-600 hidden sm:inline">{subtitulo}</span>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${colorBadge}`}>
            {diff > 0 ? `+${diff}${sufijoDiff}` : `${diff}${sufijoDiff}`} vs. Media
          </span>
          <span className="text-sm font-black text-slate-900 min-w-[4rem] text-right">
            {textoValor}
          </span>
        </div>
      </div>

      <div className="relative h-6 flex items-center my-0.5">
        <div className="w-full h-2.5 rounded-full relative overflow-hidden border border-slate-200/80 bg-slate-100">
          <div
            className="absolute top-0 bottom-0 left-0 bg-emerald-500/12"
            style={{ width: `${posMedia}%` }}
          />
          <div
            className="absolute top-0 bottom-0 right-0 bg-amber-500/12"
            style={{ left: `${posMedia}%`, width: `${100 - posMedia}%` }}
          />
          <div
            className={`absolute top-0 bottom-0 rounded-full transition-all duration-500 ${colorTallo}`}
            style={{ left: `${leftTallo}%`, width: `${Math.max(1.5, widthTallo)}%` }}
          />
        </div>

        <div
          title={`Media de referencia dinámica: ${textoMediaCtx}`}
          className="absolute -top-0.5 -bottom-0.5 z-10 -translate-x-1/2 pointer-events-none flex items-center justify-center"
          style={{ left: `${posMedia}%` }}
        >
          <svg width="4" height="20" viewBox="0 0 4 20" shapeRendering="geometricPrecision" aria-hidden="true">
            <rect x="1" y="0" width="2" height="20" rx="1" fill="#0F172A" />
          </svg>
        </div>

        <div
          title={`Esta carrera: ${textoValor}`}
          className={`absolute w-4 h-4 rounded-full border-2 border-white ring-4 shadow-sm z-20 -translate-x-1/2 transition-all duration-500 ${colorNodo}`}
          style={{ left: `${posNodo}%` }}
        />
      </div>

      <div className="flex flex-wrap justify-between gap-1 text-[11px] text-slate-600 font-medium">
        <span className="text-emerald-700 font-bold">{'←'} Menor barrera ({textoMin})</span>
        <span className="text-slate-700 font-semibold">
          {esVistaRegional
            ? `Marca = Media Región (${textoMediaCtx} · Nac ${textoMediaNac})`
            : `Marca = Media Nacional (${textoMediaNac})`}
        </span>
        <span className="text-amber-800 font-bold">Mayor fricción ({textoMax}) {'→'}</span>
      </div>
    </div>
  );
}

interface FilaComparativaRegionalUI {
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

function CarreraQuerySync({
  costosRoi,
  semestresDefault,
  onSyncFromQuery
}: {
  costosRoi: MetaPipelineInfo['costos_roi'];
  semestresDefault: number;
  onSyncFromQuery: (vals: {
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
  }) => void;
}) {
  const searchParams = useSearchParams();
  const appliedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = searchParams.toString();
    if (appliedRef.current === key) return;
    appliedRef.current = key;

    const regionParam = searchParams.get('region');
    const generoParam = searchParams.get('genero');
    const uniParam = searchParams.get('uni');
    const semParam = searchParams.get('sem');
    const colParam = searchParams.get('col');
    const titParam = searchParams.get('tit');
    const trabParam = searchParams.get('trab');
    const gastoParam = searchParams.get('gasto');

    const regionVal =
      regionParam && (REGIONES_ORDEN as readonly string[]).includes(regionParam)
        ? (regionParam as RegionClave)
        : undefined;
    const generoVal: ModoGeneroEstricto | undefined =
      generoParam === 'mujeres' || generoParam === 'hombres' || generoParam === 'total'
        ? generoParam
        : undefined;
    const uniVal: TipoUniversidadROI | undefined =
      uniParam === 'privada_media' || uniParam === 'privada_elite' || uniParam === 'personalizada' || uniParam === 'publica'
        ? uniParam
        : undefined;
    const gastoVal: 'estandar' | 'supervivencia' | undefined =
      gastoParam === 'supervivencia' || gastoParam === 'estandar' ? gastoParam : undefined;

    const semNum = semParam && Number(semParam) >= 6 && Number(semParam) <= 14 ? Number(semParam) : semestresDefault;
    const baseUni = uniVal || 'publica';
    const cfgUni = baseUni !== 'personalizada' ? costosRoi[baseUni] : costosRoi.publica;
    const colNum = colParam !== null && colParam !== '' && Number(colParam) >= 0 ? Number(colParam) : cfgUni.colegiatura_mensual;
    const titNum = titParam !== null && titParam !== '' && Number(titParam) >= 0 ? Number(titParam) : cfgUni.titulacion;
    const trabVal: NivelTrabajoEstudio = trabParam === '0.5' ? 0.5 : trabParam === '1' ? 1 : 0;

    if (regionVal || generoVal || uniVal || semParam || colParam || titParam || trabParam || gastoVal) {
      onSyncFromQuery({
        region: regionVal,
        genero: generoVal,
        vinoDeDescubridor: Boolean(regionParam || generoParam),
        uni: uniVal,
        gaveta: uniVal === 'personalizada',
        sem: semNum,
        col: colNum,
        tit: titNum,
        trab: trabVal,
        gasto: gastoVal
      });
    }
  }, [searchParams, costosRoi, semestresDefault, onSyncFromQuery]);

  return null;
}

export default function CarreraPerfilClient({ initialData }: { initialData: CarreraDetallePayload }) {
  const [payloadData, setPayloadData] = useState<CarreraDetallePayload>(initialData);
  const cve_carrera = padCve(payloadData.carreraInfo.cve_carrera);
  const metaPipeline = payloadData.metaPipeline;
  const carreraInfo: DimCarreraRow = payloadData.carreraInfo;
  const prepaRows: BenchmarkPrepaRow[] = payloadData.prepaRows;
  const satPrepaRows: SatelitePrepaRow[] = payloadData.satPrepaRows;
  const ventanas: VentanasTemporales = payloadData.ventanas;
  const satelitesCarrera = payloadData.satelitesCarrera;
  const filasPrediccionesCarrera = payloadData.prediccionesCarrera;
  const benchmarksSatPorRegSexo = payloadData.benchmarksSatPorRegSexo;
  const mediasMercadoPorRegionPorSexo = payloadData.mediasMercadoPorRegionPorSexo;
  const rangosDinamicosSatelites: RangosDinamicosSatelites = payloadData.rangosDinamicosSatelites;
  const lugaresRankingPorRegSexo: Record<string, LugaresRankingCarreraCell> = payloadData.lugaresRankingPorRegSexo;
  const perfilEdadAnuiesCarrera = payloadData.perfilEdadAnuiesCarrera || [];
  const costoOculto = payloadData.costoOculto || null;

  const semestresDefaultCarrera = carreraInfo.semestres_default || (cve_carrera === '091100' ? 12 : 9);

  const [vinoDeDescubridor, setVinoDeDescubridor] = useState<boolean>(false);
  const [regionActiva, setRegionActiva] = useState<RegionClave>('nacional');
  const [modoGenero, setModoGenero] = useState<ModoGeneroEstricto>('total');
  const [metricaRegionalVista, setMetricaRegionalVista] = useState<'sueldo' | 'formalidad'>('sueldo');
  const [segmentoCalidadHover, setSegmentoCalidadHover] = useState<SegmentoCalidadHover>(null);
  const [refPrestaciones, setRefPrestaciones] = useState<ModoReferenciaPrestaciones>('licenciatura');

  const [tipoUniROI, setTipoUniROI] = useState<TipoUniversidadROI>('publica');
  const [gavetaROIAbierta, setGavetaROIAbierta] = useState<boolean>(false);
  const [analisisAvanzadoAbierto, setAnalisisAvanzadoAbierto] = useState<boolean>(false);
  const [tasaDescuentoRealPct, setTasaDescuentoRealPct] = useState<number>(4.5);
  const [semestresROI, setSemestresROI] = useState<number>(semestresDefaultCarrera);
  const [colegiaturaMensualROI, setColegiaturaMensualROI] = useState<number>(
    metaPipeline.costos_roi.publica.colegiatura_mensual
  );
  const [costoTitulacionROI, setCostoTitulacionROI] = useState<number>(
    metaPipeline.costos_roi.publica.titulacion
  );
  const [nivelTrabajoEstudio, setNivelTrabajoEstudio] = useState<NivelTrabajoEstudio>(0);
  const [modoGastoOculto, setModoGastoOculto] = useState<'estandar' | 'supervivencia'>('estandar');
  const [tabCostosOcultos, setTabCostosOcultos] = useState<TabCostosOcultos>('necesitar');

  const [urlRetornoDescubridor, setUrlRetornoDescubridor] = useState<string>('/descubrir?region=nacional&genero=total');
  const [cvesVersus, setCvesVersus] = useState<string[]>([]);
  const [enlaceCopiado, setEnlaceCopiado] = useState<boolean>(false);
  const [menuExportarAbierto, setMenuExportarAbierto] = useState<boolean>(false);
  const menuExportarRef = useRef<HTMLDivElement | null>(null);
  const [statsMercado, setStatsMercado] = useState<ResumenMercadoRegion | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [tabMovil, setTabMovil] = useState<SeccionFichaId | 'todas'>('resumen-roi');
  const [esEscritorio, setEsEscritorio] = useState(true);
  const [enImpresion, setEnImpresion] = useState(false);
  const prevCvePropRef = useRef<string>(padCve(initialData.carreraInfo.cve_carrera));

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const actualizarBp = () => setEsEscritorio(mq.matches);
    actualizarBp();
    mq.addEventListener('change', actualizarBp);

    const onBeforePrint = () => setEnImpresion(true);
    const onAfterPrint = () => setEnImpresion(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      mq.removeEventListener('change', actualizarBp);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  useEffect(() => {
    const nextCve = padCve(initialData.carreraInfo.cve_carrera);
    setPayloadData(initialData);
    if (prevCvePropRef.current !== nextCve) {
      prevCvePropRef.current = nextCve;
      setStatsMercado(null);
      setTipoUniROI('publica');
      setGavetaROIAbierta(false);
      setSemestresROI(initialData.carreraInfo.semestres_default || (nextCve === '091100' ? 12 : 9));
      setColegiaturaMensualROI(initialData.metaPipeline.costos_roi.publica.colegiatura_mensual);
      setCostoTitulacionROI(initialData.metaPipeline.costos_roi.publica.titulacion);
      setModoGastoOculto('estandar');
    }
  }, [initialData]);

  const handleSyncFromQuery = useCallback((vals: {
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
  }) => {
    if (vals.region) setRegionActiva(vals.region);
    if (vals.genero) setModoGenero(vals.genero);
    if (vals.vinoDeDescubridor) setVinoDeDescubridor(true);
    if (vals.uni) setTipoUniROI(vals.uni);
    if (typeof vals.gaveta === 'boolean') setGavetaROIAbierta(vals.gaveta);
    if (typeof vals.sem === 'number') setSemestresROI(vals.sem);
    if (typeof vals.col === 'number') setColegiaturaMensualROI(vals.col);
    if (typeof vals.tit === 'number') setCostoTitulacionROI(vals.tit);
    if (typeof vals.trab === 'number') setNivelTrabajoEstudio(vals.trab);
    if (vals.gasto) setModoGastoOculto(vals.gasto);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (document.referrer && document.referrer.includes('/descubrir')) {
      setVinoDeDescubridor(true);
    }
    const syncVersus = () => {
      const nueva = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
      setCvesVersus(prev => (prev.join(',') === nueva.join(',') ? prev : nueva));
    };
    const onDataUpdated = () => setReloadTick(t => t + 1);
    syncVersus();
    const handleOutsideExport = (e: MouseEvent) => {
      if (menuExportarRef.current && !menuExportarRef.current.contains(e.target as Node)) {
        setMenuExportarAbierto(false);
      }
    };
    window.addEventListener(EVENTO_VERSUS_SYNC, syncVersus);
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    document.addEventListener('mousedown', handleOutsideExport);
    return () => {
      window.removeEventListener(EVENTO_VERSUS_SYNC, syncVersus);
      window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
      document.removeEventListener('mousedown', handleOutsideExport);
    };
  }, []);

  useEffect(() => {
    if (reloadTick <= 0) return;
    let cancelado = false;
    setStatsMercado(null);
    async function recargarTrasIngesta() {
      try {
        const res = await fetch(`/api/datos/carrera/${encodeURIComponent(cve_carrera)}?v=${reloadTick}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        const fresh: CarreraDetallePayload = await res.json();
        if (!cancelado && fresh?.carreraInfo) {
          setPayloadData(fresh);
        }
      } catch {
        // Mantener estado actual si falla recarga en segundo plano
      }
    }
    recargarTrasIngesta();
    return () => {
      cancelado = true;
    };
  }, [reloadTick, cve_carrera]);

  const handleToggleCompararActual = () => {
    const nuevaLista = toggleCarreraComparadorGlobal(cve_carrera);
    setCvesVersus(nuevaLista);
  };

  const seleccionarTipoUni = (nuevoTipo: TipoUniversidadROI) => {
    setTipoUniROI(nuevoTipo);
    const cfg = metaPipeline.costos_roi;
    if (nuevoTipo === 'publica') {
      setColegiaturaMensualROI(cfg.publica.colegiatura_mensual);
      setCostoTitulacionROI(cfg.publica.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else if (nuevoTipo === 'privada_media') {
      setColegiaturaMensualROI(cfg.privada_media.colegiatura_mensual);
      setCostoTitulacionROI(cfg.privada_media.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else if (nuevoTipo === 'privada_elite') {
      setColegiaturaMensualROI(cfg.privada_elite.colegiatura_mensual);
      setCostoTitulacionROI(cfg.privada_elite.titulacion);
      setSemestresROI(semestresDefaultCarrera);
      setGavetaROIAbierta(false);
    } else {
      setGavetaROIAbierta(true);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('region', regionActiva);
      url.searchParams.set('genero', modoGenero);
      url.searchParams.set('uni', tipoUniROI);
      if (tipoUniROI === 'personalizada' || gavetaROIAbierta) {
        url.searchParams.set('sem', String(semestresROI));
        url.searchParams.set('col', String(colegiaturaMensualROI));
        url.searchParams.set('tit', String(costoTitulacionROI));
        url.searchParams.set('trab', String(nivelTrabajoEstudio));
      } else {
        url.searchParams.delete('sem');
        url.searchParams.delete('col');
        url.searchParams.delete('tit');
        url.searchParams.delete('trab');
      }
      if (modoGastoOculto === 'supervivencia') {
        url.searchParams.set('gasto', 'supervivencia');
      } else {
        url.searchParams.delete('gasto');
      }
      window.history.replaceState({}, '', url.toString());
    }, 250);

    try {
      const guardadoRaw = sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR);
      if (guardadoRaw) {
        const parsed = JSON.parse(guardadoRaw);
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
        setUrlRetornoDescubridor(`/descubrir?${paramsRet.toString().replace(/%2C/gi, ',')}`);
      } else {
        setUrlRetornoDescubridor(`/descubrir?region=${regionActiva}&genero=${modoGenero}`);
      }
    } catch {
      setUrlRetornoDescubridor(`/descubrir?region=${regionActiva}&genero=${modoGenero}`);
    }

    return () => window.clearTimeout(timer);
  }, [regionActiva, modoGenero, tipoUniROI, gavetaROIAbierta, semestresROI, colegiaturaMensualROI, costoTitulacionROI, nivelTrabajoEstudio, modoGastoOculto]);

  const handleStatsChange = useCallback((nuevosStats: ResumenMercadoRegion) => {
    setStatsMercado(nuevosStats);
  }, []);

  const benchmarksPrepa = useMemo(
    () => construirBenchmarksPrepaMap(prepaRows, ventanas, satPrepaRows),
    [prepaRows, ventanas, satPrepaRows]
  );

  const satelitesPrepaMap = useMemo(
    () => construirSatelitesPrepaMap(satPrepaRows),
    [satPrepaRows]
  );

  const codigoSexo: CodigoGenero = modoGenero === 'hombres' ? 1 : modoGenero === 'mujeres' ? 2 : 0;

  const mediasMercadoPorRegion = useMemo(() => {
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
  }, [mediasMercadoPorRegionPorSexo, codigoSexo]);

  const metricasMercadoPorRegion = useMemo(() => {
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

    const mapa = {} as Record<RegionClave, {
      tasaDesempleo: number;
      saturacion: number;
      tendenciaCodigo: 'crecimiento' | 'estable' | 'ajuste' | 'volatil';
      cambioRealPct: number;
    }>;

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
  }, [filasPrediccionesCarrera, codigoSexo, ventanas]);

  const { benchContextual, benchNacionalFijo } = useMemo(() => ({
    benchContextual: benchmarksSatPorRegSexo[`${regionActiva}_${codigoSexo}`] || BENCHMARK_VACIO,
    benchNacionalFijo: benchmarksSatPorRegSexo[`nacional_${codigoSexo}`] || BENCHMARK_VACIO
  }), [benchmarksSatPorRegSexo, regionActiva, codigoSexo]);

  const {
    sateliteActual,
    obtenerSateliteRegion,
    tieneMuestraCelda,
    carreraCertificadaNacional
  } = useMemo(() => {
    const existeCelda = (reg: RegionClave, sx: CodigoGenero) => {
      const fila = satelitesCarrera.find(
        s => normalizarRegion(s.region) === reg && Number(s.sexo ?? 0) === sx
      );
      return esCeldaSateliteValida(fila, reg, sx);
    };

    const buscarFilaExactaORespaldo = (regTarget: RegionClave, sxTarget: CodigoGenero) => {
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
  }, [satelitesCarrera, regionActiva, codigoSexo]);

  useEffect(() => {
    if (satelitesCarrera.length > 0 && modoGenero !== 'total') {
      const sx: CodigoGenero = modoGenero === 'hombres' ? 1 : 2;
      if (!tieneMuestraCelda(regionActiva, sx)) {
        setModoGenero('total');
      }
    }
  }, [regionActiva, modoGenero, satelitesCarrera, tieneMuestraCelda]);

  if (!carreraCertificadaNacional) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs max-w-md">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h1 className="text-xl font-black text-slate-900 mb-2">
            Carrera sin muestra estadística certificada
          </h1>
          <p className="text-xs text-slate-500 mb-6">
            La carrera <strong>{carreraInfo.nombre_carrera} ({cve_carrera})</strong> fue excluida del catálogo auditado por no alcanzar el mínimo muestral nacional de 180 encuestados físicos en la ENOE.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al Catálogo
          </Link>
        </div>
      </div>
    );
  }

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
  const formalidadPrepaExacta = prepaActivaReg.formalidad_prepa_pct[codigoSexo] ?? satPrepaActivo?.formalidad_total_pct ?? 46.6;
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
  const tasaFormalBasicoPct = Number(Math.max(0, tasaFormalidadPct - tasaEmpleoCalidadPct).toFixed(1));
  const tasaInformalidadPct = Number(Math.max(0, 100 - tasaEmpleoCalidadPct - tasaFormalBasicoPct).toFixed(1));

  const mediaFormalidadCtx = Number(
    (benchContextual.pct_formalidad_inegi ?? (benchContextual.pct_contrato * 0.45 + benchContextual.pct_aguinaldo * 0.30 + benchContextual.pct_afore * 0.25)).toFixed(1)
  );
  const rawMediaCalEst = (Math.min(benchContextual.pct_contrato, benchContextual.pct_afore) * 0.70 + benchContextual.pct_contrato * 0.30) * (1 - benchContextual.pct_pluriempleo / 200);
  const mediaCalidadContexto = Number(Math.min(rawMediaCalEst, mediaFormalidadCtx).toFixed(1));
  const diffCalidadVsMediaLic = Number((tasaEmpleoCalidadPct - mediaCalidadContexto).toFixed(1));
  const diffCalidadVsPrepa = calidadEstablePrepa !== null ? Number((tasaEmpleoCalidadPct - calidadEstablePrepa).toFixed(1)) : null;
  const diffInformalidadVsPrepa = informalidadPrepaExacta !== null ? Number((tasaInformalidadPct - informalidadPrepaExacta).toFixed(1)) : null;

  const countCalidad = Math.round(ocupadosCount * (tasaEmpleoCalidadPct / 100));
  const countFormalBasico = Math.round(ocupadosCount * (tasaFormalBasicoPct / 100));
  const countInformal = Math.max(0, ocupadosCount - countCalidad - countFormalBasico);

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

  const embudoAnuiesRegion = (() => {
    const candidatos = [perfilEdadExacto, perfilEdadReg0].filter(Boolean);
    const conAdm = candidatos.find(r => r!.tasa_admision_pct != null) || null;
    const conTit = candidatos.find(r => r!.tasa_titulacion_pct != null) || null;
    const conPub = candidatos.find(r => r!.pct_matricula_publica != null) || null;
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
  })();

  const sueldoJovenCarrera = perfilEdadUI?.sueldo_joven_22_29 ?? null;
  const sueldoConsolidado30_40 = perfilEdadUI?.sueldo_consolidado_30_40 ?? null;
  const sueldoSenior41Mas = perfilEdadUI?.sueldo_senior_41_mas ?? null;
  const sueldoPrepaJoven = prepaActivaReg.sueldo_prepa_joven?.[codigoSexo] || sueldoPrepaParaROI;
  const sueldoPrepa30Mas = prepaActivaReg.sueldo_prepa_30_mas?.[codigoSexo] || sueldoPrepaParaROI;

  const costoAcademicoSemestral = colegiaturaMensualROI * 6;
  const costoColegiaturaTotal = costoAcademicoSemestral * semestresROI;
  const inversionDirectaBolsillo = costoColegiaturaTotal + costoTitulacionROI + costoOperativoROI;

  const mesesEstudioTotales = semestresROI * 6;
  const costoOportunidadNeto = Math.round(sueldoPrepaParaROI * mesesEstudioTotales * (1 - nivelTrabajoEstudio));
  const inversionEconomicaTotalMincer = inversionDirectaBolsillo + costoOportunidadNeto;

  const bonoAnualROI = (sueldoParaRadar - sueldoPrepaParaROI) * 12;
  const aniosRetornoBolsillo = bonoAnualROI > 0 ? Number((inversionDirectaBolsillo / bonoAnualROI).toFixed(1)) : null;
  const aniosRetornoEconomicoMincer = bonoAnualROI > 0 ? Number((inversionEconomicaTotalMincer / bonoAnualROI).toFixed(1)) : null;
  const gananciaNeta10Anios = bonoAnualROI * 10 - inversionDirectaBolsillo;
  const gananciaNeta10AniosMincer = bonoAnualROI * 10 - inversionEconomicaTotalMincer;

  const analisisFinanciero30A = calcularAnalisisFinancieroAvanzadoROI({
    sueldoCarrera: sueldoParaRadar,
    sueldoPrepa: sueldoPrepaParaROI,
    colegiaturaMensual: colegiaturaMensualROI,
    semestres: semestresROI,
    costoTitulacion: costoTitulacionROI,
    costoEquipo: costoOperativoROI,
    nivelTrabajoEstudio,
    tasaDesempleoPct: desempleoSeguro,
    tasaDescuentoRealAnual: tasaDescuentoRealPct / 100,
    factorSalarioJoven: perfilEdadUI?.factor_salario_joven ?? 1.0,
    sueldoCarreraJoven: sueldoJovenCarrera,
    sueldoPrepaJoven,
    sueldoCarreraConsolidado30Mas: sueldoConsolidado30_40 ?? sueldoParaRadar,
    sueldoCarreraSenior41Mas: sueldoSenior41Mas ?? sueldoConsolidado30_40 ?? sueldoParaRadar,
    sueldoPrepa30Mas
  });

  const invArqPublica = semestresDefaultCarrera * (costosRoi.publica.colegiatura_mensual * 6) + costosRoi.publica.titulacion + costoOperativoROI;
  const invArqPrivMedia = semestresDefaultCarrera * (costosRoi.privada_media.colegiatura_mensual * 6) + costosRoi.privada_media.titulacion + costoOperativoROI;
  const invArqPrivElite = semestresDefaultCarrera * (costosRoi.privada_elite.colegiatura_mensual * 6) + costosRoi.privada_elite.titulacion + costoOperativoROI;

  const aniosArqPublica = bonoAnualROI > 0 ? Number((invArqPublica / bonoAnualROI).toFixed(1)) : null;
  const aniosArqPrivMedia = bonoAnualROI > 0 ? Number((invArqPrivMedia / bonoAnualROI).toFixed(1)) : null;
  const aniosArqPrivElite = bonoAnualROI > 0 ? Number((invArqPrivElite / bonoAnualROI).toFixed(1)) : null;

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

  let semaforoROI = {
    etiqueta: 'Retorno Rápido (Alta viabilidad)',
    claseBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    colorBarra: 'bg-gradient-to-r from-emerald-600 to-teal-400'
  };
  if (aniosRetornoBolsillo === null) {
    semaforoROI = { etiqueta: 'Sin retorno positivo vs. Prepa', claseBadge: 'bg-rose-50 text-rose-700 border-rose-200', colorBarra: 'bg-rose-500' };
  } else if (aniosRetornoBolsillo > 14) {
    semaforoROI = { etiqueta: 'Riesgo Financiero (Sobrecosto)', claseBadge: 'bg-rose-50 text-rose-700 border-rose-200', colorBarra: 'bg-gradient-to-r from-rose-600 to-orange-500' };
  } else if (aniosRetornoBolsillo > 7.5) {
    semaforoROI = { etiqueta: 'Retorno Lento (Exige beca alta)', claseBadge: 'bg-amber-50 text-amber-800 border-amber-200', colorBarra: 'bg-gradient-to-r from-amber-500 to-yellow-400' };
  } else if (aniosRetornoBolsillo > 3.5) {
    semaforoROI = { etiqueta: 'Retorno Moderado (Plazo medio)', claseBadge: 'bg-blue-50 text-blue-700 border-blue-200', colorBarra: 'bg-gradient-to-r from-blue-600 to-indigo-500' };
  }

  // 6 Pilares 100% unificados desde calcularScoreDataROIUniversal() y mediaMercadoActiva.pilaresMedios
  const pilaresMedios = mediaMercadoActiva.pilaresMedios;
  const datosPilaresLollipop = [...PILARES_DATAROI_DEF]
    .sort((a, b) => b.pesoPct - a.pesoPct)
    .map(p => {
      const valCar = Math.max(0, Math.min(100, Math.round(evalScoreActual.pilares[p.key])));
      const valMed = Math.max(0, Math.min(100, Math.round(pilaresMedios?.[p.key] ?? 55)));
      return {
        key: p.key,
        label: p.label,
        nombreCorto: p.corto,
        pesoPct: p.pesoPct,
        Carrera: valCar,
        'Media Contextual': valMed,
        diff: valCar - valMed
      };
    });

  const desglose6PilaresScore = [...PILARES_DATAROI_DEF]
    .sort((a, b) => b.pesoPct - a.pesoPct)
    .map(p => ({
      label: `${p.corto} (${p.pesoPct}%)`,
      val: evalScoreActual.pilares[p.key]
    }));

  const pAcademiaOtros = Math.max(0, Number((100 - (pCorp + pPyme + pMicro + pGob)).toFixed(1)));

  const listaEmpleadores = [
    { id: 'pyme', name: 'PYME (Empresas y Planteles 6–100 emp.)', value: pPyme, icon: <Briefcase className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'micro', name: 'Microempresa y Práctica Independiente', value: pMicro, icon: <Compass className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'corp', name: 'Gran Corporativo y Transnacional', value: pCorp, icon: <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'gob', name: 'Administración Pública y Gobierno', value: pGob, icon: <Landmark className="w-3.5 h-3.5" aria-hidden="true" /> },
    ...(pAcademiaOtros > 0.5 ? [{ id: 'acad', name: 'Otros sectores / Tamaño no especificado', value: pAcademiaOtros, icon: <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" /> }] : [])
  ]
    .sort((a, b) => b.value - a.value)
    .map((item, idx) => ({
      ...item,
      estilo: PALETA_EMPLEADORES_ACCESIBLE[idx] || PALETA_EMPLEADORES_ACCESIBLE[4]
    }));

  const comparandoContraPrepa = refPrestaciones === 'preparatoria' && Boolean(satPrepaActivo);

  const listaPrestaciones = [
    { nombre: 'Contrato Escrito Estable', valor: pContrato, mediaCtx: benchContextual.pct_contrato, prepaVal: satPrepaActivo?.pct_contrato ?? null },
    { nombre: 'Aguinaldo de Ley', valor: pAguinaldo, mediaCtx: benchContextual.pct_aguinaldo, prepaVal: satPrepaActivo?.pct_aguinaldo ?? null },
    { nombre: 'Fondo de Retiro (AFORE)', valor: pAfore, mediaCtx: benchContextual.pct_afore, prepaVal: satPrepaActivo?.pct_afore ?? null },
    { nombre: 'Protección Materna / Paterna', valor: numSeguro(sateliteActual?.pct_materno, 0), mediaCtx: benchContextual.pct_materno, prepaVal: satPrepaActivo?.pct_materno ?? null },
    { nombre: 'Afiliación Sindical / Gremial', valor: pSindicato, mediaCtx: benchContextual.pct_sindicato, prepaVal: satPrepaActivo?.pct_sindicato ?? null },
    { nombre: 'Seguro Médico Privado (SGMM)', valor: pSgmm, mediaCtx: benchContextual.pct_sgmm, prepaVal: satPrepaActivo?.pct_sgmm ?? null }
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

  const filasComparativaRegional: FilaComparativaRegionalUI[] = MACRO_REGIONES_5.map((regKey) => {
    const prepaR = benchmarksPrepa[regKey] || benchmarksPrepa.nacional;
    const itemDesdeStats = statsMercado?.comparativaRegiones?.find((r: SueldoRegionalItem) => r.region === regKey);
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
    const pPlurR = numSeguro(satR?.pct_pluriempleo, pPluriempleo);
    const pDesaR = numSeguro(satR?.pct_desarraigo, pDesarraigo);
    const pNepR = numSeguro(satR?.pct_nepotismo, social.nepotismo);
    const pEstR = numSeguro(satR?.indice_privilegio, social.estrato);

    const benchCtxReg = benchmarksSatPorRegSexo[`${regKey}_${codigoSexo}`] || BENCHMARK_VACIO;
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

  const regionesConMuestra = filasComparativaRegional.filter(r => r.celdaDisponible);
  const maxSueldoLiderReg = regionesConMuestra.length > 0 ? Math.max(...regionesConMuestra.map(r => r.sueldoCarrera)) : -1;
  const maxFormalidadLiderReg = regionesConMuestra.length > 0 ? Math.max(...regionesConMuestra.map(r => r.formalidadPct)) : -1;

  const maxSueldoCarreraReg = Math.max(...filasComparativaRegional.map(r => Math.max(r.sueldoCarrera, r.sueldoPrepa)));
  const techoDinamicoSueldoRegional = Math.max(14000, Math.ceil((maxSueldoCarreraReg * 1.15) / 1000) * 1000);

  const diagSat = diagnosticarSaturacion(saturacionSegura);
  const diffHomeOffice = Number((pHomeOffice - benchContextual.pct_home_office).toFixed(1));
  const diffMedioTiempo = Number((pMedioTiempo - benchContextual.pct_medio_tiempo).toFixed(1));
  const totalHallazgos = diagnosticoEjecutivo.topPros.length + diagnosticoEjecutivo.topContras.length;

  const etiquetaGeneroActual = modoGenero === 'mujeres' ? 'Solo Mujeres' : modoGenero === 'hombres' ? 'Solo Hombres' : 'Total General';

  const obtenerSerieAnualConfiable = () => {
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
  };

  const compartirAnalisis = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `DataROI (${metaPipeline.etiqueta_corte}) | ${nombreEjecutivoCarrera} (${regionCortoUI})`,
          text: `Calificación DataROI ${scoreEnteroActual}/100 y radiografía salarial de ${nombreEjecutivoCarrera} en ${REGIONES_META[regionActiva].nombre}.`,
          url
        });
        return;
      } catch {
        // Fallback al portapapeles
      }
    }
    await navigator.clipboard.writeText(url);
    setEnlaceCopiado(true);
    setTimeout(() => setEnlaceCopiado(false), 2200);
  };

  const construirHojasFichaCarrera = () => {
    const lugaresActivos = lugaresRankingPorRegSexo[`${regionActiva}_${codigoSexo}`];

    const filasHoja1: ValorCeldaExcel[][] = [
      [{ v: 'Nombre de la Licenciatura Auditada', s: 'bold' }, { v: `${nombreEjecutivoCarrera} (CVE: ${cve_carrera})`, s: 'section' }, carreraInfo.nombre_carrera],
      ['Corte Oficial Activo', { v: metaPipeline.etiqueta_corte, s: 'bold' }, `Serie histórica ENOE ${ventanas.rangoTexto} (${metaPipeline.etiqueta_pesos_base})`],
      [
        { v: 'Calificación Integral DataROI (0–100)', s: 'bold' },
        { v: `${scoreEnteroActual} / 100 pts (Grado ${semaforoScoreActual.grado} · ${semaforoScoreActual.etiqueta})`, s: semaforoScoreActual.grado === 'A' ? 'winner' : semaforoScoreActual.grado === 'C' ? 'warning' : 'gold' },
        `Ponderación de 6 Pilares: Retorno ${evalScoreActual.pilares.retornoSalarial}, Empleo ${evalScoreActual.pilares.empleabilidad}, Empleo Estable ${evalScoreActual.pilares.calidadOIT}, Mérito ${evalScoreActual.pilares.meritocracia}, Futuro ${evalScoreActual.pilares.blindajeFuturo}, Estabilidad ${evalScoreActual.pilares.estabilidadVida}`
      ],
      ['Macro-Región y Perspectiva de Género', { v: `${REGIONES_META[regionActiva].nombre} (${etiquetaGeneroActual})`, s: 'bold' }, REGIONES_META[regionActiva].estados],
      ['Muestra Física Certificada INEGI', { v: `${nEncuestadosActivos.toLocaleString('es-MX')} profesionistas encuestados`, s: 'bold' }, `PEA Activa Estimada: ${peaTotal.toLocaleString('es-MX')} profesionistas (${ocupadosCount.toLocaleString('es-MX')} ocupados)`],
      [`Salario Mensual Consolidado (${metaPipeline.etiqueta_pesos_base})`, { v: `${formatoMoneda(sueldoParaRadar)} MXN / mes`, s: 'winner' }, `Media dinámica de todas las licenciaturas en esta región: ${formatoMoneda(mediaMercadoActiva.sueldoLicMedio)} / mes`],
      ['Salario Base Preparatoria Regional', { v: `${formatoMoneda(sueldoPrepaParaROI)} MXN / mes`, s: 'bold' }, 'Costo de oportunidad mensual de un egresado de bachillerato en la misma región y género'],
      ['Prima Salarial Universitaria vs. Prepa', { v: `${premioVsPrepaActivo >= 0 ? `+${premioVsPrepaActivo}%` : `${premioVsPrepaActivo}%`} sobre bachillerato`, s: premioVsPrepaActivo >= 25 ? 'winner' : 'bold' }, `Bono salarial anual extra por tener título: ${formatoMoneda(bonoAnualROI)} MXN / año`],
      ...(calidadEstablePrepa !== null ? [[
        'Salto en Calidad Laboral vs. Solo Preparatoria',
        {
          v: `Empleo Estable: ${calidadEstablePrepa}% Prepa -> ${tasaEmpleoCalidadPct}% Carrera (${diffCalidadVsPrepa !== null && diffCalidadVsPrepa >= 0 ? `+${diffCalidadVsPrepa}` : diffCalidadVsPrepa} pts)`,
          s: (diffCalidadVsPrepa !== null && diffCalidadVsPrepa >= 0 ? 'winner' : 'warning') as EstiloCeldaExcel
        },
        {
          v: `Formalidad: ${formalidadPrepaExacta}% Prepa -> ${tasaFormalidadPct}% Carrera (INEGI)${desempleoPrepa !== null ? ` · Desempleo: ${desempleoPrepa}% Prepa -> ${desempleoSeguro.toFixed(1)}% Carrera` : ''}`,
          s: undefined
        }
      ] as ValorCeldaExcel[]] : []),
      [`Tendencia Salarial Real (${ventanas.rangoTexto})`, { v: statsMercado?.tendenciaEtiqueta || 'Estable', s: 'bold' }, 'Evaluada sobre la trayectoria real deflactada con el INPC'],
      ...(!costoOculto ? [['Equipo y Materiales Estimados', { v: `${formatoMoneda(capex.costoEquipo)} MXN (${capex.etiquetaLarga})`, s: 'bold' as EstiloCeldaExcel }, capex.detalle] as ValorCeldaExcel[]] : []),
      ...(canastasCarrera !== null ? [[
        'Poder Adquisitivo en Canastas Básicas (INEGI)',
        { v: `${canastasCarrera} Canastas Básicas Urbanas (vs. ${canastasPrepa ?? 'N/D'} con Solo Prepa)`, s: 'winner' as EstiloCeldaExcel },
        `Canasta Urbana Completa vigente (${metaPipeline.etiqueta_canasta || metaPipeline.etiqueta_corte}): ${formatoMoneda(canastaCompletaUrbana || 0)} MXN/mes`
      ] as ValorCeldaExcel[]] : []),
      ...(sueldoJovenCarrera !== null ? [[
        'Curva Salarial por Edad (22–29 → 30–40 → 41+)',
        { v: `Joven 22–29: ${formatoMoneda(sueldoJovenCarrera)} → Consol. 30–40: ${sueldoConsolidado30_40 ? formatoMoneda(sueldoConsolidado30_40) : 'N/D'} → Senior 41+: ${sueldoSenior41Mas ? formatoMoneda(sueldoSenior41Mas) : 'N/D'}`, s: 'bold' as EstiloCeldaExcel },
        `Ref. Solo Prepa 22–29: ${formatoMoneda(sueldoPrepaJoven)} · Factor joven aplicado años 1–5 en VPN/TIR`
      ] as ValorCeldaExcel[]] : []),
      ...(embudoAnuiesRegion.tasaAdmision !== null || embudoAnuiesRegion.tasaTitulacion !== null ? [[
        'Embudo Universitario ANUIES (Región Activa)',
        { v: `Admisión: ${embudoAnuiesRegion.tasaAdmision != null ? `${embudoAnuiesRegion.tasaAdmision}%` : 'Sin registro'} · Titulación: ${embudoAnuiesRegion.tasaTitulacion != null ? `${embudoAnuiesRegion.tasaTitulacion}%` : 'Sin registro'}`, s: 'bold' as EstiloCeldaExcel },
        `Oferta Pública: ${embudoAnuiesRegion.pctMatriculaPublica != null ? `${embudoAnuiesRegion.pctMatriculaPublica}%` : 'Sin registro'} (Anuario Estadístico ANUIES)`
      ] as ValorCeldaExcel[]] : []),
      ...(costoOculto && costoOcultoCalc ? [[
        'Radiografía de Costos Ocultos (2026)',
        { v: `Índice ${costoOculto.indice_carga_oculta}/100 (${costoOculto.categoria_carga}) · Estándar: ${formatoMoneda(costoOcultoCalc.estMin)}–${formatoMoneda(costoOcultoCalc.estMax)}`, s: (costoOculto.indice_carga_oculta >= 70 ? 'warning' : 'bold') as EstiloCeldaExcel },
        `Modo Supervivencia: ${formatoMoneda(costoOcultoCalc.supMin)}–${formatoMoneda(costoOcultoCalc.supMax)} (-${costoOcultoCalc.ahorroPct}%)`
      ] as ValorCeldaExcel[]] : []),
      ...(costoOculto ? [[
        'Riesgo frente a IA en México',
        { v: `${riesgoIA}/100 (${costoOculto.categoria_riesgo_ia})`, s: (riesgoIA <= 40 ? 'winner' : 'warning') as EstiloCeldaExcel },
        costoOculto.justificacion_ia_mx
      ] as ValorCeldaExcel[]] : []),
      [
        'Escenario ROI 1: Universidad Pública Estándar',
        { v: aniosArqPublica !== null ? `${formatearAniosROI(aniosArqPublica)} de trabajo (Inversión: ${formatoMoneda(invArqPublica)})` : 'Sin retorno positivo vs. Prepa', s: 'winner' },
        `Supuesto: ${semestresDefaultCarrera} semestres · Cuota pública ${formatoMoneda(costosRoi.publica.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(costosRoi.publica.titulacion)} + Gasto Operativo ${formatoMoneda(costoOperativoROI)}`
      ],
      [
        'Escenario ROI 2: Universidad Privada Media',
        { v: aniosArqPrivMedia !== null ? `${formatearAniosROI(aniosArqPrivMedia)} de trabajo (Inversión: ${formatoMoneda(invArqPrivMedia)})` : 'Sin retorno positivo vs. Prepa', s: 'bold' },
        `Supuesto: ${semestresDefaultCarrera} semestres · Colegiatura ${formatoMoneda(costosRoi.privada_media.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(costosRoi.privada_media.titulacion)} + Gasto Operativo ${formatoMoneda(costoOperativoROI)}`
      ],
      [
        'Escenario ROI 3: Universidad Privada Élite',
        { v: aniosArqPrivElite !== null ? `${formatearAniosROI(aniosArqPrivElite)} de trabajo (Inversión: ${formatoMoneda(invArqPrivElite)})` : 'Sin retorno positivo vs. Prepa', s: 'bold' },
        `Supuesto: ${semestresDefaultCarrera} semestres · Colegiatura ${formatoMoneda(costosRoi.privada_elite.colegiatura_mensual)}/mes + Titulación ${formatoMoneda(costosRoi.privada_elite.titulacion)} + Gasto Operativo ${formatoMoneda(costoOperativoROI)}`
      ],
      [
        'Simulación Personalizada Activa (Bolsillo)',
        { v: `${formatearAniosROI(aniosRetornoBolsillo)} (${semaforoROI.etiqueta})`, s: 'section' },
        `${supuestoROICortoTexto} · Ganancia neta a 10 años: ${formatoMoneda(gananciaNeta10Anios)}`
      ],
      [
        'Simulación Económica Total (Con Costo de Oportunidad)',
        { v: `${formatearAniosROI(aniosRetornoEconomicoMincer)} (Inversión económica total: ${formatoMoneda(inversionEconomicaTotalMincer)})`, s: 'bold' },
        `Incluye ${formatoMoneda(costoOportunidadNeto)} MXN de sueldos de preparatoria no percibidos durante ${mesesEstudioTotales} meses de estudio (${
          nivelTrabajoEstudio === 0 ? 'Sin trabajar al estudiar' : nivelTrabajoEstudio === 0.5 ? 'Trabajando medio tiempo 50%' : 'Trabajando tiempo completo 100%'
        }) · Balance económico neto a 10 años: ${formatoMoneda(gananciaNeta10AniosMincer)}`
      ],
      [
        `Análisis Financiero Avanzado (VPN y TIR a 30 años, tasa real ${tasaDescuentoRealPct.toFixed(1)}%)`,
        {
          v: `VPN: ${formatoMoneda(analisisFinanciero30A.vpn30Anios)} · TIR: ${analisisFinanciero30A.tirAnualPct !== null ? `${analisisFinanciero30A.tirAnualPct}%` : 'N/A'}`,
          s: analisisFinanciero30A.vpn30Anios >= 0 ? 'winner' : 'warning'
        },
        `Ajustado por ocupación ${(100 - desempleoSeguro).toFixed(1)}%. Payback descontado: ${analisisFinanciero30A.paybackDescontado !== null ? formatearAniosROI(analisisFinanciero30A.paybackDescontado) : 'No recupera en 30 años'}`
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
        veredictoTxt = 'Rezago / Mayor Fricción';
      }

      return [cat, ind, { v: valCar, s: estiloValor }, valMed, valPrepa, diff, lugarReg, { v: veredictoTxt, s: estiloValor === 'bold' ? 'default' : estiloValor }, unidad];
    };

    const filasHoja2: ValorCeldaExcel[][] = [
      filaBench('1. Remuneración', 'Salario Mensual Consolidado vs. Media Lic.', sueldoParaRadar, mediaMercadoActiva.sueldoLicMedio, sueldoPrepaParaROI, 'MXN / mes', true, 800, 'Dinámico ENOE'),
      filaBench(
        '2. Calidad y Mercado',
        'Empleo Estable con Prestaciones',
        tasaEmpleoCalidadPct,
        mediaCalidadContexto,
        calidadEstablePrepa ?? 'N/D',
        '% de ocupados',
        true,
        3.0,
        lugaresActivos?.calidadOIT ?? '#1'
      ),
      filaBench(
        '2. Calidad y Mercado',
        'Formalidad Oficial INEGI',
        tasaFormalidadPct,
        mediaFormalidadCtx,
        formalidadPrepaExacta,
        '% de ocupados formales',
        true,
        3.0,
        lugaresActivos?.formalidad ?? '#1'
      ),
      filaBench(
        '2. Calidad y Mercado',
        'Cobertura Contractual Subordinada (45/30/25)',
        tasaFormalidadContractualPct,
        Number((benchContextual.pct_contrato * 0.45 + benchContextual.pct_aguinaldo * 0.30 + benchContextual.pct_afore * 0.25).toFixed(1)),
        formalidadContractualPrepa ?? 'N/D',
        '% prestaciones subordinadas',
        true,
        3.0,
        'Desglose subordinado'
      ),
      filaBench('2. Calidad y Mercado', 'Tasa de Desempleo Abierto', Number(desempleoSeguro.toFixed(1)), mediaMercadoActiva.desempleoMedio, desempleoPrepa ?? 'N/D', '% de la PEA', false, 1.2, 'Media ventana ENOE'),
      filaBench('2. Calidad y Mercado', 'Índice de Saturación ANUIES', Number(saturacionSegura.toFixed(0)), mediaMercadoActiva.saturacionMedia, 'N/A', `% (${diagSat.texto})`, false, 12, 'Balance Egresados/Plazas'),
      filaBench('3. Ecosistema Empleador', 'PYME (Empresas 6–100 empleados)', pPyme, benchContextual.pct_pyme, satPrepaActivo?.pct_pyme ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_pyme ?? '#1'),
      filaBench('3. Ecosistema Empleador', 'Microempresa y Práctica Independiente', pMicro, benchContextual.pct_micro, satPrepaActivo?.pct_micro ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_micro ?? '#1'),
      filaBench('3. Ecosistema Empleador', 'Gran Corporativo y Transnacional', pCorp, benchContextual.pct_corp, satPrepaActivo?.pct_corp ?? 'N/D', '% de ocupados', true, 3.0, lugaresActivos?.pct_corp ?? '#1'),
      filaBench('3. Ecosistema Empleador', 'Administración Pública y Gobierno', pGob, benchContextual.pct_gobierno, satPrepaActivo?.pct_gobierno ?? 'N/D', '% de ocupados', true, 4.0, lugaresActivos?.pct_gobierno ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Contrato Escrito Estable', pContrato, benchContextual.pct_contrato, satPrepaActivo?.pct_contrato ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_contrato ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Aguinaldo de Ley', pAguinaldo, benchContextual.pct_aguinaldo, satPrepaActivo?.pct_aguinaldo ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_aguinaldo ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Fondo de Retiro (AFORE)', pAfore, benchContextual.pct_afore, satPrepaActivo?.pct_afore ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_afore ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Protección Materna / Paterna', numSeguro(sateliteActual?.pct_materno, 0), benchContextual.pct_materno, satPrepaActivo?.pct_materno ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_materno ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Afiliación Sindical / Gremial', pSindicato, benchContextual.pct_sindicato, satPrepaActivo?.pct_sindicato ?? 'N/D', '% de cobertura', true, 3.0, lugaresActivos?.pct_sindicato ?? '#1'),
      filaBench('4. Escalera de Prestaciones', 'Seguro Médico Privado (SGMM)', pSgmm, benchContextual.pct_sgmm, satPrepaActivo?.pct_sgmm ?? 'N/D', '% de cobertura', true, 2.0, lugaresActivos?.pct_sgmm ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Índice de Privilegio (Estrato Origen 1–4)', social.estrato, benchContextual.indice_privilegio, satPrepaActivo?.indice_privilegio ?? 'N/D', 'Escala INEGI 1 a 4', false, 0.12, lugaresActivos?.indice_privilegio ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Ingreso por Redes Familiares (Nepotismo)', social.nepotismo, benchContextual.pct_nepotismo, satPrepaActivo?.pct_nepotismo ?? 'N/D', '% por contactos', false, 3.0, lugaresActivos?.pct_nepotismo ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Índice de Ascensor Meritocrático', social.scoreMovilidad, mediaMercadoActiva.meritocraciaMedia, 'N/A', `% (${social.cuadrante.nombre})`, true, 2.5, 'Modelo Chetty/CEEY'),
      filaBench('5. Barreras y Modalidad', 'Pluriempleo (Segundo Trabajo)', pPluriempleo, benchContextual.pct_pluriempleo, satPrepaActivo?.pct_pluriempleo ?? 'N/D', '% con 2+ empleos', false, 2.0, lugaresActivos?.pct_pluriempleo ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Migración Forzada (Desarraigo)', pDesarraigo, benchContextual.pct_desarraigo, satPrepaActivo?.pct_desarraigo ?? 'N/D', '% que emigró de estado', false, 1.5, lugaresActivos?.pct_desarraigo ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Trabajo Doméstico No Remunerado', hrsHogarActiva, benchContextual.hrs_hogar, satPrepaActivo?.hrs_hogar_activa ?? 'N/D', 'Horas / semana', false, 1.8, lugaresActivos?.hrs_hogar ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Trabajo desde casa (ENOE)', pHomeOffice, benchContextual.pct_home_office, satPrepaActivo?.pct_home_office ?? 'N/D', '% en domicilio', true, 2.0, lugaresActivos?.pct_home_office ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Jornada de Medio Tiempo (<30h)', pMedioTiempo, benchContextual.pct_medio_tiempo, satPrepaActivo?.pct_medio_tiempo ?? 'N/D', '% medio tiempo', false, 3.5, lugaresActivos?.pct_medio_tiempo ?? '#1'),
      filaBench('5. Barreras y Modalidad', 'Riesgo de Automatización IA', riesgoIA, benchContextual.riesgo_ia_score, 'N/A', '% de exposición', false, 8.0, lugaresActivos?.riesgo_ia_score ?? '#1')
    ];

    const dispRegs = filasComparativaRegional.filter(r => r.celdaDisponible);
    const maxScoreReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.scoreDataROIRegional)) : -1;
    const maxSalReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.sueldoCarrera)) : -1;
    const maxPrimaReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.premioPct)) : -999;
    const minRoiPubReg = dispRegs.length > 0 ? Math.min(...dispRegs.map(r => r.roiPublicaReg ?? 999)) : 999;
    const maxCalEstReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.calidadOitReg)) : -1;
    const maxFormReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.formalidadPct)) : -1;
    const maxDifFormReg = dispRegs.length > 0 ? Math.max(...dispRegs.map(r => r.diffFormalidadPts)) : -999;
    const minNepReg = dispRegs.length > 0 ? Math.min(...dispRegs.map(r => r.nepotismoReg)) : 999;

    const filasHoja3: ValorCeldaExcel[][] = filasComparativaRegional.map(r => {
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

    const serieReal = obtenerSerieAnualConfiable();
    const filasHoja4: ValorCeldaExcel[][] = [
      ...serieReal.map(pt => {
        const sLic = pt.sueldoLic ?? 0;
        const sPre = pt.sueldoPrepa ?? 0;
        const prima = sPre > 0 && sLic > 0 ? Number((((sLic - sPre) / sPre) * 100).toFixed(1)) : 0;
        return [
          `Corte Anual ENOE ${pt.anio}`,
          sLic > 0 ? { v: `${formatoMoneda(sLic)} / mes`, s: 'bold' as const } : 'Sin dato',
          sPre > 0 ? `${formatoMoneda(sPre)} / mes` : 'Sin dato',
          `+${formatoMoneda(sLic - sPre)}/mes (${prima >= 0 ? `+${prima}%` : `${prima}%`} vs. Prepa) · PEA: ${(pt.pea || peaTotal).toLocaleString('es-MX')}`
        ];
      }),
      ...diagnosticoEjecutivo.topPros.map((pro, idx) => [
        { v: `Fortaleza Comprobada #${idx + 1}`, s: 'winner' as const },
        'Ventaja Competitiva Auditada',
        `${regionCortoUI} (${etiquetaGeneroActual})`,
        pro
      ]),
      ...diagnosticoEjecutivo.topContras.map((con, idx) => [
        { v: `Riesgo o Fricción #${idx + 1}`, s: 'warning' as const },
        'Factor de Riesgo a Considerar',
        `${regionCortoUI} (${etiquetaGeneroActual})`,
        con
      ])
    ];

    return { filasHoja1, filasHoja2, filasHoja3, filasHoja4 };
  };

  const corteSlug = metaPipeline.etiqueta_corte.replace(/\s+/g, '_');

  const exportarFichaExcel = () => {
    const { filasHoja1, filasHoja2, filasHoja3, filasHoja4 } = construirHojasFichaCarrera();
    descargarLibroExcelXLSX(
      `DataROI_Ficha_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.xlsx`,
      [
        { nombre: '1_Ficha_Ejecutiva_y_ROI', cabeceras: ['Concepto_Ejecutivo', 'Valor_en_Esta_Carrera', 'Contexto_y_Explicacion_Metodologica'], filas: filasHoja1 },
        { nombre: '2_Benchmark_vs_Media_y_Prepa', cabeceras: ['Categoria', 'Indicador_Auditado', 'Valor_Carrera', 'Media_Contextual_Region', 'Ref_Solo_Preparatoria', 'Diferencial_vs_Media', 'Lugar_en_Region', 'Veredicto_Estadistico', 'Unidad_o_Detalle'], filas: filasHoja2 },
        { nombre: '3_Mejor_Region_para_Ejercer', cabeceras: ['Macro_Region', 'Entidades_Incluidas', 'Estatus_Muestra', 'Score_DataROI_0_100', 'Salario_Carrera_MXN', 'Salario_Prepa_MXN', 'Prima_Salarial_Pct', 'ROI_Univ_Publica', 'ROI_Univ_Privada_Media', 'Empleo_Estable_Pct', 'Formalidad_Oficial_INEGI_Pct', 'Dif_Formalidad_vs_Prepa_Pts', 'Sector_Empleador_Dominante', 'Nepotismo_Pct', 'Estrato_Origen_1_4'], filas: filasHoja3 },
        { nombre: `4_Serie_${ventanas.anioMin}_${ventanas.anioMax}_y_Hallazgos`, cabeceras: ['Periodo_o_Clasificacion', 'Salario_Licenciatura_o_Tipo', 'Base_Prepa_o_Contexto', 'Detalle_Ejecutivo_Auditado'], filas: filasHoja4 }
      ]
    );
  };

  const exportarFichaCSV = () => {
    const { filasHoja2 } = construirHojasFichaCarrera();
    descargarCSVEstilizado(
      `DataROI_Ficha_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.csv`,
      ['Categoria', 'Indicador_Auditado', 'Valor_Carrera', 'Media_Contextual_Region', 'Ref_Solo_Preparatoria', 'Diferencial_vs_Media', 'Lugar_en_Region', 'Veredicto_Estadistico', 'Unidad_o_Detalle'],
      filasHoja2
    );
  };

  const descargarPDFEjecutivoCarrera = () => {
    const serieReal = obtenerSerieAnualConfiable();

    descargarReporteCarreraPDF({
      cve_carrera,
      nombre_carrera: nombreEjecutivoCarrera,
      regionNombre: REGIONES_META[regionActiva].nombre,
      regionCorto: regionCortoUI,
      perfilEtiqueta: etiquetaGeneroActual,
      nEncuestados: nEncuestadosActivos,
      capexEtiqueta: capex.etiquetaLarga,
      riesgoIA,
      scoreDataROI: scoreEnteroActual,
      etiquetaScoreDataROI: `Grado ${semaforoScoreActual.grado} · ${semaforoScoreActual.etiqueta}`,
      rangoAniosTexto: ventanas.rangoTexto,
      etiquetaPesosBase: metaPipeline.etiqueta_pesos_base,
      sueldoActivo: sueldoParaRadar,
      sueldoPrepa: sueldoPrepaParaROI,
      premioVsPrepaPct: Math.round(premioVsPrepaActivo),
      bonoAnual: statsMercado?.gananciaAnualExtra ?? bonoAnualROI,
      tasaEmpleoCalidadPct,
      diffCalidadVsMediaLic,
      calidadOitPrepa: calidadEstablePrepa,
      diffCalidadVsPrepa,
      informalidadPrepa: informalidadPrepaExacta,
      desempleoPrepa,
      countCalidad,
      saturacionPct: saturacionSegura,
      diagSatTexto: diagSat.texto,
      peaTotal,
      tasaDesempleo: desempleoSeguro,
      desempleadosCount,
      ocupadosCount,
      tasaFormalidadPct,
      tasaFormalidadContractualPct,
      tasaFormalBasicoPct,
      tasaInformalidadPct,
      countFormalBasico,
      countInformal,
      canastasBasicas: canastasCarrera,
      sueldoJoven22_29: sueldoJovenCarrera,
      tasaAdmisionAnuies: embudoAnuiesRegion.tasaAdmision,
      tasaTitulacionAnuies: embudoAnuiesRegion.tasaTitulacion,
      costosOcultosTexto: costoOcultoCalc
        ? `${costoOculto?.categoria_carga || 'Carga'} (${costoOculto?.indice_carga_oculta}/100): Est. ${formatoMonedaCorta(costoOcultoCalc.estMin)}-${formatoMonedaCorta(costoOcultoCalc.estMax)} | Sup. ${formatoMonedaCorta(costoOcultoCalc.supMin)}-${formatoMonedaCorta(costoOcultoCalc.supMax)}`
        : null,
      tipoExposicionIA: costoOculto?.tipo_exposicion_ia ?? sateliteActual?.tipo_exposicion_ia ?? null,
      costosOcultosDetalle: costoOculto && costoOcultoCalc
        ? {
            indiceCarga: costoOculto.indice_carga_oculta,
            categoriaCarga: costoOculto.categoria_carga,
            invInicialMin: costoOculto.inversion_inicial_min_mxn,
            invInicialMax: costoOculto.inversion_inicial_max_mxn,
            gastoSemMin: costoOculto.gasto_semestral_min_mxn,
            gastoSemMax: costoOculto.gasto_semestral_max_mxn,
            totalEstMin: costoOcultoCalc.estMin,
            totalEstMax: costoOcultoCalc.estMax,
            totalSupMin: costoOcultoCalc.supMin,
            totalSupMax: costoOcultoCalc.supMax,
            ahorroPct: costoOcultoCalc.ahorroPct,
            esParaguas: costoOcultoCalc.esParaguas,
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
      inversionTotalROI: inversionDirectaBolsillo,
      aniosRetornoTexto: formatearAniosROI(aniosRetornoBolsillo),
      semaforoROI: semaforoROI.etiqueta,
      gananciaNeta10Anios,
      supuestoROICorto: `Inv. Bolsillo (${semestresROI} sem): ${formatoMoneda(inversionDirectaBolsillo)} | Neto 10a: ${formatoMoneda(gananciaNeta10Anios)}`,
      topPros: diagnosticoEjecutivo.topPros,
      topContras: diagnosticoEjecutivo.topContras,
      serieAnual: serieReal,
      tendenciaEtiqueta: statsMercado?.tendenciaEtiqueta || 'Estable',
      datosRadar: datosPilaresLollipop,
      comparativaRegional: filasComparativaRegional,
      empleadores: listaEmpleadores,
      prestaciones: listaPrestaciones.map(pr => ({
        nombre: pr.nombre,
        valor: pr.valor,
        mediaCtx: pr.mediaCtx,
        prepaVal: pr.prepaVal
      })),
      barreras: {
        cuadranteNombre: social.cuadrante.nombre,
        scoreMovilidad: social.scoreMovilidad,
        estrato: social.estrato,
        mediaEstrato: benchContextual.indice_privilegio,
        nepotismo: social.nepotismo,
        mediaNepotismo: benchContextual.pct_nepotismo,
        pluriempleo: pPluriempleo,
        mediaPluriempleo: benchContextual.pct_pluriempleo,
        desarraigo: pDesarraigo,
        mediaDesarraigo: benchContextual.pct_desarraigo,
        hrsHogar: hrsHogarActiva,
        mediaHrsHogar: benchContextual.hrs_hogar,
        homeOffice: pHomeOffice,
        mediaHomeOffice: benchContextual.pct_home_office,
        medioTiempo: pMedioTiempo,
        mediaMedioTiempo: benchContextual.pct_medio_tiempo
      },
      nombreArchivo: `DataROI_Reporte_${cve_carrera}_${regionActiva}_${modoGenero}_${corteSlug}.pdf`
    });
  };

  const rAnillo = 25;
  const circAnillo = 2 * Math.PI * rAnillo;
  const offsetAnillo = circAnillo - (Math.max(0, Math.min(100, scoreEnteroActual)) / 100) * circAnillo;

  const idxVersusActual = cvesVersus.indexOf(cve_carrera);
  const estaEnVersus = idxVersusActual !== -1;
  const topeVersus = !estaEnVersus && cvesVersus.length >= 3;
  const slotVersusEstilo = estaEnVersus ? COLORES_SLOTS_VERSUS[idxVersusActual] || COLORES_SLOTS_VERSUS[0] : null;
  const primaEntero = Math.round(premioVsPrepaActivo);

  const maxSliderColegiatura = Math.max(
    30000,
    Math.ceil((costosRoi.privada_elite.colegiatura_mensual * 1.5) / 1000) * 1000
  );
  const pctSliderColegiatura = Math.min(100, Math.max(0, (colegiaturaMensualROI / maxSliderColegiatura) * 100));
  const pctSliderSemestres = Math.min(100, Math.max(0, ((semestresROI - 6) / (14 - 6)) * 100));
  const pctSliderTitulacion = Math.min(100, Math.max(0, (costoTitulacionROI / 45000) * 100));

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-14">
      <Suspense fallback={null}>
        <CarreraQuerySync
          costosRoi={costosRoi}
          semestresDefault={semestresDefaultCarrera}
          onSyncFromQuery={handleSyncFromQuery}
        />
      </Suspense>

      {/* BARRA DE HERRAMIENTAS DEL REPORTE */}
      <nav aria-label="Acciones del reporte de carrera" className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={vinoDeDescubridor ? urlRetornoDescubridor : '/'}
            className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs md:text-sm font-black text-slate-700 hover:text-slate-900 shadow-2xs active:scale-95 transition-all"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5 text-blue-600" aria-hidden="true" />
            {vinoDeDescubridor ? 'Volver a mi Ranking' : 'Volver al Catálogo Nacional'}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={estaEnVersus}
            disabled={topeVersus}
            onClick={handleToggleCompararActual}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition-all active:scale-95 ${
              estaEnVersus && slotVersusEstilo
                ? `${slotVersusEstilo.btnClass} cursor-pointer`
                : topeVersus
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-blue-500 hover:text-blue-600 shadow-2xs cursor-pointer'
            }`}
          >
            {estaEnVersus ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>En Versus #{idxVersusActual + 1}</span>
              </>
            ) : (
              <>
                <Scale className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>+ Comparar carrera</span>
              </>
            )}
          </button>

          <button
            onClick={compartirAnalisis}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            {enlaceCopiado ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Share2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />}
            {enlaceCopiado ? 'Enlace copiado' : 'Compartir vista'}
          </button>

          {/* Menú agrupado en móvil (< 640px) */}
          <div ref={menuExportarRef} className="relative sm:hidden">
            <button
              type="button"
              aria-expanded={menuExportarAbierto}
              onClick={() => setMenuExportarAbierto(prev => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-black shadow-2xs active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Exportar
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {menuExportarAbierto && (
              <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl py-1 z-50">
                <button
                  type="button"
                  onClick={() => { setMenuExportarAbierto(false); exportarFichaExcel(); }}
                  className="w-full text-left px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  Excel (4 Hojas)
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuExportarAbierto(false); exportarFichaCSV(); }}
                  className="w-full text-left px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuExportarAbierto(false); descargarPDFEjecutivoCarrera(); }}
                  className="w-full text-left px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  Descargar PDF
                </button>
              </div>
            )}
          </div>

          {/* Botones individuales en escritorio (>= 640px) */}
          <button
            onClick={exportarFichaExcel}
            title="Descargar Libro de Excel (.xlsx) con 4 Hojas"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Excel (4 Hojas)
          </button>

          <button
            onClick={exportarFichaCSV}
            title="Descargar tabla de benchmarking en formato CSV limpio (RFC 4180)"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            CSV
          </button>

          <button
            onClick={descargarPDFEjecutivoCarrera}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            Descargar PDF
          </button>
        </div>
      </nav>

      {/* PISO 1: CINTA EJECUTIVA OSCURA */}
      <div className={`print-avoid-break bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-3xl border border-slate-800 border-t-4 ${semaforoScoreActual.topBorderClass || 'border-t-emerald-500'} shadow-lg p-6 md:p-7`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">

          <div className="lg:col-span-5 flex flex-col justify-center gap-3">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-800/95 text-slate-100 border border-slate-600/80 font-mono">
                  CVE: {cve_carrera}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-500/20 text-blue-200 border border-blue-400/40">
                  Corte {metaPipeline.etiqueta_corte}
                </span>
                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 ${
                  riesgoIA <= 40
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                    : riesgoIA <= 65
                      ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/50'
                }`}>
                  {riesgoIA <= 40 ? <ShieldCheck className="w-3 h-3" aria-hidden="true" /> : <ShieldAlert className="w-3 h-3" aria-hidden="true" />}
                  Blindaje IA: {100 - riesgoIA}% (Riesgo {riesgoIA}%)
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-snug">
                    {nombreEjecutivoCarrera}
                  </h1>

                  {tieneSubtituloOficial && (
                    <p className="text-[11px] font-medium text-slate-300 mt-1 leading-snug">
                      Catálogo CMPE INEGI: {carreraInfo.nombre_carrera}
                    </p>
                  )}
                </div>

                <div
                  role="img"
                  aria-label={`Calificación Integral DataROI en ${regionCortoUI}: ${scoreEnteroActual} de 100 puntos, Grado ${semaforoScoreActual.grado}, ${semaforoScoreActual.etiqueta}`}
                  title={`Calificación Integral DataROI en ${regionCortoUI} (${etiquetaGeneroActual}): ${scoreEnteroActual}/100`}
                  className="p-3 rounded-2xl bg-slate-800/90 border border-slate-700 ring-1 ring-white/10 flex items-center gap-3 shrink-0 shadow-md self-start"
                >
                  <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                    <svg className="w-16 h-16 -rotate-90" viewBox="0 0 62 62" aria-hidden="true">
                      <circle cx="31" cy="31" r={rAnillo} fill="rgba(15, 23, 42, 0.75)" stroke="rgba(148, 163, 184, 0.22)" strokeWidth="5.2" />
                      <circle
                        cx="31"
                        cy="31"
                        r={rAnillo}
                        fill="none"
                        stroke={semaforoScoreActual.colorHex}
                        strokeWidth="5.2"
                        strokeLinecap="round"
                        strokeDasharray={circAnillo}
                        strokeDashoffset={offsetAnillo}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                      <span className="text-xl font-black text-white tracking-tight">{scoreEnteroActual}</span>
                      <span className="text-[11px] font-bold text-slate-300">/100</span>
                    </div>
                  </div>
                  <div className="pr-1">
                    <span className="block text-[11px] font-black uppercase tracking-wider text-slate-300 leading-none">
                      Score DataROI
                    </span>
                    <span
                      className="block text-xs font-black mt-1 leading-none"
                      style={{ color: semaforoScoreActual.grado === 'A' ? '#34D399' : semaforoScoreActual.grado === 'B' ? '#FBBF24' : '#FB7185' }}
                    >
                      {semaforoScoreActual.etiqueta}
                    </span>
                    <span className="block text-[11px] font-bold text-slate-200 mt-1 leading-none">
                      Grado {semaforoScoreActual.grado} · {regionCortoUI}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">

            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Salario Mensual Consolidado
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl xl:text-3xl font-black text-white">
                    {statsMercado ? formatoMoneda(statsMercado.sueldoActivo) : formatoMoneda(sueldoParaRadar)}
                  </span>
                  <span className="text-xs font-bold text-slate-400">/mes</span>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">vs. Prepa ({formatoMonedaCorta(sueldoPrepaParaROI)}):</span>
                  <span className={`font-black px-2 py-0.5 rounded-md border ${
                    primaEntero >= 0
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                  }`}>
                    {primaEntero >= 0 ? `+${primaEntero}%` : `${primaEntero}%`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Bono anual: <strong className="text-emerald-300 font-bold">
                    {bonoAnualROI >= 0 ? `+${formatoMoneda(bonoAnualROI)}/año` : `${formatoMoneda(bonoAnualROI)}/año`}
                  </strong>
                </p>
                {canastasCarrera !== null && (
                  <div className="pt-1.5 border-t border-slate-700/60 flex items-start justify-between gap-1.5 text-[11px] text-slate-200 leading-snug">
                    <span>
                      Cubre <strong className="text-white font-black">{canastasCarrera} Canastas Básicas Urbanas</strong>
                      {canastasPrepa !== null ? ` (vs. ${canastasPrepa} con Solo Prepa)` : ''}
                    </span>
                    <MicroAyuda termino="canasta_basica" tone="dark" />
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Empleo Estable con Prestaciones
                </span>
                <span className="text-2xl xl:text-3xl font-black text-sky-400">
                  {Math.round(tasaEmpleoCalidadPct)}%
                </span>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs space-y-1.5">
                {diffCalidadVsPrepa !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">vs. Prepa ({Math.round(calidadEstablePrepa!)}%):</span>
                    <span className={`font-black px-2 py-0.5 rounded-md border text-[11px] ${
                      diffCalidadVsPrepa >= 0
                        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                        : 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                    }`}>
                      {diffCalidadVsPrepa >= 0 ? `+${diffCalidadVsPrepa}` : diffCalidadVsPrepa} pts
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">vs. Media Lic.:</span>
                  <strong className={diffCalidadVsMediaLic >= 0 ? 'text-sky-300 font-black' : 'text-amber-300 font-black'}>
                    {diffCalidadVsMediaLic >= 0 ? `+${diffCalidadVsMediaLic}` : diffCalidadVsMediaLic} pts
                  </strong>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/85 border border-slate-700/90 ring-1 ring-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5 mb-1">
                  Índice de Saturación
                  <MicroAyuda termino="saturacion" tone="dark" />
                </span>
                <span className="text-2xl xl:text-3xl font-black text-white block">
                  {`${saturacionSegura.toFixed(0)}%`}
                </span>
                <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md border ${diagSat.claseDark}`}>
                  {diagSat.texto}
                </span>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-700/80 text-xs flex items-center justify-between">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  PEA Activa:
                  <MicroAyuda termino="pea" tone="dark" />
                </span>
                <strong className="font-black text-white">{peaTotal.toLocaleString('es-MX')}</strong>
              </div>
            </div>

          </div>

        </div>
      </div>

      {/* BARRA DE CONTROL REGIONAL Y DE GÉNERO */}
      <div className="no-print bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selector de Macro-Región">
          <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 mr-1">
            <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" /> Macro-Región:
          </span>
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {REGIONES_ORDEN.map((reg) => {
              const activa = regionActiva === reg;
              const habilitada = tieneMuestraCelda(reg, codigoSexo);
              const labelReg = reg === 'nacional' ? 'Nacional' : REGIONES_META[reg].corto;
              return (
                <button
                  key={reg}
                  disabled={!habilitada}
                  aria-pressed={activa}
                  onClick={() => habilitada && setRegionActiva(reg)}
                  title={!habilitada ? `Muestra INEGI insuficiente en ${labelReg} para este perfil` : REGIONES_META[reg].nombre}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 inline-flex items-center gap-1 ${
                    !habilitada
                      ? 'text-slate-400 opacity-50 cursor-not-allowed'
                      : activa
                        ? 'bg-blue-600 text-white shadow-xs cursor-pointer'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 cursor-pointer'
                  }`}
                >
                  {!habilitada && <Lock className="w-3 h-3" aria-hidden="true" />}
                  {labelReg}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
          {nEncuestadosActivos > 0 && (
            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/70 inline-flex items-center gap-1.5">
              Muestra INEGI: <strong className="text-slate-900 font-black">{nEncuestadosActivos.toLocaleString('es-MX')} encuestados</strong>
            </span>
          )}

          <div className="flex items-center gap-2" role="group" aria-label="Selector de Perspectiva de Género">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" /> Perfil:
            </span>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              {([
                { id: 'total' as ModoGeneroEstricto, sx: 0 as CodigoGenero, label: 'Total General' },
                { id: 'mujeres' as ModoGeneroEstricto, sx: 2 as CodigoGenero, label: 'Solo Mujeres' },
                { id: 'hombres' as ModoGeneroEstricto, sx: 1 as CodigoGenero, label: 'Solo Hombres' }
              ]).map((op) => {
                const act = modoGenero === op.id;
                const disp = tieneMuestraCelda(regionActiva, op.sx);
                return (
                  <button
                    key={op.id}
                    disabled={!disp}
                    aria-pressed={act}
                    onClick={() => disp && setModoGenero(op.id)}
                    title={!disp ? `Muestra INEGI insuficiente para ${op.label} en ${regionCortoUI}` : op.label}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 inline-flex items-center gap-1 ${
                      !disp
                        ? 'text-slate-400 opacity-50 cursor-not-allowed'
                        : act
                          ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 cursor-pointer'
                    }`}
                  >
                    {!disp && <Lock className="w-3 h-3" aria-hidden="true" />}
                    {op.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ÍNDICE PEGAJOSO / PESTAÑAS MÓVILES DE 4 SECCIONES */}
      <nav
        aria-label="Secciones de la ficha técnica"
        style={{ top: 'var(--dataroi-nav-h, 0px)' }}
        className="no-print sticky z-30 transition-[top] duration-200 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-1 shadow-xs"
      >
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap">
          {([
            { id: 'resumen-roi' as SeccionFichaId, label: 'Resumen y ROI' },
            { id: 'salario-pilares' as SeccionFichaId, label: 'Salario y Pilares' },
            { id: 'regiones-empleo' as SeccionFichaId, label: 'Regiones y Empleo' },
            { id: 'prestaciones-barreras' as SeccionFichaId, label: 'Prestaciones y Barreras' }
          ]).map((sec) => {
            const activaMovil = tabMovil === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  if (esEscritorio) {
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } else {
                    setTabMovil(sec.id);
                  }
                }}
                aria-pressed={!esEscritorio ? activaMovil : undefined}
                className={`shrink-0 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  !esEscritorio && activaMovil
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 md:bg-transparent text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {sec.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setTabMovil(prev => (prev === 'todas' ? 'resumen-roi' : 'todas'))}
            aria-pressed={tabMovil === 'todas'}
            className={`md:hidden shrink-0 ml-auto px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-colors cursor-pointer ${
              tabMovil === 'todas'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tabMovil === 'todas' ? 'Pestañas' : 'Ver todo'}
          </button>
        </div>
      </nav>

      {/* SECCIÓN 1: SÍNTESIS EJECUTIVA V2 + SIMULADOR DE ROI */}
      <section
        id="resumen-roi"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'resumen-roi' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        <div className="lg:col-span-7 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Scale className="w-5 h-5 text-blue-600" aria-hidden="true" />
                  Lo bueno y lo difícil de esta carrera
                </h2>
                <p className="text-xs text-slate-500">
                  Resumen comparado contra el promedio de otras licenciaturas en esta región y perfil.
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                {totalHallazgos} Hallazgos Clave
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-xl p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 mb-2.5">
                  <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Fortalezas Comprobadas
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  {diagnosticoEjecutivo.topPros.map((pro, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" aria-hidden="true" />
                      <span className="font-medium">{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5 mb-2.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  Riesgos y Fricciones a Considerar
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  {diagnosticoEjecutivo.topContras.map((contra, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true" />
                      <span className="font-medium">{contra}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] mb-2">
              <span className="font-black uppercase tracking-wider text-slate-600">
                Desglose de la Calificación Integral DataROI ({scoreEnteroActual}/100)
              </span>
              <span className={`font-black ${semaforoScoreActual.textClass}`}>
                Grado {semaforoScoreActual.grado} · {semaforoScoreActual.etiqueta}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {desglose6PilaresScore.map((pilar, idx) => (
                <div key={idx} className="bg-white px-2.5 py-2 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-700 truncate">{pilar.label}</span>
                    <span className="font-black text-slate-900">{pilar.val}/100</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pilar.val >= 70
                          ? 'bg-gradient-to-r from-emerald-700 to-emerald-500'
                          : pilar.val >= 55
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-500'
                            : 'bg-gradient-to-r from-amber-600 to-amber-500'
                      }`}
                      style={{ width: `${Math.max(8, Math.min(100, pilar.val))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* SIMULADOR DE RETORNO (ROI) */}
        <div className="lg:col-span-5 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-blue-600" aria-hidden="true" />
                  Simulador de Retorno (ROI)
                </h2>
                <p className="text-xs text-slate-600">
                  Compara de un vistazo los 3 escenarios o personaliza tu beca y colegiatura.
                </p>
              </div>

              <button
                type="button"
                aria-pressed={gavetaROIAbierta || tipoUniROI === 'personalizada'}
                onClick={() => {
                  setTipoUniROI('personalizada');
                  setGavetaROIAbierta(prev => !prev);
                }}
                className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-all active:scale-95 cursor-pointer shrink-0 ${
                  gavetaROIAbierta || tipoUniROI === 'personalizada'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{gavetaROIAbierta ? 'Ocultar ajuste' : 'Personalizar'}</span>
              </button>
            </div>

            <div className="no-print grid grid-cols-3 gap-2 mb-3.5">
              {([
                { id: 'publica' as TipoUniversidadROI, titulo: 'Univ. Pública', anios: aniosArqPublica, inv: invArqPublica },
                { id: 'privada_media' as TipoUniversidadROI, titulo: 'Priv. Media', anios: aniosArqPrivMedia, inv: invArqPrivMedia },
                { id: 'privada_elite' as TipoUniversidadROI, titulo: 'Priv. Élite', anios: aniosArqPrivElite, inv: invArqPrivElite }
              ]).map((esc) => {
                const activo = tipoUniROI === esc.id && !gavetaROIAbierta;
                return (
                  <button
                    key={esc.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => seleccionarTipoUni(esc.id)}
                    className={`p-2.5 min-h-[36px] rounded-xl border text-left transition-all active:scale-95 cursor-pointer flex flex-col justify-between ${
                      activo
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-slate-900/15'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <span className={`text-[11px] font-extrabold uppercase tracking-wider block ${activo ? 'text-blue-300' : 'text-slate-600'}`}>
                      {esc.titulo}
                    </span>
                    <span className="text-sm font-black block mt-0.5">
                      {esc.anios === null ? 'Negativo' : formatearAniosROI(esc.anios)}
                    </span>
                    <span className={`text-[11px] font-semibold block mt-0.5 truncate ${activo ? 'text-slate-300' : 'text-slate-600'}`}>
                      Inv: {formatoMonedaCorta(esc.inv)}
                    </span>
                  </button>
                );
              })}
            </div>

            {costoOcultoCalc && (
              <div className="no-print mb-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-slate-700 inline-flex items-center gap-1.5">
                    <span>Gasto Operativo:</span>
                    <MicroAyuda termino="costos_ocultos" placement="bottom" align="left" />
                  </span>
                  <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200" role="group" aria-label="Modo de gasto operativo">
                    <button
                      type="button"
                      aria-pressed={modoGastoOculto === 'estandar'}
                      onClick={() => setModoGastoOculto('estandar')}
                      className={`px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        modoGastoOculto === 'estandar'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Estándar
                    </button>
                    <button
                      type="button"
                      aria-pressed={modoGastoOculto === 'supervivencia'}
                      onClick={() => setModoGastoOculto('supervivencia')}
                      className={`px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        modoGastoOculto === 'supervivencia'
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Modo Supervivencia (-{costoOcultoCalc.ahorroPct}%)
                    </button>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-600 leading-snug">
                  Estándar considera equipo nuevo y tarifas regulares. Modo Supervivencia considera equipo usado o reacondicionado, software libre, préstamos escolares y compras en grupo.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span>
                    Rango real: <strong className="text-slate-900 font-black">{formatoMoneda(costoOcultoCalc.rangoMin)}–{formatoMoneda(costoOcultoCalc.rangoMax)}</strong>
                  </span>
                  <span>
                    Gasto operativo usado en el cálculo: <strong className="text-blue-700 font-black">{formatoMoneda(costoOperativoROI)}</strong>
                  </span>
                </div>
                {costoOcultoCalc.esParaguas && (
                  <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md px-2 py-1 leading-snug">
                    Carrera paraguas: el ROI estima la trayectoria mayoritaria. Revisa el rango completo abajo.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                  Recuperación Directa de Bolsillo ({tipoUniROI === 'personalizada' ? 'Personalizada' : tipoUniROI === 'publica' ? 'Pública' : tipoUniROI === 'privada_media' ? 'Priv. Media' : 'Priv. Élite'})
                </span>
                <span className={`font-black text-slate-900 ${aniosRetornoBolsillo === null ? 'text-xl sm:text-2xl text-rose-700' : 'text-3xl'}`}>
                  {formatearAniosROI(aniosRetornoBolsillo)}
                </span>
              </div>
              <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border ${semaforoROI.claseBadge}`}>
                {semaforoROI.etiqueta}
              </span>
            </div>

            <p className="text-[11px] text-slate-600 font-medium mb-2 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/70">
              {supuestoROICortoTexto}
            </p>

            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden my-2 border border-slate-200/60">
              <div
                className={`h-full rounded-full transition-all duration-500 ${semaforoROI.colorBarra}`}
                style={{
                  width: aniosRetornoBolsillo === null
                    ? '0%'
                    : `${Math.max(10, Math.min(100, (1 - Math.min(15, aniosRetornoBolsillo) / 16) * 100))}%`
                }}
              />
            </div>

            {gavetaROIAbierta && (
              <div className="no-print my-3 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-3 animate-in fade-in duration-150">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="flex justify-between font-bold text-slate-700 mb-1">
                      <span>Colegiatura / Cuota:</span>
                      <span className="text-blue-700 font-black">{formatoMoneda(colegiaturaMensualROI)}/mes</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Colegiatura o cuota mensual en pesos"
                      min={0}
                      max={maxSliderColegiatura}
                      step={100}
                      value={colegiaturaMensualROI}
                      onChange={(e) => {
                        setTipoUniROI('personalizada');
                        setColegiaturaMensualROI(Number(e.target.value));
                      }}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderColegiatura}%, #E2E8F0 ${pctSliderColegiatura}%, #E2E8F0 100%)`
                      }}
                      className="w-full min-h-[28px] h-2 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <span className="text-[11px] text-slate-600 block mt-0.5">
                      $0 = Beca 100% · {formatoMoneda(costosRoi.publica.colegiatura_mensual)}/mes = Pública
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between font-bold text-slate-700 mb-1">
                      <span>Duración Carrera:</span>
                      <span className="text-blue-700 font-black">{semestresROI} sem ({(semestresROI / 2).toFixed(1)} años)</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Duración de la carrera en semestres"
                      min={6}
                      max={14}
                      step={1}
                      value={semestresROI}
                      onChange={(e) => {
                        setTipoUniROI('personalizada');
                        setSemestresROI(Number(e.target.value));
                      }}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderSemestres}%, #E2E8F0 ${pctSliderSemestres}%, #E2E8F0 100%)`
                      }}
                      className="w-full min-h-[28px] h-2 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <span className="text-[11px] text-slate-600 block mt-0.5">
                      Base carrera: {semestresDefaultCarrera} semestres
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between font-bold text-slate-700 mb-1">
                      <span>Titulación y Cédula:</span>
                      <span className="text-blue-700 font-black">{formatoMoneda(costoTitulacionROI)}</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Costo de titulación y cédula profesional"
                      min={0}
                      max={45000}
                      step={500}
                      value={costoTitulacionROI}
                      onChange={(e) => {
                        setTipoUniROI('personalizada');
                        setCostoTitulacionROI(Number(e.target.value));
                      }}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderTitulacion}%, #E2E8F0 ${pctSliderTitulacion}%, #E2E8F0 100%)`
                      }}
                      className="w-full min-h-[28px] h-2 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>

                  <div>
                    <span className="font-bold text-slate-700 block mb-1">¿Trabajas mientras estudias?</span>
                    <div className="grid grid-cols-3 gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
                      {([
                        { val: 0 as NivelTrabajoEstudio, label: 'No (0%)' },
                        { val: 0.5 as NivelTrabajoEstudio, label: '1/2 Tpo' },
                        { val: 1 as NivelTrabajoEstudio, label: 'Tpo Comp.' }
                      ]).map(op => (
                        <button
                          key={op.val}
                          type="button"
                          aria-pressed={nivelTrabajoEstudio === op.val}
                          onClick={() => {
                            setTipoUniROI('personalizada');
                            setNivelTrabajoEstudio(op.val);
                          }}
                          className={`py-1.5 min-h-[36px] rounded text-[10px] font-bold transition-all cursor-pointer ${
                            nivelTrabajoEstudio === op.val ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {op.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2 text-xs bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
              <div>
                <span className="text-[11px] text-slate-600 block">Inversión Directa de Bolsillo:</span>
                <strong className="text-slate-900 font-black">{formatoMoneda(inversionDirectaBolsillo)} MXN</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-600 block">Ganancia Neta de Bolsillo (10 años):</span>
                <strong className={`font-black ${gananciaNeta10Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {gananciaNeta10Anios >= 0 ? `+${formatoMoneda(gananciaNeta10Anios)}` : formatoMoneda(gananciaNeta10Anios)}
                </strong>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 font-medium inline-flex items-center gap-1.5">
                    <span>Balance Económico Neto con Costo de Oportunidad (10 años):</span>
                    <MicroAyuda termino="mincer" placement="top" />
                  </span>
                  <strong className={`font-black shrink-0 ${gananciaNeta10AniosMincer >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {gananciaNeta10AniosMincer >= 0 ? `+${formatoMoneda(gananciaNeta10AniosMincer)}` : formatoMoneda(gananciaNeta10AniosMincer)}
                  </strong>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Suma lo que pagas de estudios más el ingreso de preparatoria que dejas de percibir mientras estudias.
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">
                    Retorno con costo de oportunidad (incl. {formatoMoneda(costoOportunidadNeto)} no percibidos):
                  </span>
                  <strong className="text-slate-800 font-black shrink-0">
                    {aniosRetornoEconomicoMincer === null ? 'Negativo' : formatearAniosROI(aniosRetornoEconomicoMincer)}
                  </strong>
                </div>
              </div>
            </div>

            {/* BLOQUE COLAPSABLE VPN / TIR A 30 AÑOS VS CETES */}
            <div className="no-print mt-2.5 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <button
                type="button"
                aria-expanded={analisisAvanzadoAbierto}
                onClick={() => setAnalisisAvanzadoAbierto(prev => !prev)}
                className="w-full px-3 py-2 min-h-[36px] flex items-center justify-between text-xs font-black text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  Análisis Financiero Avanzado (VPN y TIR a 30 años vs. CETES)
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-600 transition-transform ${analisisAvanzadoAbierto ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {analisisAvanzadoAbierto && (
                <div className="px-3 pb-3 pt-2 border-t border-slate-100 space-y-2.5 text-[11px] bg-slate-50/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-700">
                      Tasa real de descuento (CETES / costo capital):
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        aria-label="Tasa real de descuento anual"
                        min={2.0}
                        max={8.0}
                        step={0.5}
                        value={tasaDescuentoRealPct}
                        onChange={(e) => setTasaDescuentoRealPct(Number(e.target.value))}
                        className="w-24 min-h-[28px] accent-blue-600 cursor-pointer"
                      />
                      <span className="font-black text-blue-700 w-10 text-right">{tasaDescuentoRealPct.toFixed(1)}%</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                      <span className="text-[11px] text-slate-600 font-bold block">VPN (30 años)</span>
                      <strong className={`text-xs font-black ${analisisFinanciero30A.vpn30Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {analisisFinanciero30A.vpn30Anios >= 0 ? `+${formatoMoneda(analisisFinanciero30A.vpn30Anios)}` : formatoMoneda(analisisFinanciero30A.vpn30Anios)}
                      </strong>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                      <span className="text-[11px] text-slate-600 font-bold block">TIR Real Anual</span>
                      <strong className={`text-xs font-black ${
                        analisisFinanciero30A.tirAnualPct !== null && analisisFinanciero30A.tirAnualPct >= tasaDescuentoRealPct
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}>
                        {analisisFinanciero30A.tirAnualPct !== null ? `${analisisFinanciero30A.tirAnualPct}%` : 'Negativa'}
                      </strong>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                      <span className="text-[11px] text-slate-600 font-bold block">Payback Descontado</span>
                      <strong className="text-xs font-black text-slate-900">
                        {analisisFinanciero30A.paybackDescontado !== null
                          ? formatearAniosROI(analisisFinanciero30A.paybackDescontado)
                          : sueldoParaRadar <= sueldoPrepaParaROI
                            ? 'Sin retorno'
                            : '> 30 años'}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                      <span className="text-[10.5px] font-bold text-slate-600 block">Años 1–5 (22–29)</span>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[11px] text-slate-600">
                          {formatoMoneda(analisisFinanciero30A.sueldoCarreraJovenUsado)} vs {formatoMonedaCorta(analisisFinanciero30A.sueldoPrepaJovenUsado)} Prepa
                        </span>
                        <strong className={`text-xs font-black ${analisisFinanciero30A.bonoMensualJoven >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {analisisFinanciero30A.bonoMensualJoven >= 0 ? `+${formatoMoneda(analisisFinanciero30A.bonoMensualJoven)}` : formatoMoneda(analisisFinanciero30A.bonoMensualJoven)}/mes
                        </strong>
                      </div>
                    </div>
                    <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                      <span className="text-[10.5px] font-bold text-slate-600 block">Años 6–15 (30–40)</span>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[11px] text-slate-600">
                          {formatoMoneda(analisisFinanciero30A.sueldoCarreraConsolidadoUsado)} vs {formatoMonedaCorta(analisisFinanciero30A.sueldoPrepaConsolidadoUsado)} Prepa
                        </span>
                        <strong className={`text-xs font-black ${analisisFinanciero30A.bonoMensualConsolidado >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {analisisFinanciero30A.bonoMensualConsolidado >= 0 ? `+${formatoMoneda(analisisFinanciero30A.bonoMensualConsolidado)}` : formatoMoneda(analisisFinanciero30A.bonoMensualConsolidado)}/mes
                        </strong>
                      </div>
                    </div>
                    <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                      <span className="text-[10.5px] font-bold text-slate-600 block">Años 16–30 (41+)</span>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[11px] text-slate-600">
                          {formatoMoneda(analisisFinanciero30A.sueldoCarreraSeniorUsado)} vs {formatoMonedaCorta(analisisFinanciero30A.sueldoPrepaConsolidadoUsado)} Prepa
                        </span>
                        <strong className={`text-xs font-black ${analisisFinanciero30A.bonoMensualSenior >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {analisisFinanciero30A.bonoMensualSenior >= 0 ? `+${formatoMoneda(analisisFinanciero30A.bonoMensualSenior)}` : formatoMoneda(analisisFinanciero30A.bonoMensualSenior)}/mes
                        </strong>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-snug">
                    Descuenta flujos futuros de 30 años (años 1 a 5 recién egresado 22–29, años 6 a 15 consolidado 30–40, años 16 a 30 senior 41+) ajustados por ocupación ({(100 - desempleoSeguro).toFixed(1)}%) e incluye costo de oportunidad durante {semestresROI} semestres.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* FILA 1B: RADIOGRAFÍA DE COSTOS OCULTOS (2026) + RIESGO FRENTE A IA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        <div className="lg:col-span-8 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          {costoOculto && costoOcultoCalc ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                      <span>Radiografía de Costos Ocultos en México (2026)</span>
                    </h2>
                    <MicroAyuda termino="costos_ocultos" />
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Estudio empírico de equipo, software, materiales, uniformes y prácticas fuera de la colegiatura.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${
                    costoOculto.indice_carga_oculta >= 75
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : costoOculto.indice_carga_oculta >= 45
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}>
                    Carga Oculta {costoOculto.indice_carga_oculta}/100 · {costoOculto.categoria_carga}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-600 block">Inversión Inicial</span>
                  <strong className="text-sm font-black text-slate-900 mt-0.5 block">
                    {formatoMonedaCorta(costoOculto.inversion_inicial_min_mxn)}–{formatoMonedaCorta(costoOculto.inversion_inicial_max_mxn)}
                  </strong>
                  <span className="text-[10.5px] text-slate-500">Equipo base</span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-600 block">Gasto Semestral</span>
                  <strong className="text-sm font-black text-slate-900 mt-0.5 block">
                    {formatoMonedaCorta(costoOculto.gasto_semestral_min_mxn)}–{formatoMonedaCorta(costoOculto.gasto_semestral_max_mxn)}
                  </strong>
                  <span className="text-[10.5px] text-slate-500">Por semestre</span>
                </div>
                <div className={`p-3 rounded-xl border shadow-2xs ${modoGastoOculto === 'estandar' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-900 border-slate-200/80'}`}>
                  <span className={`text-[11px] font-bold block ${modoGastoOculto === 'estandar' ? 'text-blue-300' : 'text-slate-600'}`}>
                    Total Estándar
                  </span>
                  <strong className="text-sm font-black mt-0.5 block">
                    {formatoMonedaCorta(costoOcultoCalc.estMin)}–{formatoMonedaCorta(costoOcultoCalc.estMax)}
                  </strong>
                  <span className={`text-[10.5px] ${modoGastoOculto === 'estandar' ? 'text-slate-300' : 'text-slate-500'}`}>
                    Carrera completa
                  </span>
                </div>
                <div className={`p-3 rounded-xl border shadow-2xs ${modoGastoOculto === 'supervivencia' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-emerald-50/70 text-emerald-950 border-emerald-200'}`}>
                  <span className={`text-[11px] font-bold block ${modoGastoOculto === 'supervivencia' ? 'text-emerald-200' : 'text-emerald-800'}`}>
                    Modo Supervivencia (-{costoOcultoCalc.ahorroPct}%)
                  </span>
                  <strong className="text-sm font-black mt-0.5 block">
                    {formatoMonedaCorta(costoOcultoCalc.supMin)}–{formatoMonedaCorta(costoOcultoCalc.supMax)}
                  </strong>
                  <span className={`text-[10.5px] ${modoGastoOculto === 'supervivencia' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                    Con ahorro MX
                  </span>
                </div>
              </div>

              <div className="no-print flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 w-fit" role="tablist" aria-label="Desglose de costos ocultos">
                {([
                  { id: 'necesitar' as TabCostosOcultos, label: 'Qué vas a necesitar' },
                  { id: 'reparto' as TabCostosOcultos, label: 'Cómo se reparte el gasto' }
                ]).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={tabCostosOcultos === tab.id}
                    onClick={() => setTabCostosOcultos(tab.id)}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      tabCostosOcultos === tab.id
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 text-xs">
                <div className={tabCostosOcultos === 'necesitar' ? 'block' : 'hidden print-show-all'}>
                  <h3 className="hidden print:block font-black text-slate-900 text-xs mb-1.5">Qué vas a necesitar</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([
                      { titulo: 'Tecnología y Software', items: splitListaPipe(costoOculto.req_tecnologia_software), fallback: 'Sin requerimientos especializados.', colorTitulo: 'text-blue-800' },
                      { titulo: 'Materiales e Instrumental', items: splitListaPipe(costoOculto.req_materiales_instrumental), fallback: 'Bibliografía y materiales estándar.', colorTitulo: 'text-slate-800' },
                      { titulo: 'Uniformes y Bioseguridad', items: splitListaPipe(costoOculto.req_uniformes_epp_bioseguridad), fallback: 'No requiere equipo de protección específico.', colorTitulo: 'text-slate-800' },
                      { titulo: 'Prácticas y Salidas de Campo', items: splitListaPipe(costoOculto.req_practicas_salidas_otros), fallback: 'Sin gastos extraordinarios de campo.', colorTitulo: 'text-slate-800' }
                    ]).map(bloque => {
                      const esNoAplica = bloque.items.length === 1 && /^No requiere\b/i.test(bloque.items[0]);
                      return (
                        <div key={bloque.titulo} className="bg-white p-3 rounded-xl border border-slate-200/80">
                          <span className={`text-[11px] font-black uppercase tracking-wider block mb-1.5 ${bloque.colorTitulo}`}>
                            {bloque.titulo}
                          </span>
                          {bloque.items.length === 0 ? (
                            <p className="text-slate-500 leading-snug">{bloque.fallback}</p>
                          ) : esNoAplica ? (
                            <p className="text-slate-500 leading-snug">{bloque.items[0]}</p>
                          ) : (
                            <ul className="list-disc pl-4 space-y-1.5 text-slate-700 leading-snug">
                              {bloque.items.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={tabCostosOcultos === 'reparto' ? 'block' : 'hidden print-show-all'}>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2">
                      Cómo se reparte el gasto
                    </h3>
                    <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                      {splitParrafos(costoOculto.explicacion_extendida).map((parrafo, idx) => (
                        <p key={idx}>{parrafo}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-start gap-1.5 text-[11px] text-slate-600 leading-snug">
                <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-slate-700">Nota de transparencia:</strong> Estimación de precios y tarifas vigentes en México (2026) aparte de los microdatos oficiales ENOE (INEGI) y ANUIES. Excluye colegiatura, renta, transporte diario y útiles escolares comunes (libretas o plumas), y el equipamiento exacto cambia según cada universidad y sede de prácticas.
                </span>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-600 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <strong className="text-slate-800 block mb-1">Sin desglose detallado de costos ocultos</strong>
              <p>No hay desglose detallado de costos ocultos registrado para esta carrera.</p>
            </div>
          )}
        </div>

        {/* RIESGO FRENTE A IA EN MÉXICO */}
        <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-start gap-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>Riesgo frente a IA en México</span>
                </h2>
                <MicroAyuda termino="iriam" />
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Evaluado con 7 factores del mercado laboral mexicano.
              </p>
            </div>
          </div>

          {(() => {
            const clsBadgeIA =
              riesgoIA <= 40
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : riesgoIA <= 60
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200';
            const etiquetaIA =
              costoOculto?.categoria_riesgo_ia ||
              (riesgoIA <= 20 ? 'Bajo Riesgo' : riesgoIA <= 45 ? 'Riesgo Moderado' : riesgoIA <= 60 ? 'Riesgo Elevado' : 'Alto Riesgo');
            const parrafosIA = splitParrafos(
              costoOculto?.justificacion_ia_mx ||
                'Evaluación de exposición tecnológica calibrada para el mercado laboral mexicano.'
            );
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  <div>
                    <span className="text-[11px] font-bold text-slate-600 block">Nivel de exposición</span>
                    <strong className="text-2xl font-black text-slate-950">{riesgoIA}/100</strong>
                    <span className="text-[10.5px] font-semibold text-slate-600 block">A mayor puntaje, mayor riesgo</span>
                  </div>
                  <span className={`inline-block text-[11px] font-black px-2.5 py-1 rounded-lg border ${clsBadgeIA}`}>
                    {etiquetaIA}
                  </span>
                </div>

                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      riesgoIA <= 40
                        ? 'bg-emerald-600'
                        : riesgoIA <= 60
                          ? 'bg-amber-600'
                          : 'bg-rose-600'
                    }`}
                    style={{ width: `${Math.max(6, Math.min(100, riesgoIA))}%` }}
                  />
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 text-xs text-slate-700 leading-relaxed space-y-2.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 block">
                    Por qué tiene esta calificación en México
                  </span>
                  {parrafosIA.map((parrafo, idx) => (
                    <p key={idx}>{parrafo}</p>
                  ))}
                </div>
              </>
            );
          })()}

          <p className="text-[11px] text-slate-600 pt-2.5 border-t border-slate-100 leading-snug">
            <strong>7 factores evaluados en México:</strong> cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía. Evaluación normativa y tecnológica actualizada a diciembre de 2026 (independiente del corte numérico ENOE).
          </p>
        </div>
      </div>
      </section>

      {/* SECCIÓN 2: CURVA SALARIAL (65%) + LOLLIPOP 6 PILARES (35%) */}
      <section
        id="salario-pilares"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'salario-pilares' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        <div className="lg:col-span-8 print-avoid-break">
          {(esEscritorio || enImpresion || tabMovil === 'salario-pilares' || tabMovil === 'todas') && (
            <GraficaPredictiva
              cve_carrera={cve_carrera}
              regionActiva={regionActiva}
              modoGenero={modoGenero}
              benchmarksPrepaExterno={benchmarksPrepa}
              metaPipelineExterno={metaPipeline}
              prediccionesExternas={filasPrediccionesCarrera}
              onStatsChange={handleStatsChange}
            />
          )}
        </div>

        <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2 mb-1">
              <Compass className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Desempeño en 6 Pilares (0–100)</span>
            </h2>
            <p className="text-xs text-slate-600 mb-3">
              Nodo de la carrera frente a la marca vertical de media en {regionCortoUI}, ordenados por peso.
            </p>
          </div>

          <div className="space-y-3.5">
            {datosPilaresLollipop.map((d) => {
              const leftTallo = Math.min(d.Carrera, d['Media Contextual']);
              const widthTallo = Math.abs(d.Carrera - d['Media Contextual']);
              const colorTallo =
                d.diff >= 3 ? 'bg-emerald-700' : d.diff <= -3 ? 'bg-amber-700' : 'bg-blue-600';
              const badgeSem =
                d.diff >= 3
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : d.diff <= -3
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

              return (
                <div key={d.key} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-slate-800">
                      {d.nombreCorto}{' '}
                      <span className="text-[11px] font-semibold text-slate-600">({d.pesoPct}%)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${badgeSem}`}>
                        {d.diff > 0 ? `+${d.diff}` : d.diff} vs. media
                      </span>
                      <span className="font-black text-slate-950 min-w-[3.2rem] text-right">
                        {d.Carrera}/100
                      </span>
                    </div>
                  </div>

                  <div className="relative h-5 flex items-center">
                    <div className="w-full h-2 rounded-full bg-slate-200/80 relative">
                      <div
                        className={`absolute top-0 bottom-0 rounded-full transition-all duration-500 ${colorTallo}`}
                        style={{ left: `${leftTallo}%`, width: `${Math.max(1.5, widthTallo)}%` }}
                      />
                    </div>
                    <div
                      title={`Media contextual: ${d['Media Contextual']}/100`}
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-950 -translate-x-1/2 z-10"
                      style={{ left: `${d['Media Contextual']}%` }}
                    />
                    <div
                      title={`${d.label}: ${d.Carrera}/100`}
                      className={`absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs -translate-x-1/2 z-20 ${colorTallo}`}
                      style={{ left: `${d.Carrera}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-0.5 h-3 bg-slate-950 inline-block" aria-hidden="true" />
              Marca vertical = Media contextual
            </span>
            <span className="font-bold text-slate-800">Score global: {scoreEnteroActual}/100</span>
          </div>
        </div>

      </div>
      {/* FILA 2B: CURVA SALARIAL POR EDAD + EMBUDO UNIVERSITARIO ANUIES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        <div className="lg:col-span-7 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Curva Salarial por Edad en México ({edadUsaRespaldoNacional ? 'Ref. Nacional' : regionCortoUI})</span>
              </h2>
              {sueldoJovenCarrera != null && (sueldoSenior41Mas != null || sueldoConsolidado30_40 != null) && (
                (() => {
                  const sueldoTope = sueldoSenior41Mas ?? sueldoConsolidado30_40 ?? sueldoJovenCarrera;
                  const crecPct = sueldoJovenCarrera > 0 ? Math.round(((sueldoTope - sueldoJovenCarrera) / sueldoJovenCarrera) * 100) : 0;
                  return (
                    <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${
                      crecPct >= 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {crecPct >= 0 ? `+${crecPct}%` : `${crecPct}%`} de trayectoria
                    </span>
                  );
                })()
              )}
            </div>
            <p className="text-xs text-slate-600 mb-4">
              {edadUsaRespaldoNacional
                ? `Muestra por grupo etario insuficiente en ${regionCortoUI}. Se muestran los escalones nacionales observados en ENOE (${etiquetaGeneroActual}).`
                : `Progresión salarial real observada por etapa profesional en ENOE (${regionCortoUI} · ${etiquetaGeneroActual}) con referencia de Solo Prepa joven (22–29).`}
            </p>

            {(() => {
              const escalones = [
                {
                  id: '22_29',
                  titulo: '22–29 años · Recién egresado',
                  sueldo: sueldoJovenCarrera,
                  n: perfilEdadUI?.n_joven_22_29 ?? 0,
                  barClass: 'bg-gradient-to-r from-sky-600 to-blue-500'
                },
                {
                  id: '30_40',
                  titulo: '30–40 años · Consolidado',
                  sueldo: sueldoConsolidado30_40,
                  n: perfilEdadUI?.n_consolidado_30_40 ?? 0,
                  barClass: 'bg-gradient-to-r from-blue-700 to-indigo-600'
                },
                {
                  id: '41_mas',
                  titulo: '41+ años · Senior',
                  sueldo: sueldoSenior41Mas,
                  n: perfilEdadUI?.n_senior_41_mas ?? 0,
                  barClass: 'bg-gradient-to-r from-indigo-800 to-slate-800'
                }
              ];
              const maxEsc = Math.max(
                18000,
                sueldoPrepaJoven,
                ...escalones.map(e => Number(e.sueldo || 0))
              );
              const posPrepaJovenPct = Math.max(4, Math.min(97, (sueldoPrepaJoven / maxEsc) * 100));

              return (
                <div className="space-y-3.5">
                  {escalones.map(esc => {
                    const disp = esc.sueldo != null && esc.sueldo > 0;
                    const anchoPct = disp ? Math.max(8, Math.min(98, (Number(esc.sueldo) / maxEsc) * 100)) : 0;
                    return (
                      <div key={esc.id} className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{esc.titulo}</span>
                            {esc.n > 0 && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                n = {esc.n.toLocaleString('es-MX')} enc.
                              </span>
                            )}
                          </div>
                          <strong className="text-sm font-black text-slate-950">
                            {disp ? `${formatoMoneda(Number(esc.sueldo))}/mes` : 'Muestra insuficiente'}
                          </strong>
                        </div>

                        <div className="w-full h-3.5 bg-slate-100 rounded-full relative overflow-visible border border-slate-200/70">
                          {disp && (
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${esc.barClass}`}
                              style={{ width: `${anchoPct}%` }}
                            />
                          )}
                          {esc.id === '22_29' && (
                            <div
                              title={`Solo Prepa 22–29 años: ${formatoMoneda(sueldoPrepaJoven)}/mes`}
                              className="absolute -top-1 -bottom-1 w-1 bg-amber-700 rounded-full z-10"
                              style={{ left: `calc(${posPrepaJovenPct}% - 2px)` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-1 h-3.5 bg-amber-700 rounded-full inline-block" aria-hidden="true" />
              Marca ámbar (22–29) = Solo Preparatoria joven ({formatoMoneda(sueldoPrepaJoven)}/mes)
            </span>
            <span>Fuente: Microdatos ENOE (INEGI)</span>
          </div>
        </div>

        <div className="lg:col-span-5 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-start justify-between gap-2 mb-1">
              <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Embudo Universitario ANUIES</span>
              </h2>
              <MicroAyuda termino="anuies" />
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Selectividad de acceso, eficiencia terminal y oferta educativa observada en <strong>{regionCortoUI}</strong>.
            </p>

            <div className="space-y-3.5">
              {([
                {
                  label: 'Tasa de Admisión',
                  desc: 'Aspirantes aceptados respecto a solicitudes',
                  val: embudoAnuiesRegion.tasaAdmision,
                  sub:
                    embudoAnuiesRegion.nuevoIngresoAnual != null && embudoAnuiesRegion.solicitudesAnual != null
                      ? `${Math.round(embudoAnuiesRegion.nuevoIngresoAnual).toLocaleString('es-MX')} ingresos / ${Math.round(embudoAnuiesRegion.solicitudesAnual).toLocaleString('es-MX')} solic.`
                      : null,
                  barClass: 'bg-gradient-to-r from-blue-600 to-sky-500'
                },
                {
                  label: 'Tasa de Titulación',
                  desc: 'Titulados frente al total de egresados',
                  val: embudoAnuiesRegion.tasaTitulacion,
                  sub:
                    embudoAnuiesRegion.tituladosAnual != null && embudoAnuiesRegion.egresadosAnual != null
                      ? `${Math.round(embudoAnuiesRegion.tituladosAnual).toLocaleString('es-MX')} titulados / ${Math.round(embudoAnuiesRegion.egresadosAnual).toLocaleString('es-MX')} egres.`
                      : null,
                  barClass: 'bg-gradient-to-r from-emerald-700 to-teal-500'
                },
                {
                  label: 'Oferta Pública vs. Privada',
                  desc: 'Matrícula en universidades públicas',
                  val: embudoAnuiesRegion.pctMatriculaPublica,
                  sub:
                    embudoAnuiesRegion.pctMatriculaPublica != null
                      ? `${embudoAnuiesRegion.pctMatriculaPublica.toFixed(1)}% Pública · ${(100 - embudoAnuiesRegion.pctMatriculaPublica).toFixed(1)}% Privada`
                      : null,
                  barClass: 'bg-gradient-to-r from-indigo-700 to-blue-600'
                }
              ]).map((met) => {
                const tieneVal = met.val != null && Number.isFinite(Number(met.val));
                const num = tieneVal ? Number(met.val) : 0;
                return (
                  <div key={met.label} className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">{met.label}</span>
                      <strong className={`text-sm font-black ${tieneVal ? 'text-slate-950' : 'text-slate-500 text-xs'}`}>
                        {tieneVal ? `${num.toFixed(1)}%` : 'Sin registro ANUIES en esta región'}
                      </strong>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                      {tieneVal && (
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${met.barClass}`}
                          style={{ width: `${Math.max(4, Math.min(100, num))}%` }}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600">
                      <span>{met.desc}</span>
                      {met.sub && <span className="font-semibold text-slate-700">{met.sub}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-slate-600 pt-3 border-t border-slate-100">
            Fuente: Anuarios Estadísticos de Educación Superior ANUIES (licenciatura).
          </p>
        </div>
      </div>
      </section>

      {/* SECCIÓN 3: TERMÓMETROS REGIONALES + CALIDAD Y EMPLEADORES */}
      <section
        id="regiones-empleo"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'regiones-empleo' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Comparativa por Macro-Región
              </h3>

              <div className="no-print inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  aria-pressed={metricaRegionalVista === 'sueldo'}
                  onClick={() => setMetricaRegionalVista('sueldo')}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition-all active:scale-95 cursor-pointer ${
                    metricaRegionalVista === 'sueldo' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vista: Salario ($)
                </button>
                <button
                  type="button"
                  aria-pressed={metricaRegionalVista === 'formalidad'}
                  onClick={() => setMetricaRegionalVista('formalidad')}
                  className={`px-3 py-1 min-h-[36px] rounded-lg text-xs font-black transition-all active:scale-95 cursor-pointer ${
                    metricaRegionalVista === 'formalidad' ? 'bg-emerald-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vista: Formalidad (%)
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              {metricaRegionalVista === 'sueldo'
                ? 'Haz clic en cualquier región para auditarla. Los termómetros azules comparan el sueldo frente a la línea negra de Preparatoria.'
                : 'Haz clic en cualquier región para auditarla. Los termómetros esmeralda comparan la Formalidad Oficial INEGI frente a Solo Preparatoria.'}
            </p>

            {/* Móvil (< 640px) */}
            <div className="sm:hidden space-y-2.5 pt-1">
              {filasComparativaRegional.map((item) => {
                const esActiva = regionActiva === item.region;
                const esVistaSueldo = metricaRegionalVista === 'sueldo';
                const disp = item.celdaDisponible;

                const esLiderReg =
                  disp &&
                  (esVistaSueldo
                    ? item.sueldoCarrera === maxSueldoLiderReg
                    : item.formalidadPct === maxFormalidadLiderReg);

                const anchoBarraPct = esVistaSueldo
                  ? Math.max(8, Math.min(96, (item.sueldoCarrera / techoDinamicoSueldoRegional) * 100))
                  : Math.max(8, Math.min(96, item.formalidadPct));

                const posMarcaPrepaPct = esVistaSueldo
                  ? Math.max(6, Math.min(94, (item.sueldoPrepa / techoDinamicoSueldoRegional) * 100))
                  : Math.max(6, Math.min(94, item.formalidadPrepaPct));

                const valorPrincipalTexto = !disp
                  ? 'Sin muestra'
                  : esVistaSueldo
                    ? formatoMoneda(item.sueldoCarrera)
                    : `${Math.round(item.formalidadPct)}%`;

                const diffValor = esVistaSueldo ? Math.round(item.premioPct) : Math.round(item.diffFormalidadPts);
                const textoBadgeDiff = !disp
                  ? 'N/D'
                  : esVistaSueldo
                    ? `${diffValor >= 0 ? `+${diffValor}%` : `${diffValor}%`} vs. Prepa`
                    : `${diffValor >= 0 ? `+${diffValor}` : `${diffValor}`} pts vs. Prepa`;

                const textoRefPrepa = esVistaSueldo
                  ? `Prepa: ${formatoMoneda(item.sueldoPrepa)}`
                  : `Prepa: ${Math.round(item.formalidadPrepaPct)}%`;

                const claseGradienteHorizontal = esVistaSueldo
                  ? esActiva
                    ? 'bg-gradient-to-r from-blue-700 via-blue-600 to-sky-400'
                    : 'bg-gradient-to-r from-blue-600/85 to-sky-400/85'
                  : esActiva
                    ? 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-400'
                    : 'bg-gradient-to-r from-emerald-600/85 to-teal-400/85';

                return (
                  <button
                    key={item.region}
                    type="button"
                    disabled={!disp}
                    onClick={() => disp && setRegionActiva(item.region)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      !disp
                        ? 'border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed'
                        : esActiva
                          ? esVistaSueldo
                            ? 'border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15'
                            : 'border-emerald-600 bg-emerald-50/45 ring-2 ring-emerald-600/15'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-white cursor-pointer'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`text-xs font-black ${esActiva ? (esVistaSueldo ? 'text-blue-700' : 'text-emerald-700') : 'text-slate-900'}`}>
                          {item.nombreCorto}
                        </span>
                        {esLiderReg && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-black uppercase tracking-wider">
                            <Crown className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" /> Líder
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-black text-slate-900">{valorPrincipalTexto}</span>
                        <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none ${
                          !disp
                            ? 'bg-slate-200 text-slate-500'
                            : diffValor >= 0
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                        }`}>
                          {textoBadgeDiff}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-3 bg-slate-100 rounded-full relative border border-slate-200/70 overflow-visible my-1.5">
                      {disp && (
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${claseGradienteHorizontal}`}
                          style={{ width: `${anchoBarraPct}%` }}
                        />
                      )}
                      <div
                        title={textoRefPrepa}
                        className="absolute -top-0.5 -bottom-0.5 w-1 bg-slate-950 rounded-full z-20 shadow-xs"
                        style={{ left: `calc(${posMarcaPrepaPct}% - 2px)` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] mt-1">
                      <span className="text-slate-600 font-semibold">{textoRefPrepa}</span>
                      <span className={`font-bold ${esVistaSueldo ? 'text-blue-700' : 'text-emerald-700'}`}>
                        {!disp ? 'Muestra insuficiente' : `Score: ${item.scoreDataROIRegional}/100`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Escritorio / Tablet (>= 640px) */}
            <div className="hidden sm:grid sm:grid-cols-5 gap-2.5 sm:gap-3 pt-1">
              {filasComparativaRegional.map((item) => {
                const esActiva = regionActiva === item.region;
                const esVistaSueldo = metricaRegionalVista === 'sueldo';
                const disp = item.celdaDisponible;

                const esLiderReg =
                  disp &&
                  (esVistaSueldo
                    ? item.sueldoCarrera === maxSueldoLiderReg
                    : item.formalidadPct === maxFormalidadLiderReg);

                const alturaColumnaPct = esVistaSueldo
                  ? Math.max(8, Math.min(96, (item.sueldoCarrera / techoDinamicoSueldoRegional) * 100))
                  : Math.max(8, Math.min(96, item.formalidadPct));

                const alturaMarcaPrepaPct = esVistaSueldo
                  ? Math.max(6, Math.min(94, (item.sueldoPrepa / techoDinamicoSueldoRegional) * 100))
                  : Math.max(6, Math.min(94, item.formalidadPrepaPct));

                const valorPrincipalTexto = !disp
                  ? 'Sin muestra'
                  : esVistaSueldo
                    ? formatoMoneda(item.sueldoCarrera)
                    : `${Math.round(item.formalidadPct)}%`;

                const diffValor = esVistaSueldo ? Math.round(item.premioPct) : Math.round(item.diffFormalidadPts);
                const textoBadgeDiff = !disp
                  ? 'N/D'
                  : esVistaSueldo
                    ? `${diffValor >= 0 ? `+${diffValor}%` : `${diffValor}%`} vs. Prepa`
                    : `${diffValor >= 0 ? `+${diffValor}` : `${diffValor}`} pts vs. Prepa`;

                const textoRefPrepa = esVistaSueldo
                  ? `Prepa: ${formatoMonedaCorta(item.sueldoPrepa)}`
                  : `Prepa: ${Math.round(item.formalidadPrepaPct)}%`;

                const claseGradienteBarra = esVistaSueldo
                  ? esActiva
                    ? 'bg-gradient-to-t from-blue-800 via-blue-600 to-sky-400 shadow-sm'
                    : 'bg-gradient-to-t from-blue-600/80 via-blue-500/75 to-sky-300/75 group-hover:from-blue-700 group-hover:to-sky-400'
                  : esActiva
                    ? 'bg-gradient-to-t from-emerald-800 via-emerald-600 to-teal-300 shadow-sm'
                    : 'bg-gradient-to-t from-emerald-600/80 via-emerald-500/75 to-teal-300/75 group-hover:from-emerald-700 group-hover:to-teal-400';

                return (
                  <button
                    key={item.region}
                    type="button"
                    disabled={!disp}
                    onClick={() => disp && setRegionActiva(item.region)}
                    title={!disp ? `Muestra insuficiente en ${item.nombreCorto}` : `${item.nombreCorto} (${item.estados}) · Score DataROI: ${item.scoreDataROIRegional}/100`}
                    className={`group flex flex-col items-center justify-between p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 ${
                      !disp
                        ? 'border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed'
                        : esActiva
                          ? esVistaSueldo
                            ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15 shadow-xs -translate-y-0.5 cursor-pointer'
                            : 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-600/15 shadow-xs -translate-y-0.5 cursor-pointer'
                          : 'border-slate-200 hover:border-blue-300 bg-slate-50/40 hover:bg-white hover:-translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    <div className="text-center w-full mb-2">
                      <div className="h-4 flex items-center justify-center mb-0.5">
                        {esLiderReg && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-black uppercase tracking-wider">
                            <Crown className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" /> Líder
                          </span>
                        )}
                      </div>
                      <span className="block text-xs sm:text-sm font-black text-slate-900 tracking-tight truncate">
                        {valorPrincipalTexto}
                      </span>
                      <span className={`inline-block mt-1 text-[9.5px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none ${
                        !disp
                          ? 'bg-slate-200 text-slate-500'
                          : diffValor >= 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                      }`}>
                        {textoBadgeDiff}
                      </span>
                    </div>

                    <div className="w-full h-38 bg-slate-100/90 rounded-xl relative p-1.5 border border-slate-200/60">
                      <div className="relative w-full h-full flex items-end justify-center">
                        {disp && (
                          <div
                            className={`w-full rounded-lg transition-all duration-500 ${claseGradienteBarra}`}
                            style={{ height: `${alturaColumnaPct}%` }}
                          />
                        )}
                        <div
                          title={textoRefPrepa}
                          className="absolute -left-1 -right-1 h-1 bg-slate-950 rounded-full z-20 shadow-xs transition-all duration-500"
                          style={{ bottom: `${alturaMarcaPrepaPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-center w-full mt-2.5 pt-2 border-t border-slate-200/70">
                      <span className={`block text-xs font-black truncate ${esActiva ? (esVistaSueldo ? 'text-blue-700' : 'text-emerald-700') : 'text-slate-800'}`}>
                        {item.nombreCorto}
                      </span>
                      <span className="block text-[11px] font-semibold text-slate-600 mt-0.5 truncate">
                        {textoRefPrepa}
                      </span>
                      <span className={`block text-[11px] font-bold mt-0.5 truncate ${esVistaSueldo ? 'text-blue-700' : 'text-emerald-700'}`}>
                        {!disp ? 'Muestra insuf.' : `Score: ${item.scoreDataROIRegional}/100`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5 font-semibold text-slate-600">
              <span className="inline-block w-3.5 h-1 bg-slate-950 rounded-full" aria-hidden="true" />
              Marca negra = Base Preparatoria en esa región ({metricaRegionalVista === 'sueldo' ? 'Salario' : 'Formalidad'})
            </span>
            {regionActiva !== 'nacional' && (
              <button
                onClick={() => setRegionActiva('nacional')}
                className="no-print font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Restablecer a Nacional
              </button>
            )}
          </div>
        </div>

        {/* PISO 3 DERECHA: EMPLEO ESTABLE + CONTRASTE SOLO PREPA + MOSAICO BENTO */}
        <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between space-y-5">

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Calidad de Ocupación ({ocupadosCount.toLocaleString('es-MX')} ocupados)
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                Desempleo: {desempleoSeguro.toFixed(1)}% ({desempleadosCount.toLocaleString('es-MX')})
              </span>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Titular según clasificación oficial INEGI (<strong className="text-slate-900">{tasaFormalidadPct}% Formalidad Oficial INEGI</strong>). En empleo subordinado con prestaciones patronales: <strong className="text-slate-800">{tasaFormalidadContractualPct}% Cobertura Contractual Subordinada</strong>{formalidadContractualPrepa !== null ? ` (vs. ${formalidadContractualPrepa}% Prepa)` : ''}.
            </p>

            <div
              className="w-full h-7 rounded-xl overflow-hidden flex bg-slate-100 mb-3 p-0.5 border border-slate-200/80"
              onMouseLeave={() => setSegmentoCalidadHover(null)}
            >
              <button
                type="button"
                aria-pressed={segmentoCalidadHover === 'calidad'}
                aria-label={`Empleo Estable: ${tasaEmpleoCalidadPct}%`}
                onClick={() => setSegmentoCalidadHover(prev => (prev === 'calidad' ? null : 'calidad'))}
                onMouseEnter={() => setSegmentoCalidadHover('calidad')}
                style={{ width: `${tasaEmpleoCalidadPct}%` }}
                className={`h-full bg-blue-700 border-r border-white rounded-l-lg transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'calidad' ? 'opacity-45' : 'opacity-100'}`}
              />
              <button
                type="button"
                aria-pressed={segmentoCalidadHover === 'basico'}
                aria-label={`Formal Básico / Independiente: ${tasaFormalBasicoPct}%`}
                onClick={() => setSegmentoCalidadHover(prev => (prev === 'basico' ? null : 'basico'))}
                onMouseEnter={() => setSegmentoCalidadHover('basico')}
                style={{ width: `${tasaFormalBasicoPct}%` }}
                className={`h-full bg-teal-600 border-r border-white transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'basico' ? 'opacity-45' : 'opacity-100'}`}
              />
              <button
                type="button"
                aria-pressed={segmentoCalidadHover === 'informal'}
                aria-label={`Informalidad laboral INEGI: ${tasaInformalidadPct}%`}
                onClick={() => setSegmentoCalidadHover(prev => (prev === 'informal' ? null : 'informal'))}
                onMouseEnter={() => setSegmentoCalidadHover('informal')}
                style={{ width: `${tasaInformalidadPct}%` }}
                className={`h-full bg-slate-400 rounded-r-lg transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'informal' ? 'opacity-45' : 'opacity-100'}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs" onMouseLeave={() => setSegmentoCalidadHover(null)}>
              <div
                onMouseEnter={() => setSegmentoCalidadHover('calidad')}
                className={`text-left p-3 rounded-xl border transition-all duration-200 ${
                  segmentoCalidadHover === 'calidad'
                    ? 'bg-blue-50/70 border-blue-600 ring-2 ring-blue-500/15 -translate-y-0.5 shadow-xs'
                    : segmentoCalidadHover ? 'bg-slate-50 border-slate-200/80 opacity-65' : 'bg-white border-slate-200/80 hover:border-blue-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 font-bold text-slate-800">
                  <button
                    type="button"
                    aria-pressed={segmentoCalidadHover === 'calidad'}
                    onClick={() => setSegmentoCalidadHover(prev => (prev === 'calidad' ? null : 'calidad'))}
                    className="flex-1 text-left inline-flex items-center gap-1.5 min-h-[28px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-700 shrink-0" aria-hidden="true" />
                    <span>Empleo Estable</span>
                  </button>
                  <MicroAyuda termino="empleo_estable" />
                </div>
                <p className="text-lg font-black text-blue-700 mt-0.5">{tasaEmpleoCalidadPct}%</p>
                <p className="text-[11px] text-slate-600">{countCalidad.toLocaleString('es-MX')} ocupados</p>
              </div>

              <div
                onMouseEnter={() => setSegmentoCalidadHover('basico')}
                className={`text-left p-3 rounded-xl border transition-all duration-200 ${
                  segmentoCalidadHover === 'basico'
                    ? 'bg-teal-50/70 border-teal-600 ring-2 ring-teal-500/15 -translate-y-0.5 shadow-xs'
                    : segmentoCalidadHover ? 'bg-slate-50 border-slate-200/80 opacity-65' : 'bg-white border-slate-200/80 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 font-bold text-slate-800">
                  <button
                    type="button"
                    aria-pressed={segmentoCalidadHover === 'basico'}
                    onClick={() => setSegmentoCalidadHover(prev => (prev === 'basico' ? null : 'basico'))}
                    className="flex-1 text-left inline-flex items-center gap-1.5 min-h-[28px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-md"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-600 shrink-0" aria-hidden="true" />
                    <span>Formal Básico / Indep.</span>
                  </button>
                  <MicroAyuda termino="formalidad" />
                </div>
                <p className="text-lg font-black text-slate-900 mt-0.5">{tasaFormalBasicoPct}%</p>
                <p className="text-[11px] text-slate-600">{countFormalBasico.toLocaleString('es-MX')} ocupados</p>
              </div>

              <button
                type="button"
                aria-pressed={segmentoCalidadHover === 'informal'}
                onClick={() => setSegmentoCalidadHover(prev => (prev === 'informal' ? null : 'informal'))}
                onMouseEnter={() => setSegmentoCalidadHover('informal')}
                className={`text-left p-3 min-h-[36px] rounded-xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                  segmentoCalidadHover === 'informal'
                    ? 'bg-slate-100 border-slate-600 ring-2 ring-slate-500/15 -translate-y-0.5 shadow-xs'
                    : segmentoCalidadHover ? 'bg-slate-50 border-slate-200/80 opacity-65' : 'bg-white border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                  <span>Informalidad laboral</span>
                </div>
                <p className="text-lg font-black text-slate-900 mt-0.5">{tasaInformalidadPct}%</p>
                <p className="text-[11px] text-slate-600">{countInformal.toLocaleString('es-MX')} ocupados</p>
              </button>
            </div>

            {(calidadEstablePrepa !== null || desempleoPrepa !== null) && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 text-[11px]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-black text-amber-950 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    Salto Real vs. Solo Preparatoria en {regionCortoUI} ({etiquetaGeneroActual})
                  </span>
                  {satPrepaActivo && (
                    <span className="text-[10px] font-bold text-amber-800/80">
                      Muestra Prepa: {satPrepaActivo.n_encuestados_reales.toLocaleString('es-MX')} enc.
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {calidadEstablePrepa !== null && diffCalidadVsPrepa !== null && (
                    <div className="bg-white/90 px-2.5 py-1.5 rounded-lg border border-amber-200/60">
                      <span className="text-[10px] font-bold text-slate-500 block">Empleo Estable</span>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                          {calidadEstablePrepa}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{tasaEmpleoCalidadPct}%</strong>
                        </span>
                        <span className={`font-black px-1.5 py-0.5 rounded text-[10px] ${
                          diffCalidadVsPrepa >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}>
                          {diffCalidadVsPrepa >= 0 ? `+${diffCalidadVsPrepa}` : diffCalidadVsPrepa} pts
                        </span>
                      </div>
                    </div>
                  )}

                  {informalidadPrepaExacta !== null && diffInformalidadVsPrepa !== null && (
                    <div className="bg-white/90 px-2.5 py-1.5 rounded-lg border border-amber-200/60">
                      <span className="text-[10px] font-bold text-slate-500 block">Informalidad</span>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                          {informalidadPrepaExacta}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{tasaInformalidadPct}%</strong>
                        </span>
                        <span className={`font-black px-1.5 py-0.5 rounded text-[10px] ${
                          diffInformalidadVsPrepa <= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                        }`}>
                          {diffInformalidadVsPrepa > 0 ? `+${diffInformalidadVsPrepa}` : diffInformalidadVsPrepa} pts
                        </span>
                      </div>
                    </div>
                  )}

                  {desempleoPrepa !== null && diffDesempleoVsPrepa !== null && (
                    <div className="bg-white/90 px-2.5 py-1.5 rounded-lg border border-amber-200/60">
                      <span className="text-[10px] font-bold text-slate-500 block">Desempleo Abierto</span>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                          {desempleoPrepa}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{desempleoSeguro.toFixed(1)}%</strong>
                        </span>
                        <span className={`font-black px-1.5 py-0.5 rounded text-[10px] ${
                          diffDesempleoVsPrepa <= 0.3 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                        }`}>
                          {diffDesempleoVsPrepa > 0 ? `+${diffDesempleoVsPrepa}` : diffDesempleoVsPrepa} pts
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2 mb-1">
              <Building2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
              Distribución de Empleadores (Composición 100%)
            </h3>
            <p className="text-xs text-slate-600 mb-3.5">
              Proporción real de profesionistas ocupados según el tamaño y tipo de establecimiento donde trabajan.
            </p>

            {/* Barra apilada 100% proporcional real */}
            <div
              role="img"
              aria-label={`Distribución de empleadores: ${listaEmpleadores.map(e => `${e.name} ${e.value.toFixed(1)}%`).join(', ')}`}
              className="w-full h-7 rounded-xl overflow-hidden flex bg-slate-100 border border-slate-200/80 mb-3.5"
            >
              {listaEmpleadores.map((item) => (
                <div
                  key={item.id}
                  title={`${item.name}: ${item.value.toFixed(1)}%`}
                  style={{ width: `${Math.max(0, item.value)}%` }}
                  className={`h-full border-r-2 border-white last:border-r-0 transition-all duration-500 ${item.estilo.barClass}`}
                />
              ))}
            </div>

            {/* Lista compacta ordenada con % exacto y conteo */}
            <ul className="space-y-2 text-xs">
              {listaEmpleadores.map((item, i) => {
                const conteoPersonasSector = Math.round(ocupadosCount * (item.value / 100));
                return (
                  <li
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/80"
                  >
                    <div className="flex items-start sm:items-center justify-between gap-2 min-w-0 flex-1">
                      <div className="flex items-start sm:items-center gap-2 min-w-0">
                        <span
                          className={`w-3 h-3 rounded-sm shrink-0 mt-0.5 sm:mt-0 ${item.estilo.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className={`px-1.5 py-0.5 rounded text-[11px] font-black border shrink-0 ${item.estilo.badgeClass}`}>
                          #{i + 1}
                        </span>
                        <span className="font-bold text-slate-800 leading-snug">{item.name}</span>
                      </div>
                      <strong className="sm:hidden font-black text-slate-950 shrink-0 text-right">
                        {item.value.toFixed(1)}%
                      </strong>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-6 sm:pl-0 shrink-0">
                      <span className="text-[11px] font-semibold text-slate-600">
                        {conteoPersonasSector.toLocaleString('es-MX')} prof.
                      </span>
                      <strong className="hidden sm:inline font-black text-slate-950 min-w-[3.2rem] text-right">
                        {item.value.toFixed(1)}%
                      </strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

        </div>

      </div>
      </section>

      {/* SECCIÓN 4: ESCALERA DE PRESTACIONES + BARRERAS Y FRICCIÓN */}
      <section
        id="prestaciones-barreras"
        className={`scroll-mt-32 print-show-all ${
          esEscritorio || enImpresion || tabMovil === 'prestaciones-barreras' || tabMovil === 'todas' ? 'block' : 'hidden md:block'
        }`}
      >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Escalera de Prestaciones
              </h3>

              {satPrepaActivo && (
                <div className="no-print inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    aria-pressed={!comparandoContraPrepa}
                    onClick={() => setRefPrestaciones('licenciatura')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all active:scale-95 cursor-pointer ${
                      !comparandoContraPrepa ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    vs. Media Lic.
                  </button>
                  <button
                    type="button"
                    aria-pressed={comparandoContraPrepa}
                    onClick={() => setRefPrestaciones('preparatoria')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all active:scale-95 cursor-pointer ${
                      comparandoContraPrepa ? 'bg-amber-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    vs. Solo Prepa
                  </button>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-500 mb-6">
              {comparandoContraPrepa
                ? <>Contraste directo contra egresados de <strong>Solo Preparatoria</strong> en {regionCortoUI} ({etiquetaGeneroActual}). La marca ámbar indica la cobertura sin título universitario.</>
                : <>Las barras <strong className="text-emerald-700">esmeralda</strong> superan a la media regional, las <strong className="text-blue-600">azules</strong> están en rango promedio y las <strong className="text-amber-700">ámbar</strong> presentan rezago frente a la marca negra vectorial.</>}
            </p>

            <div className="space-y-5">
              {listaPrestaciones.map((item, idx) => {
                const refVal = comparandoContraPrepa && item.prepaVal !== null ? item.prepaVal : item.mediaCtx;
                const refEtiqueta = comparandoContraPrepa ? 'Prepa' : 'Media';
                const diff = Number((item.valor - refVal).toFixed(1));

                const colorBarraPrestacion =
                  diff >= 2.0
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
                    : diff <= -2.0
                      ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                      : 'bg-gradient-to-r from-blue-600 to-indigo-500';

                const badgeDiffClass =
                  diff >= 2.0
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : diff <= -2.0
                      ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                      : 'bg-slate-100 text-slate-600';

                return (
                  <div key={idx} className="group">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors inline-flex items-center gap-1.5">
                        <span>{item.nombre}</span>
                        {item.nombre.includes('(SGMM)') && <MicroAyuda termino="sgmm" />}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${badgeDiffClass}`}>
                          {diff >= 0 ? `+${diff}%` : `${diff}%`} vs. {refEtiqueta} ({refVal.toFixed(1)}%)
                        </span>
                        <span className="text-sm font-black text-slate-900 w-12 text-right">
                          {item.valor.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-100 h-3.5 rounded-full relative overflow-visible border border-slate-200/60">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${colorBarraPrestacion}`}
                        style={{ width: `${Math.max(2, Math.min(100, item.valor))}%` }}
                      />
                      <MarcadorMediaVectorial
                        leftPct={refVal}
                        colorHex={comparandoContraPrepa ? '#B45309' : '#0F172A'}
                        titulo={
                          comparandoContraPrepa
                            ? `Solo Preparatoria (${regionCortoUI}): ${refVal.toFixed(1)}%`
                            : `Media Universitaria Dinámica (${regionCortoUI}): ${refVal.toFixed(1)}%`
                        }
                        altura={24}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5 font-semibold text-slate-600">
              <svg width="10" height="14" viewBox="0 0 10 14" shapeRendering="geometricPrecision" aria-hidden="true">
                <polygon points="5,0 9,4 5,8 1,4" fill={comparandoContraPrepa ? '#B45309' : '#0F172A'} />
                <rect x="4" y="4" width="2" height="10" rx="1" fill={comparandoContraPrepa ? '#B45309' : '#0F172A'} />
              </svg>
              {comparandoContraPrepa
                ? `Marca ámbar con diamante = Solo Preparatoria (${regionCortoUI})`
                : `Marca negra con diamante = Promedio Dinámico Licenciatura (${regionCortoUI})`}
            </span>
            <span>Fuente: Microdatos ENOE INEGI</span>
          </div>
        </div>

        <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
              <div>
                <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Scale className="w-5 h-5 text-blue-600" aria-hidden="true" />
                  Barreras de Entrada y Fricción Laboral
                </h3>
                <p className="text-xs text-slate-600">
                  A la izquierda de la marca = menor barrera / carga que el promedio en {regionCortoUI}.
                </p>
              </div>

              <span
                title={social.cuadrante.desc}
                className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border ${social.cuadrante.badge}`}
              >
                {social.cuadrante.nombre} ({Math.round(social.scoreMovilidad)}% Mérito)
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              <RielFriccionDivergente
                titulo="Índice de Privilegio (Estrato Origen)"
                subtitulo="Escala INEGI 1.0 a 4.0"
                valor={social.estrato}
                mediaContextual={benchContextual.indice_privilegio}
                mediaNacional={benchNacionalFijo.indice_privilegio}
                esVistaRegional={esVistaRegional}
                maxDesviacionEscala={Math.max(0.65, (rangosDinamicosSatelites.estrato.max - rangosDinamicosSatelites.estrato.min) / 2)}
                minEscala={rangosDinamicosSatelites.estrato.min}
                maxEscala={rangosDinamicosSatelites.estrato.max}
                unidad="estrato"
              />

              <RielFriccionDivergente
                titulo="Ingreso por Redes Familiares (Nepotismo)"
                subtitulo="Contratación por contactos"
                valor={social.nepotismo}
                mediaContextual={benchContextual.pct_nepotismo}
                mediaNacional={benchNacionalFijo.pct_nepotismo}
                esVistaRegional={esVistaRegional}
                maxDesviacionEscala={Math.max(18, (rangosDinamicosSatelites.nepotismo.max - rangosDinamicosSatelites.nepotismo.min) / 2)}
                minEscala={rangosDinamicosSatelites.nepotismo.min}
                maxEscala={rangosDinamicosSatelites.nepotismo.max}
                unidad="%"
              />

              <RielFriccionDivergente
                titulo="Pluriempleo (Segundo Trabajo)"
                subtitulo="Dos o más empleos simultáneos"
                ayudaTermino="pluriempleo"
                valor={pPluriempleo}
                mediaContextual={benchContextual.pct_pluriempleo}
                mediaNacional={benchNacionalFijo.pct_pluriempleo}
                esVistaRegional={esVistaRegional}
                maxDesviacionEscala={Math.max(14, (rangosDinamicosSatelites.pluriempleo.max - rangosDinamicosSatelites.pluriempleo.min) / 2)}
                minEscala={rangosDinamicosSatelites.pluriempleo.min}
                maxEscala={rangosDinamicosSatelites.pluriempleo.max}
                unidad="%"
              />

              <RielFriccionDivergente
                titulo="Migración Forzada (Desarraigo)"
                subtitulo="Cambio de estado para ejercer"
                ayudaTermino="desarraigo"
                valor={pDesarraigo}
                mediaContextual={benchContextual.pct_desarraigo}
                mediaNacional={benchNacionalFijo.pct_desarraigo}
                esVistaRegional={esVistaRegional}
                maxDesviacionEscala={Math.max(10, (rangosDinamicosSatelites.desarraigo.max - rangosDinamicosSatelites.desarraigo.min) / 2)}
                minEscala={rangosDinamicosSatelites.desarraigo.min}
                maxEscala={rangosDinamicosSatelites.desarraigo.max}
                unidad="%"
              />

              <RielFriccionDivergente
                titulo="Trabajo Doméstico No Remunerado"
                subtitulo={modoGenero === 'total' ? 'Doble jornada (estandarizado H/M)' : 'Doble jornada en el hogar'}
                valor={hrsHogarActiva}
                mediaContextual={benchContextual.hrs_hogar}
                mediaNacional={benchNacionalFijo.hrs_hogar}
                esVistaRegional={esVistaRegional}
                maxDesviacionEscala={Math.max(13, (rangosDinamicosSatelites.hrsHogar.max - rangosDinamicosSatelites.hrsHogar.min) / 2)}
                minEscala={rangosDinamicosSatelites.hrsHogar.min}
                maxEscala={rangosDinamicosSatelites.hrsHogar.max}
                unidad=" hrs"
              />
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 block mb-2.5">
              Modalidad de Ubicación y Jornada vs. Media Contextual Dinámica
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" /> Trabajo desde casa (ENOE)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${diffHomeOffice >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {diffHomeOffice >= 0 ? `+${diffHomeOffice}%` : `${diffHomeOffice}%`} vs. Media
                    </span>
                    <span className="text-sm font-black text-slate-900">{pHomeOffice.toFixed(1)}%</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full relative overflow-visible my-2 border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, (pHomeOffice / rangosDinamicosSatelites.homeOfficeMax) * 100)}%` }}
                  />
                  <MarcadorMediaVectorial
                    leftPct={Math.min(98, (benchContextual.pct_home_office / rangosDinamicosSatelites.homeOfficeMax) * 100)}
                    titulo={`Media Contextual Dinámica: ${benchContextual.pct_home_office}%`}
                    altura={20}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>{satPrepaActivo ? `Prepa: ${satPrepaActivo.pct_home_office}%` : '0%'}</span>
                  <span>Media Lic.: {benchContextual.pct_home_office}%</span>
                  <span>{rangosDinamicosSatelites.homeOfficeMax}%</span>
                </div>
                <span className="block text-[11px] text-slate-600 mt-1">
                  Observado en domicilio, no incluye esquemas híbridos corporativos.
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" /> Medio Tiempo {'(<30h)'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {diffMedioTiempo >= 0 ? `+${diffMedioTiempo}%` : `${diffMedioTiempo}%`} vs. Media
                    </span>
                    <span className="text-sm font-black text-slate-900">{pMedioTiempo.toFixed(1)}%</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full relative overflow-visible my-2 border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-slate-700 to-slate-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, (pMedioTiempo / rangosDinamicosSatelites.medioTiempoMax) * 100)}%` }}
                  />
                  <MarcadorMediaVectorial
                    leftPct={Math.min(98, (benchContextual.pct_medio_tiempo / rangosDinamicosSatelites.medioTiempoMax) * 100)}
                    titulo={`Media Contextual Dinámica: ${benchContextual.pct_medio_tiempo}%`}
                    altura={20}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>{satPrepaActivo ? `Prepa: ${satPrepaActivo.pct_medio_tiempo}%` : '0%'}</span>
                  <span>Media Lic.: {benchContextual.pct_medio_tiempo}%</span>
                  <span>{rangosDinamicosSatelites.medioTiempoMax}%</span>
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>
      </section>

      <footer className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-[11px] text-slate-600 leading-relaxed">
        <strong className="text-slate-700 font-extrabold">Nota metodológica v1.1.3 ({metaPipeline.etiqueta_corte}):</strong>{' '}
        Muestra ENOE del INEGI auditada para personas con licenciatura terminada, jornada regular de al menos 24 horas semanales y piso salarial depurado de $2,500 MXN constantes ({metaPipeline.etiqueta_pesos_base}). El salario consolidado pondera los años de cierre ({ventanas.cierreTexto}, corte {metaPipeline.etiqueta_corte}). <strong>Formalidad Oficial INEGI</strong> sigue el criterio oficial del instituto que incluye subordinados con prestaciones e independientes registrados. <strong>Empleo Estable con Prestaciones</strong> y <strong>Cobertura Contractual Subordinada</strong> miden prestaciones patronales en asalariados. Las <strong>Canastas Básicas</strong> usan la línea de pobreza urbana INEGI, el <strong>Embudo Universitario</strong> proviene de ANUIES, el índice de <strong>Riesgo frente a IA en México</strong> evalúa 7 factores laborales nacionales (evaluación normativa y tecnológica actualizada a diciembre de 2026) y la <strong>Radiografía de Costos Ocultos (2026)</strong> es una reconstrucción empírica de precios y tarifas vigentes en México.
      </footer>

    </div>
  );
}
