"use client";

import React, { useEffect, useId, useState, useMemo, useRef } from 'react';
import {
  REGIONES_ORDEN,
  ESTADOS_POR_REGION,
  EVENTO_DATOS_ACTUALIZADOS,
  META_PIPELINE_FALLBACK,
  BenchmarksPrepaMap,
  MetaPipelineInfo,
  CodigoGenero,
  RegionClave,
  PrediccionRoiRow,
  construirBenchmarksPrepaMap,
  calcularVentanasTemporales,
  calcularSueldoConsolidadoCelda,
  clasificarTendenciaRealDinamica,
  normalizarRegion,
  numSeguro
} from '@/lib/dataroiEngine';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceArea,
  LabelList
} from 'recharts';
import MicroAyuda from '@/components/MicroAyuda';
import {
  TrendingUp, TrendingDown, Minus, Activity, Loader2, MapPin,
  Microscope, AlertCircle, Info
} from 'lucide-react';

export { ESTADOS_POR_REGION };
export type ModoGeneroEstricto = 'total' | 'mujeres' | 'hombres';

interface TooltipEntryGrafica {
  dataKey?: string | number;
  value?: number | string | Array<number | string> | null;
}

interface CustomTooltipGraficaProps {
  active?: boolean;
  payload?: TooltipEntryGrafica[];
  label?: string | number;
  etiquetaPesos: string;
  esCorteParcial: boolean;
  ultimoAnio: number;
  mesesParcial: string;
}

interface LabelListGraficaProps {
  x?: number | string;
  y?: number | string;
  index?: number;
  value?: number | string | boolean | null;
}

const formatoMoneda = (valor: number | string | null | undefined) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(Number(valor) || 0);

const formatoTickExacto5k = (valor: number | string | null | undefined) => {
  const n = Number(valor) || 0;
  if (n === 0) return '$0';
  return `$${Math.round(n / 1000)}k`;
};

const formatoMonedaCorta = (valor: number | string | null | undefined) => {
  const n = Number(valor) || 0;
  return n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`;
};

const CustomTooltip = ({ active, payload, label, etiquetaPesos, esCorteParcial, ultimoAnio, mesesParcial }: CustomTooltipGraficaProps) => {
  const entradasCrudas = (payload || []).filter(
    p => p.dataKey !== 'rangoPrima' && p.dataKey !== 'rangoDeficit' && p.dataKey !== 'veloPrepa'
  );
  const itemLic =
    entradasCrudas.find(p => p.dataKey === 'licSolida' && p.value != null) ||
    entradasCrudas.find(p => p.dataKey === 'licParcial' && p.value != null);
  const itemPrepa = entradasCrudas.find(p => p.dataKey === 'Base Preparatoria' && p.value != null);
  const entradasSerie = [itemLic, itemPrepa].filter((e): e is TooltipEntryGrafica => Boolean(e));

  if (active && entradasSerie.length) {
    const valLic = Number(itemLic?.value || 0);
    const valPrepa = Number(itemPrepa?.value || 0);
    const diffMes = valLic - valPrepa;
    const primaPct = valPrepa > 0 && valLic > 0 ? Math.round((diffMes / valPrepa) * 100) : null;
    const etiquetaAnio = esCorteParcial && Number(label) === ultimoAnio ? `${label}* (${mesesParcial})` : String(label);

    return (
      <div className="bg-slate-900/95 backdrop-blur-md p-3 border border-slate-700 shadow-2xl rounded-2xl z-50 w-[205px] sm:w-auto sm:min-w-[235px] text-white">
        <p className="font-black text-slate-200 mb-2 border-b border-slate-700/80 pb-1.5 text-xs uppercase tracking-wider flex items-center justify-between gap-2">
          <span>Corte ENOE {etiquetaAnio}</span>
          <span className="text-[11px] font-bold text-blue-300">{etiquetaPesos}</span>
        </p>
        {entradasSerie.map((entry, index: number) => {
          if (entry.value == null || Array.isArray(entry.value)) return null;
          const esPrepa = entry.dataKey === 'Base Preparatoria';
          return (
            <div
              key={index}
              className={`text-xs font-medium mb-1.5 flex items-center justify-between gap-4 ${
                esPrepa ? 'pt-1.5 mt-1.5 border-t border-dashed border-slate-700 text-amber-300' : 'text-white'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: esPrepa ? '#D97706' : '#2563EB' }}
                />
                {esPrepa ? 'Solo preparatoria:' : 'Salario licenciatura:'}
              </span>
              <span className="font-black">{formatoMoneda(entry.value)}</span>
            </div>
          );
        })}

        {primaPct !== null && (
          <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-300 font-semibold">Prima Universitaria:</span>
            <span className={`font-black px-2 py-0.5 rounded-md ${
              diffMes >= 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300'
            }`}>
              {diffMes >= 0 ? `+${formatoMoneda(diffMes)} (+${primaPct}%)` : `${formatoMoneda(diffMes)} (${primaPct}%)`}
            </span>
          </div>
        )}
      </div>
    );
  }
  return null;
};

export interface SueldoRegionalItem {
  region: string;
  sueldoCarrera: number;
  sueldoPrepa: number;
  formalidadPrepaPct: number;
  premioPct: number;
  pea: number;
  tasaDesempleo: number;
  saturacion: number;
  tendenciaCodigo: 'crecimiento' | 'estable' | 'ajuste' | 'volatil';
  sinMuestraRegional: boolean;
}

export interface PuntoAnualRealItem {
  anio: number;
  sueldoLic: number | null;
  sueldoPrepa: number | null;
  pea: number;
}

export interface ResumenMercadoRegion {
  sueldoActivo: number;
  sueldoNacionalBase: number;
  sueldoPrepaActivo: number;
  premioVsPrepaPct: number;
  gananciaAnualExtra: number;
  poblacionActiva: number;
  desempleadosActivos: number;
  tasaDesempleo: number;
  saturacion: number;
  proporcionMujeresNacional: number;
  tendenciaEtiqueta: string;
  tendenciaCodigo: 'crecimiento' | 'estable' | 'ajuste' | 'volatil';
  isStem: boolean;
  usandoFallbackNacional: boolean;
  comparativaRegiones: SueldoRegionalItem[];
  serieAnualReal: PuntoAnualRealItem[];
  rangoAniosTexto?: string;
  cierreTexto?: string;
  etiquetaCorte?: string;
  etiquetaPesosBase?: string;
}

export default function GraficaPredictiva({
  cve_carrera,
  regionActiva = 'nacional',
  modoGenero = 'total',
  benchmarksPrepaExterno,
  metaPipelineExterno,
  prediccionesExternas,
  versionCorte,
  onStatsChange
}: {
  cve_carrera: string;
  regionActiva?: string;
  modoGenero?: ModoGeneroEstricto;
  mapaKishPorRegion?: Record<string, number>;
  benchmarksPrepaExterno?: BenchmarksPrepaMap | null;
  metaPipelineExterno?: MetaPipelineInfo | null;
  prediccionesExternas?: PrediccionRoiRow[] | null;
  versionCorte?: string;
  onStatsChange?: (stats: ResumenMercadoRegion) => void;
}) {
  const uidSvg = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const idGradPrima = `grad-lic-prima-${uidSvg}`;
  const idGradDeficit = `grad-lic-deficit-${uidSvg}`;
  const idGradPrepa = `grad-prepa-velo-${uidSvg}`;
  const idSombraLic = `sombra-curva-lic-${uidSvg}`;

  const [rawDataApi, setRawDataApi] = useState<PrediccionRoiRow[]>([]);
  const [prepaMapLocal, setPrepaMapLocal] = useState<BenchmarksPrepaMap | null>(null);
  const [metaLocal, setMetaLocal] = useState<MetaPipelineInfo>(META_PIPELINE_FALLBACK);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [reloadTick, setReloadTick] = useState(0);

  const ultimaFirmaEmitidaRef = useRef<string>('');
  const fetchKey = `${cve_carrera}|${reloadTick}`;

  const rawDataExterno = useMemo<PrediccionRoiRow[]>(() => {
    if (!Array.isArray(prediccionesExternas)) return [];
    return prediccionesExternas.map(row => ({
      ...row,
      cve_ent: normalizarRegion(row.cve_ent),
      sexo: Number(row.sexo ?? 0),
      anio: Number(row.anio)
    }));
  }, [prediccionesExternas]);

  useEffect(() => {
    const onDataUpdated = () => setReloadTick(t => t + 1);
    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
    return () => window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDataUpdated);
  }, []);

  useEffect(() => {
    if (Array.isArray(prediccionesExternas)) return;

    let cancelado = false;
    async function fetchPrediccionesDesdeApi() {
      try {
        const qs = new URLSearchParams();
        if (versionCorte) qs.set('corte', versionCorte);
        if (reloadTick > 0) qs.set('v', String(reloadTick));
        const qStr = qs.toString();
        const url = `/api/datos/carrera/${encodeURIComponent(cve_carrera)}${qStr ? `?${qStr}` : ''}`;
        const res = await fetch(url, reloadTick > 0 ? { cache: 'no-store' } : undefined);
        if (!res.ok) {
          if (!cancelado) setLoadedKey(fetchKey);
          return;
        }
        const data = await res.json();
        if (cancelado) return;

        const datosLimpios: PrediccionRoiRow[] = ((data?.prediccionesCarrera || []) as PrediccionRoiRow[]).map(row => ({
          ...row,
          cve_ent: normalizarRegion(row.cve_ent),
          sexo: Number(row.sexo ?? 0),
          anio: Number(row.anio)
        }));
        const metaInfo: MetaPipelineInfo = data?.metaPipeline || META_PIPELINE_FALLBACK;

        setRawDataApi(datosLimpios);
        setMetaLocal(metaInfo);

        if (!benchmarksPrepaExterno && Array.isArray(data?.prepaRows)) {
          const ventanasPre = calcularVentanasTemporales(
            datosLimpios.map(r => r.anio),
            metaInfo
          );
          setPrepaMapLocal(
            construirBenchmarksPrepaMap(
              data.prepaRows,
              ventanasPre,
              Array.isArray(data?.satPrepaRows) ? data.satPrepaRows : undefined
            )
          );
        }
        setLoadedKey(fetchKey);
      } catch {
        if (!cancelado) setLoadedKey(fetchKey);
      }
    }
    fetchPrediccionesDesdeApi();
    return () => {
      cancelado = true;
    };
  }, [cve_carrera, reloadTick, fetchKey, versionCorte, prediccionesExternas, benchmarksPrepaExterno]);

  const rawData = Array.isArray(prediccionesExternas) ? rawDataExterno : rawDataApi;
  const loading = !Array.isArray(prediccionesExternas) && loadedKey !== fetchKey;

  const metaActiva = metaPipelineExterno || metaLocal;
  const benchPrepaMapActivo = benchmarksPrepaExterno || prepaMapLocal;

  const {
    chartData,
    ticksEjeY,
    maxTickY,
    nombreLineaActiva,
    isStem,
    resumen,
    usandoFallbackNacional,
    muestraModeradaAviso,
    ventanas,
    esCorteParcial,
    mesesParcial,
    indiceUltimoValido,
    ultimoPuntoGrafica,
    ultimoValorGrafica,
    ultimoValorPrepaGrafica,
    indiceUltimoPrepa,
    etiquetasCercanasFinal,
    premioUltimoPuntoPct,
    penultimoAnioParcial
  } = useMemo(() => {
    const targetSexo: CodigoGenero = modoGenero === 'hombres' ? 1 : modoGenero === 'mujeres' ? 2 : 0;
    const regNorm: RegionClave = normalizarRegion(regionActiva);
    const v = calcularVentanasTemporales(rawData.map(r => r.anio), metaActiva);

    const obtenerPrepaZona = (zona: RegionClave, sx: CodigoGenero) => {
      const regData = benchPrepaMapActivo?.[zona] || benchPrepaMapActivo?.nacional;
      if (regData) {
        return {
          sueldo: regData.sueldo_prepa[sx] || regData.sueldo_prepa[0] || 0,
          formalidad: regData.formalidad_prepa_pct[sx] || regData.formalidad_prepa_pct[0] || 0,
          historico: regData.historico_por_sexo[sx] || regData.historico_por_sexo[0] || {}
        };
      }
      return { sueldo: 0, formalidad: 0, historico: {} as Record<number, number> };
    };

    const extraerSerieZona = (zona: RegionClave, sx: CodigoGenero) => {
      const directas = rawData.filter(r => r.cve_ent === zona && r.sexo === sx);
      if (directas.length > 0) return directas;
      if (sx === 0) {
        return rawData.filter(r => r.cve_ent === zona && (r.sexo === 1 || r.sexo === 2));
      }
      return [];
    };

    const filasNac = extraerSerieZona('nacional', targetSexo);
    const sueldoNacionalBase = calcularSueldoConsolidadoCelda(filasNac, v);

    const filasNacEmp = filasNac.filter(r => v.aniosEmpleo.includes(r.anio));
    const loteNacEmp = filasNacEmp.length > 0 ? filasNacEmp : filasNac;
    const sumaPeaNac = loteNacEmp.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0);
    const sumaDesNac = loteNacEmp.reduce((a, b) => a + numSeguro(b.desempleados_reales, 0), 0);
    const desempleoNacionalBase = sumaPeaNac > 0 ? Math.max(0, (sumaDesNac / sumaPeaNac) * 100) : 3.2;

    const filasNacConSat = filasNac.filter(r => numSeguro(r.indice_saturacion_pct, 0) > 5);
    const saturacionNacionalBase = filasNacConSat.length > 0
      ? filasNacConSat.reduce((acc, c) => acc + numSeguro(c.indice_saturacion_pct, 92), 0) / filasNacConSat.length
      : 92;

    const tendenciaNacionalBase = clasificarTendenciaRealDinamica(filasNac, v);

    const comparativaRegiones: SueldoRegionalItem[] = REGIONES_ORDEN.map(zona => {
      const serieZ = extraerSerieZona(zona, targetSexo);
      const serieZEmp = serieZ.filter(r => v.aniosEmpleo.includes(r.anio));
      const lotePeaZ = serieZEmp.length > 0 ? serieZEmp : serieZ;

      const peaZ = lotePeaZ.length > 0
        ? Math.round(lotePeaZ.reduce((acc, c) => acc + numSeguro(c.poblacion_activa_total, 0), 0) / lotePeaZ.length)
        : 0;

      const sumaPeaZ = lotePeaZ.reduce((acc, c) => acc + numSeguro(c.poblacion_activa_total, 0), 0);
      const sumaDesZ = lotePeaZ.reduce((acc, c) => acc + numSeguro(c.desempleados_reales, 0), 0);
      const tasaDesempleoZ = sumaPeaZ > 0 ? Math.max(0, (sumaDesZ / sumaPeaZ) * 100) : desempleoNacionalBase;

      const filaRecZ = serieZ.find(r => r.anio === v.anioMax) || serieZ[serieZ.length - 1];
      const satRawZ = numSeguro(filaRecZ?.indice_saturacion_pct, 0);
      const saturacionZ = satRawZ > 5 ? satRawZ : saturacionNacionalBase;

      const tendenciaZ = serieZ.length >= 4
        ? clasificarTendenciaRealDinamica(serieZ, v)
        : tendenciaNacionalBase;

      const sueldoObsZ = calcularSueldoConsolidadoCelda(serieZ, v, 0);
      const sinMuestraRegional = zona !== 'nacional' && (sueldoObsZ <= 0 || serieZ.length === 0);
      const sueldoZ = sueldoObsZ > 0 ? sueldoObsZ : sueldoNacionalBase;

      const prepaZObj = obtenerPrepaZona(zona, targetSexo);
      const prepaZ = prepaZObj.sueldo;
      const premioZ = prepaZ > 0 && sueldoZ > 0
        ? Number((((sueldoZ - prepaZ) / prepaZ) * 100).toFixed(1))
        : 0;

      return {
        region: zona,
        sueldoCarrera: sueldoZ,
        sueldoPrepa: prepaZ,
        formalidadPrepaPct: prepaZObj.formalidad,
        premioPct: premioZ,
        pea: peaZ,
        tasaDesempleo: Number(tasaDesempleoZ.toFixed(1)),
        saturacion: Math.round(saturacionZ),
        tendenciaCodigo: tendenciaZ.codigo,
        sinMuestraRegional
      };
    });

    const nacH = extraerSerieZona('nacional', 1).filter(r => v.aniosEmpleo.includes(r.anio));
    const nacM = extraerSerieZona('nacional', 2).filter(r => v.aniosEmpleo.includes(r.anio));
    const pobNacH = nacH.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0);
    const pobNacM = nacM.reduce((a, b) => a + numSeguro(b.poblacion_activa_total, 0), 0);
    const proporcionMujeresNacional = (pobNacH + pobNacM) > 0 ? pobNacM / (pobNacH + pobNacM) : 0.5;

    let filasCandidatas = extraerSerieZona(regNorm, targetSexo);
    let fallbackNacional = false;

    if (regNorm !== 'nacional' && filasCandidatas.filter(r => numSeguro(r.sueldo_promedio_mensual, 0) > 0).length < 3) {
      filasCandidatas = filasNac;
      fallbackNacional = true;
    }

    const prepaActivaObj = obtenerPrepaZona(regNorm, targetSexo);
    const etiquetaLinea = 'Salario licenciatura';

    const porAnio: Record<number, {
      anio: number;
      sueldoProd: number;
      pobConSueldo: number;
      pobTotal: number;
      desTotal: number;
      satProd: number;
      pobConSat: number;
      isStem: boolean;
    }> = {};

    v.aniosOrdenados.forEach(a => {
      porAnio[a] = {
        anio: a,
        sueldoProd: 0, pobConSueldo: 0, pobTotal: 0, desTotal: 0, satProd: 0, pobConSat: 0,
        isStem: false
      };
    });

    filasCandidatas.forEach(row => {
      const a = Number(row.anio);
      if (!porAnio[a]) return;

      if (row.is_stem) porAnio[a].isStem = true;
      const pobReal = numSeguro(row.poblacion_activa_total, 0);
      const des = numSeguro(row.desempleados_reales, 0);
      const sat = numSeguro(row.indice_saturacion_pct, 0);
      const sueldo = numSeguro(row.sueldo_promedio_mensual, 0);

      porAnio[a].pobTotal += pobReal;
      porAnio[a].desTotal += des;

      if (sat > 5 && pobReal > 0) {
        porAnio[a].satProd += sat * pobReal;
        porAnio[a].pobConSat += pobReal;
      }

      if (sueldo > 0) {
        const pobPeso = Math.max(1, pobReal);
        porAnio[a].sueldoProd += sueldo * pobPeso;
        porAnio[a].pobConSueldo += pobPeso;
      }
    });

    const itemsOrdenados = Object.values(porAnio).sort((a, b) => a.anio - b.anio);
    const carreraEsStem = itemsOrdenados.some(item => item.isStem);

    const dataArray = itemsOrdenados.map(item => {
      const sueldoAnio = item.pobConSueldo > 0 ? Math.round(item.sueldoProd / item.pobConSueldo) : null;
      const prepaAnio = prepaActivaObj.historico[item.anio] ?? (prepaActivaObj.sueldo > 0 ? prepaActivaObj.sueldo : null);

      const rangoPrima =
        sueldoAnio != null && prepaAnio != null
          ? [prepaAnio, Math.max(sueldoAnio, prepaAnio)]
          : null;
      const rangoDeficit =
        sueldoAnio != null && prepaAnio != null
          ? [Math.min(sueldoAnio, prepaAnio), prepaAnio]
          : null;
      const veloPrepa =
        prepaAnio != null
          ? [0, sueldoAnio != null ? Math.min(prepaAnio, sueldoAnio) : prepaAnio]
          : null;

      return {
        anio: item.anio,
        [etiquetaLinea]: sueldoAnio,
        'Base Preparatoria': prepaAnio,
        rangoPrima,
        rangoDeficit,
        veloPrepa,
        _pob: item.pobTotal,
        _des: item.desTotal,
        _sat: item.pobConSat > 0 ? item.satProd / item.pobConSat : saturacionNacionalBase
      };
    });

    const maxValGrafica = Math.max(
      20000,
      ...dataArray.flatMap(d => [
        typeof d[etiquetaLinea] === 'number' ? Number(d[etiquetaLinea]) : 0,
        typeof d['Base Preparatoria'] === 'number' ? Number(d['Base Preparatoria']) : 0
      ])
    );

    const esCorteParcial = metaActiva.ultimo_trimestre > 0 && metaActiva.ultimo_trimestre < 4;
    const dataArrayConSegmentos = dataArray.map((d, idx) => {
      const esUltimoAnio = esCorteParcial && d.anio === metaActiva.ultimo_anio;
      const esPenultimoAnio = esCorteParcial && idx === dataArray.length - 2;
      return {
        ...d,
        licSolida: esUltimoAnio ? null : d[etiquetaLinea],
        licParcial: esUltimoAnio || esPenultimoAnio ? d[etiquetaLinea] : null
      };
    });

    const serieAnualReal: PuntoAnualRealItem[] = dataArrayConSegmentos.map(d => ({
      anio: Number(d.anio),
      sueldoLic: d[etiquetaLinea] != null ? Number(d[etiquetaLinea]) : null,
      sueldoPrepa: d['Base Preparatoria'] != null ? Number(d['Base Preparatoria']) : null,
      pea: Math.round(Number(d._pob || 0))
    }));

    const tendencia = clasificarTendenciaRealDinamica(
      dataArrayConSegmentos.map(d => ({ anio: d.anio, sueldo: d[etiquetaLinea] })),
      v
    );

    const techo5k = Math.max(25000, Math.ceil((maxValGrafica + 1500) / 5000) * 5000);
    const ticks5k: number[] = [];
    for (let t = 0; t <= techo5k; t += 5000) {
      ticks5k.push(t);
    }

    const itemRegionActiva = comparativaRegiones.find(c => c.region === regNorm);
    const puntosVentana = dataArrayConSegmentos.filter(d => v.aniosEmpleo.includes(d.anio) && d._pob > 0);
    const loteConsolidado = puntosVentana.length > 0 ? puntosVentana : dataArrayConSegmentos.filter(d => d._pob > 0);

    const sueldoActivo = itemRegionActiva?.sueldoCarrera || sueldoNacionalBase;
    const sueldoPrepaActivo = itemRegionActiva?.sueldoPrepa || prepaActivaObj.sueldo;
    const premioVsPrepaPct = itemRegionActiva?.premioPct || 0;
    const gananciaAnualExtra = (sueldoActivo - sueldoPrepaActivo) * 12;

    const pobActiva = loteConsolidado.length > 0
      ? Math.round(loteConsolidado.reduce((acc, d) => acc + d._pob, 0) / loteConsolidado.length)
      : 0;
    const sumaPea = loteConsolidado.reduce((acc, d) => acc + d._pob, 0);
    const sumaDes = loteConsolidado.reduce((acc, d) => acc + d._des, 0);
    const tasaDesempleo = sumaPea > 0 ? Math.max(0, (sumaDes / sumaPea) * 100) : 3.2;
    const desActivos = Math.round(pobActiva * (tasaDesempleo / 100));

    const puntoReciente = dataArrayConSegmentos.find(d => d.anio === v.anioMax) || dataArrayConSegmentos[dataArrayConSegmentos.length - 1];
    const saturacionActiva = puntoReciente?._sat > 5 ? puntoReciente._sat : saturacionNacionalBase;

    const statsObj: ResumenMercadoRegion = {
      sueldoActivo,
      sueldoNacionalBase,
      sueldoPrepaActivo,
      premioVsPrepaPct,
      gananciaAnualExtra,
      poblacionActiva: pobActiva,
      desempleadosActivos: desActivos,
      tasaDesempleo,
      saturacion: saturacionActiva,
      proporcionMujeresNacional,
      tendenciaEtiqueta: tendencia.etiqueta,
      tendenciaCodigo: tendencia.codigo,
      isStem: carreraEsStem,
      usandoFallbackNacional: fallbackNacional,
      comparativaRegiones,
      serieAnualReal,
      rangoAniosTexto: v.rangoTexto,
      cierreTexto: v.cierreTexto,
      etiquetaCorte: metaActiva.etiqueta_corte,
      etiquetaPesosBase: metaActiva.etiqueta_pesos_base
    };

    const mesesParcial =
      metaActiva.ultimo_trimestre === 1
        ? 'Ene–Mar'
        : metaActiva.ultimo_trimestre === 2
          ? 'Ene–Jun'
          : metaActiva.ultimo_trimestre === 3
            ? 'Ene–Sep'
            : 'Año completo';

    let indiceUltimoValido = -1;
    let indiceUltimoPrepa = -1;
    dataArrayConSegmentos.forEach((d, idx) => {
      if (d[etiquetaLinea] != null) indiceUltimoValido = idx;
      if (d['Base Preparatoria'] != null) indiceUltimoPrepa = idx;
    });
    const ultimoPuntoGrafica = indiceUltimoValido >= 0 ? dataArrayConSegmentos[indiceUltimoValido] : null;
    const ultimoValorGrafica =
      ultimoPuntoGrafica && ultimoPuntoGrafica[etiquetaLinea] != null
        ? Number(ultimoPuntoGrafica[etiquetaLinea])
        : null;
    const ultimoValorPrepaGrafica =
      ultimoPuntoGrafica && ultimoPuntoGrafica['Base Preparatoria'] != null
        ? Number(ultimoPuntoGrafica['Base Preparatoria'])
        : null;
    const etiquetasCercanasFinal =
      ultimoValorGrafica != null &&
      ultimoValorPrepaGrafica != null &&
      techo5k > 0 &&
      Math.abs(ultimoValorGrafica - ultimoValorPrepaGrafica) / techo5k < 0.14;
    const premioUltimoPuntoPct =
      ultimoValorGrafica != null && ultimoValorPrepaGrafica != null && ultimoValorPrepaGrafica > 0
        ? Math.round(((ultimoValorGrafica - ultimoValorPrepaGrafica) / ultimoValorPrepaGrafica) * 100)
        : Math.round(statsObj.premioVsPrepaPct);
    const penultimoAnioParcial =
      esCorteParcial && dataArrayConSegmentos.length >= 2 ? dataArrayConSegmentos[dataArrayConSegmentos.length - 2].anio : null;

    return {
      chartData: dataArrayConSegmentos,
      ticksEjeY: ticks5k,
      maxTickY: techo5k,
      nombreLineaActiva: etiquetaLinea,
      isStem: carreraEsStem,
      resumen: statsObj,
      usandoFallbackNacional: fallbackNacional,
      muestraModeradaAviso: pobActiva > 0 && pobActiva < 25000,
      ventanas: v,
      esCorteParcial,
      mesesParcial,
      indiceUltimoValido,
      ultimoPuntoGrafica,
      ultimoValorGrafica,
      ultimoValorPrepaGrafica,
      indiceUltimoPrepa,
      etiquetasCercanasFinal,
      premioUltimoPuntoPct,
      penultimoAnioParcial
    };
  }, [rawData, regionActiva, modoGenero, benchPrepaMapActivo, metaActiva]);

  useEffect(() => {
    if (!loading && onStatsChange && resumen.sueldoActivo > 0) {
      const firmaActual = JSON.stringify({
        s: resumen.sueldoActivo,
        sn: resumen.sueldoNacionalBase,
        sp: resumen.sueldoPrepaActivo,
        pob: resumen.poblacionActiva,
        des: resumen.desempleadosActivos,
        sat: Math.round(resumen.saturacion),
        corte: resumen.etiquetaCorte,
        reg: resumen.comparativaRegiones.map(r => `${r.sueldoCarrera}_${r.sueldoPrepa}_${r.formalidadPrepaPct}_${r.tasaDesempleo}_${r.saturacion}_${r.tendenciaCodigo}`),
        ser: resumen.serieAnualReal.map(x => `${x.anio}_${x.sueldoLic}_${x.sueldoPrepa}`)
      });
      if (ultimaFirmaEmitidaRef.current !== firmaActual) {
        ultimaFirmaEmitidaRef.current = firmaActual;
        onStatsChange(resumen);
      }
    }
  }, [loading, resumen, onStatsChange]);

  return (
    <div className="bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 h-full min-w-0 flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4 pb-3.5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base md:text-lg font-black text-slate-900 tracking-tight">
                Evolución salarial real vs. solo preparatoria ({ventanas.rangoTexto})
              </h2>
              {isStem && (
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] px-2 py-0.5 rounded-md font-bold flex items-center gap-1">
                  <Microscope className="w-3 h-3" /> STEM
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              La franja sombreada marca cuánto paga de más (o de menos) la licenciatura frente a quienes solo estudiaron preparatoria ({metaActiva.etiqueta_pesos_base}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {resumen.tendenciaCodigo === 'crecimiento' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                <TrendingUp className="w-3.5 h-3.5" /> Tendencia real: En crecimiento
              </span>
            )}
            {resumen.tendenciaCodigo === 'estable' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                <Minus className="w-3.5 h-3.5" /> Tendencia real: Estable
              </span>
            )}
            {resumen.tendenciaCodigo === 'ajuste' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <TrendingDown className="w-3.5 h-3.5" /> Tendencia real: En ajuste
              </span>
            )}
            {resumen.tendenciaCodigo === 'volatil' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <Activity className="w-3.5 h-3.5" /> Tendencia real: Volátil
              </span>
            )}
          </div>
        </div>

        {!loading && ultimoPuntoGrafica && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div
              data-ultimo-dato="true"
              data-ultimo-salario={ultimoValorGrafica ?? resumen.sueldoActivo}
              data-ultimo-prepa={ultimoValorPrepaGrafica ?? ''}
              data-ultimo-premio={premioUltimoPuntoPct}
              className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50/80 border border-blue-200/80 text-slate-900"
            >
              <span className="font-bold text-blue-800">
                Último dato ({esCorteParcial && Number(ultimoPuntoGrafica.anio) === metaActiva.ultimo_anio ? `${ultimoPuntoGrafica.anio}*` : ultimoPuntoGrafica.anio}):
              </span>
              <strong className="font-black text-slate-950 tabular-nums">
                {formatoMoneda(ultimoValorGrafica ?? resumen.sueldoActivo)}/mes
              </strong>
              <span
                title={
                  ultimoValorPrepaGrafica != null
                    ? `Comparado contra solo preparatoria de ${ultimoPuntoGrafica.anio}: ${formatoMoneda(ultimoValorPrepaGrafica)}/mes`
                    : undefined
                }
                className={`font-black px-2 py-0.5 rounded-md text-[11px] tabular-nums ${
                  premioUltimoPuntoPct >= 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {premioUltimoPuntoPct >= 0 ? `+${premioUltimoPuntoPct}%` : `${premioUltimoPuntoPct}%`} vs. Prepa
              </span>
            </div>

            {esCorteParcial && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 ml-auto">
                <span>{metaActiva.ultimo_anio}* · {mesesParcial} (corte parcial)</span>
              </span>
            )}
          </div>
        )}

        {usandoFallbackNacional && !loading && (
          <div className="mb-3 flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-600">
            <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>
              <strong>Serie estabilizada:</strong> Muestra regional anual acotada. Se muestra la trayectoria consolidada Nacional.
            </span>
          </div>
        )}
      </div>

      <div className="h-[300px] md:h-[320px] w-full min-w-0 relative">
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 z-10">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-2" />
            <p className="text-xs text-slate-500 font-medium">Procesando serie histórica…</p>
          </div>
        )}

        {chartData.length > 0 && !loading ? (
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={260}
            initialDimension={{ width: 640, height: 300 }}
          >
            <ComposedChart data={chartData} margin={{ top: 26, right: 32, left: 2, bottom: 8 }}>
              <defs>
                <linearGradient id={idGradPrima} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity={0.26} />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id={idGradDeficit} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E11D48" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#FB7185" stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id={idGradPrepa} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
                </linearGradient>
                <filter id={idSombraLic} x="-10%" y="-10%" width="120%" height="130%">
                  <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#2563EB" floodOpacity="0.20" />
                </filter>
              </defs>

              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />

              {esCorteParcial && penultimoAnioParcial !== null && (
                <ReferenceArea
                  x1={penultimoAnioParcial}
                  x2={metaActiva.ultimo_anio}
                  fill="#F1F5F9"
                  fillOpacity={0.65}
                  stroke="none"
                />
              )}

              <XAxis
                dataKey="anio"
                interval={0}
                tickFormatter={(val) =>
                  esCorteParcial && Number(val) === metaActiva.ultimo_anio ? `${val}*` : String(val)
                }
                tick={{ fill: '#334155', fontSize: 12, fontWeight: 700 }}
                tickLine={false}
                axisLine={false}
                dy={8}
              />
              <YAxis
                domain={[0, maxTickY]}
                ticks={ticksEjeY}
                tickFormatter={formatoTickExacto5k}
                width={46}
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: false }}
                content={
                  <CustomTooltip
                    etiquetaPesos={metaActiva.etiqueta_pesos_base}
                    esCorteParcial={esCorteParcial}
                    ultimoAnio={metaActiva.ultimo_anio}
                    mesesParcial={mesesParcial}
                  />
                }
                cursor={{ stroke: '#94A3B8', strokeWidth: 1.5, strokeDasharray: '4 4' }}
              />
              <Legend
                content={() => (
                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pt-3 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-blue-700">
                      <span className="w-4 h-0.5 bg-blue-600 inline-block" aria-hidden="true" />
                      <span>{nombreLineaActiva}</span>
                      {esCorteParcial && <span className="text-[11px] font-semibold text-slate-600">(punteado = parcial)</span>}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-700">
                      <span className="w-4 border-t-2 border-dashed border-amber-600 inline-block" aria-hidden="true" />
                      <span>Solo preparatoria (Real {ventanas.rangoTexto})</span>
                    </span>
                  </div>
                )}
              />

              <Area
                type="monotone"
                dataKey="veloPrepa"
                stroke="none"
                fill={`url(#${idGradPrepa})`}
                fillOpacity={1}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
                connectNulls={false}
              />

              <Area
                type="monotone"
                dataKey="rangoPrima"
                stroke="none"
                fill={`url(#${idGradPrima})`}
                fillOpacity={1}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
                connectNulls={false}
              />

              <Area
                type="monotone"
                dataKey="rangoDeficit"
                stroke="none"
                fill={`url(#${idGradDeficit})`}
                fillOpacity={1}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
                connectNulls={false}
              />

              <Line
                type="monotone"
                dataKey="licSolida"
                stroke="#2563EB"
                strokeWidth={3.5}
                filter={`url(#${idSombraLic})`}
                dot={{ r: 4.5, strokeWidth: 2.2, stroke: '#2563EB', fill: '#FFFFFF' }}
                activeDot={{ r: 7, stroke: '#FFFFFF', strokeWidth: 2.5, fill: '#2563EB' }}
                name={nombreLineaActiva}
                isAnimationActive={false}
                connectNulls
              >
                {!esCorteParcial && (
                  <LabelList
                    dataKey="licSolida"
                    content={(props: LabelListGraficaProps) => {
                      if (props.index !== indiceUltimoValido || props.value == null) return null;
                      const xPos = Number(props.x || 0) - 4;
                      const licMenorQuePrepa =
                        ultimoValorGrafica != null &&
                        ultimoValorPrepaGrafica != null &&
                        ultimoValorGrafica < ultimoValorPrepaGrafica;
                      const yPos =
                        etiquetasCercanasFinal && licMenorQuePrepa
                          ? Number(props.y || 0) + 18
                          : Math.max(14, Number(props.y || 0) - 10);
                      return (
                        <text
                          x={xPos}
                          y={yPos}
                          textAnchor="end"
                          fill="#1E3A8A"
                          stroke="#FFFFFF"
                          strokeWidth={3}
                          paintOrder="stroke"
                          fontSize={11}
                          fontWeight={800}
                        >
                          {formatoMonedaCorta(typeof props.value === 'boolean' ? null : props.value)}
                        </text>
                      );
                    }}
                  />
                )}
              </Line>

              {esCorteParcial && (
                <Line
                  type="monotone"
                  dataKey="licParcial"
                  stroke="#2563EB"
                  strokeWidth={3.2}
                  strokeDasharray="6 4"
                  dot={{ r: 4.5, strokeWidth: 2.2, stroke: '#2563EB', fill: '#EFF6FF' }}
                  activeDot={{ r: 7, stroke: '#FFFFFF', strokeWidth: 2.5, fill: '#2563EB' }}
                  legendType="none"
                  name={nombreLineaActiva}
                  isAnimationActive={false}
                  connectNulls
                >
                  <LabelList
                    dataKey="licParcial"
                    content={(props: LabelListGraficaProps) => {
                      if (props.index !== indiceUltimoValido || props.value == null) return null;
                      const xPos = Number(props.x || 0) - 4;
                      const licMenorQuePrepa =
                        ultimoValorGrafica != null &&
                        ultimoValorPrepaGrafica != null &&
                        ultimoValorGrafica < ultimoValorPrepaGrafica;
                      const yPos =
                        etiquetasCercanasFinal && licMenorQuePrepa
                          ? Number(props.y || 0) + 18
                          : Math.max(14, Number(props.y || 0) - 10);
                      return (
                        <text
                          x={xPos}
                          y={yPos}
                          textAnchor="end"
                          fill="#1E3A8A"
                          stroke="#FFFFFF"
                          strokeWidth={3}
                          paintOrder="stroke"
                          fontSize={11}
                          fontWeight={800}
                        >
                          {formatoMonedaCorta(typeof props.value === 'boolean' ? null : props.value)}
                        </text>
                      );
                    }}
                  />
                </Line>
              )}

              <Line
                type="monotone"
                dataKey="Base Preparatoria"
                stroke="#D97706"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={{ r: 3.5, strokeWidth: 1.8, stroke: '#D97706', fill: '#FFFBEB' }}
                activeDot={{ r: 5.5, stroke: '#FFFFFF', strokeWidth: 2, fill: '#D97706' }}
                name={`Solo preparatoria (Real ${ventanas.rangoTexto})`}
                isAnimationActive={false}
                connectNulls={false}
              >
                <LabelList
                  dataKey="Base Preparatoria"
                  content={(props: LabelListGraficaProps) => {
                    if (props.index !== indiceUltimoPrepa || props.value == null) return null;
                    const xPos = Number(props.x || 0) - 4;
                    const prepaArribaDeLic =
                      ultimoValorGrafica != null &&
                      ultimoValorPrepaGrafica != null &&
                      ultimoValorPrepaGrafica > ultimoValorGrafica;
                    const yPos =
                      etiquetasCercanasFinal && prepaArribaDeLic
                        ? Math.max(14, Number(props.y || 0) - 10)
                        : Number(props.y || 0) + 16;
                    return (
                      <text
                        x={xPos}
                        y={yPos}
                        textAnchor="end"
                        fill="#D97706"
                        stroke="#FFFFFF"
                        strokeWidth={3.5}
                        paintOrder="stroke"
                        fontSize={10.5}
                        fontWeight={800}
                      >
                        {formatoMonedaCorta(typeof props.value === 'boolean' ? null : props.value)}
                      </text>
                    );
                  }}
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          !loading && (
            <div className="h-full flex flex-col items-center justify-center text-slate-600 bg-slate-50 rounded-xl border border-dashed border-slate-300 p-6 text-center">
              <AlertCircle className="w-8 h-8 text-slate-500 mb-2" />
              <p className="text-sm font-semibold text-slate-700">Sin registros salariales para este filtro</p>
            </div>
          )
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
          <span>
            {muestraModeradaAviso
              ? 'Carrera con menos de 25,000 personas trabajando: la línea está suavizada para evitar brincos artificiales de la encuesta.'
              : 'Cifras ajustadas por inflación para comparar el poder de compra de años pasados con precios actuales.'}
          </span>
          <MicroAyuda termino="inpc" />
        </span>
        <span className="font-semibold text-slate-700">
          El sueldo superior promedia {ventanas.cierreTexto} ({metaActiva.etiqueta_corte}) y aquí ves cada año por separado.
        </span>
      </div>
    </div>
  );
}