"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import { obtenerSemaforoScoreDataROI } from '@/lib/excelReportGenerator';
import type { LaboratorioFilaItem } from '@/lib/dataroiServerData';
import {
  construirEtiquetasParetoDistintivas,
  truncarNombreCallout
} from '@/lib/paretoFrontier';

export type UnidadEjeLab = 'MXN' | '%' | 'estrato' | 'hrs' | 'personas' | 'pts';

export interface MetaEjeScatter {
  id: string;
  corto: string;
  unidad: UnidadEjeLab;
  unidadEje?: string;
}

export interface EtiquetaPlanoItem {
  texto: string;
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
  destacada?: boolean;
}

interface CajaRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface CalloutResuelto {
  cve: string;
  texto: string;
  pillOffsetX: number;
  pillOffsetY: number;
  pillW: number;
  pillH: number;
  rDot: number;
}

interface CalloutParetoResuelto {
  cve: string;
  texto: string;
  pillOffsetX: number;
  pillOffsetY: number;
  pillW: number;
  pillH: number;
  rDot: number;
  esFoco: boolean;
}

function cajasIntersectan(a: CajaRect, b: CajaRect, margen = 0): boolean {
  return !(
    a.right + margen <= b.left ||
    a.left - margen >= b.right ||
    a.bottom + margen <= b.top ||
    a.top - margen >= b.bottom
  );
}

function distanciaPuntoASegmento(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function segmentosIntersectan(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const orient = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qy - py) * (rx - qx) - (qx - px) * (ry - qy);
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function cajaCercaDeSegmento(
  box: CajaRect,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  margen = 7
): boolean {
  if (
    (x1 >= box.left - margen && x1 <= box.right + margen && y1 >= box.top - margen && y1 <= box.bottom + margen) ||
    (x2 >= box.left - margen && x2 <= box.right + margen && y2 >= box.top - margen && y2 <= box.bottom + margen)
  ) {
    return true;
  }
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const puntos: [number, number][] = [
    [cx, cy],
    [box.left, box.top],
    [box.right, box.top],
    [box.left, box.bottom],
    [box.right, box.bottom],
    [cx, box.top],
    [cx, box.bottom],
    [box.left, cy],
    [box.right, cy]
  ];
  if (puntos.some(([qx, qy]) => distanciaPuntoASegmento(qx, qy, x1, y1, x2, y2) < margen)) {
    return true;
  }
  return (
    segmentosIntersectan(box.left, box.top, box.right, box.top, x1, y1, x2, y2) ||
    segmentosIntersectan(box.left, box.bottom, box.right, box.bottom, x1, y1, x2, y2) ||
    segmentosIntersectan(box.left, box.top, box.left, box.bottom, x1, y1, x2, y2) ||
    segmentosIntersectan(box.right, box.top, box.right, box.bottom, x1, y1, x2, y2)
  );
}

function calcularLineaGuiaCallout(
  px: number,
  py: number,
  rDot: number,
  pillX: number,
  pillY: number,
  pillW: number,
  pillH: number,
  margenInicio = 3,
  umbralVisible = 6
) {
  const anchorX = Math.max(pillX + 6, Math.min(pillX + pillW - 6, px));
  const anchorY = Math.max(pillY + 4, Math.min(pillY + pillH - 4, py));
  const vdx = anchorX - px;
  const vdy = anchorY - py;
  const vLen = Math.hypot(vdx, vdy) || 1;
  return {
    startX: px + (vdx / vLen) * (rDot + margenInicio),
    startY: py + (vdy / vLen) * (rDot + margenInicio),
    anchorX,
    anchorY,
    visible: vLen > rDot + umbralVisible
  };
}

function calcularCajaEtiqueta(
  px: number,
  py: number,
  dx: number,
  dy: number,
  anchor: 'start' | 'end' | 'middle',
  texto: string,
  fontSize: number
): CajaRect {
  const ancho = Math.max(26, texto.length * fontSize * 0.59 + 8);
  const alto = fontSize + 5;
  const baselineY = py + dy;
  const xBase = px + dx;
  const left = anchor === 'start' ? xBase : anchor === 'end' ? xBase - ancho : xBase - ancho / 2;
  const top = baselineY - fontSize;
  return {
    left,
    top,
    right: left + ancho,
    bottom: top + alto
  };
}

interface PerifericaResuelta {
  cve: string;
  texto: string;
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
}

function unidadCortaEje(meta: MetaEjeScatter): string {
  if (meta.unidadEje) return meta.unidadEje;
  const unidad = meta.unidad;
  if (unidad === 'MXN') return 'MXN/mes';
  if (unidad === '%') return '%';
  if (unidad === 'estrato') return 'escala 1–4';
  if (unidad === 'hrs') return 'hrs/sem';
  if (unidad === 'pts') return '0–100 pts';
  return 'personas';
}

function renderFormaGrado(
  cx: number,
  cy: number,
  r: number,
  grado: string,
  fill: string,
  fillOpacity: number,
  stroke: string,
  strokeWidth: number,
  dataCve?: string
) {
  if (grado === 'B') {
    const side = r * 1.78;
    return (
      <rect
        data-scatter-dot={dataCve}
        x={cx - side / 2}
        y={cy - side / 2}
        width={side}
        height={side}
        rx={Math.min(2.6, side * 0.25)}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (grado === 'C') {
    const d = r * 1.24;
    return (
      <polygon
        data-scatter-dot={dataCve}
        points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  return (
    <circle
      data-scatter-dot={dataCve}
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      fillOpacity={fillOpacity}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  );
}

interface LaboratorioScatterChartProps {
  filasPlanoVisibles: LaboratorioFilaItem[];
  ejeXId: string;
  ejeYId: string;
  metaEjeX: MetaEjeScatter;
  metaEjeY: MetaEjeScatter;
  dominioX: [number, number];
  ticksX: number[];
  dominioY: [number, number];
  ticksY: number[];
  mediaXActual: number;
  mediaYActual: number;
  puntosLineaOLS: Record<string, number>[];
  mapaEtiquetasPlano: Map<string, EtiquetaPlanoItem>;
  carreraTocadaCve: string | null;
  carreraDestacadaCve: string;
  carreraHoverCve?: string | null;
  modoEstudio?: 'ols' | 'pareto';
  escalaX?: 'linear' | 'log';
  cvesFronteraPareto?: Set<string>;
  polilineaPareto?: LaboratorioFilaItem[];
  onToggleCarreraTocada: (cve: string) => void;
  formatearTick: (val: number, unidad: UnidadEjeLab) => string;
  formatearValor: (val: number | null | undefined, unidad: UnidadEjeLab) => string;
}

const CHART_MARGIN = { top: 24, right: 20, bottom: 22, left: 6 } as const;
const Y_AXIS_WIDTH = 54;
const X_AXIS_HEIGHT = 28;
const X_AXIS_PAD_LEFT = 10;
const X_AXIS_PAD_RIGHT = 12;

export default function LaboratorioScatterChart({
  filasPlanoVisibles,
  ejeXId,
  ejeYId,
  metaEjeX,
  metaEjeY,
  dominioX,
  ticksX,
  dominioY,
  ticksY,
  mediaXActual,
  mediaYActual,
  puntosLineaOLS,
  mapaEtiquetasPlano,
  carreraTocadaCve,
  carreraDestacadaCve,
  carreraHoverCve = null,
  modoEstudio = 'ols',
  escalaX = 'linear',
  cvesFronteraPareto,
  polilineaPareto = [],
  onToggleCarreraTocada,
  formatearTick,
  formatearValor
}: LaboratorioScatterChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 680, h: 330 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: rect.width, h: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const esPareto = modoEstudio === 'pareto';
  const claveFoco = carreraHoverCve || carreraTocadaCve || carreraDestacadaCve;
  const usaLogX = escalaX === 'log' && dominioX[0] > 0 && dominioX[1] > dominioX[0];

  const plotBounds = useMemo(() => {
    const plotLeft = CHART_MARGIN.left + Y_AXIS_WIDTH + X_AXIS_PAD_LEFT;
    const plotRight = Math.max(plotLeft + 110, boxSize.w - CHART_MARGIN.right - X_AXIS_PAD_RIGHT);
    const plotTop = CHART_MARGIN.top;
    const plotBottom = Math.max(plotTop + 100, boxSize.h - CHART_MARGIN.bottom - X_AXIS_HEIGHT);
    return { plotLeft, plotRight, plotTop, plotBottom };
  }, [boxSize]);

  const { calloutDestacado, etiquetasPerifericas, calloutsPareto, filasCapaSuperior } = useMemo(() => {
    const perifericas = new Map<string, PerifericaResuelta>();
    const paretoMap = new Map<string, CalloutParetoResuelto>();
    if (filasPlanoVisibles.length === 0) {
      return {
        calloutDestacado: null as CalloutResuelto | null,
        etiquetasPerifericas: perifericas,
        calloutsPareto: paretoMap,
        filasCapaSuperior: [] as LaboratorioFilaItem[]
      };
    }

    const { plotLeft, plotRight, plotTop, plotBottom } = plotBounds;
    const plotW = plotRight - plotLeft;
    const plotH = plotBottom - plotTop;
    const spanX = Math.max(0.0001, dominioX[1] - dominioX[0]);
    const spanY = Math.max(0.0001, dominioY[1] - dominioY[0]);
    const logMinX = usaLogX ? Math.log10(dominioX[0]) : 0;
    const logSpanX = usaLogX ? Math.max(0.0001, Math.log10(dominioX[1]) - logMinX) : 1;

    const toPxX = (v: number) => {
      if (usaLogX) {
        const safe = Math.max(dominioX[0], v);
        return plotLeft + ((Math.log10(safe) - logMinX) / logSpanX) * plotW;
      }
      return plotLeft + ((v - dominioX[0]) / spanX) * plotW;
    };
    const toPxY = (v: number) => plotBottom - ((v - dominioY[0]) / spanY) * plotH;

    const peas = filasPlanoVisibles.map(f => Number(f.pea_activa || 90));
    const minPea = Math.min(...peas);
    const maxPea = Math.max(...peas);

    const puntosPx = filasPlanoVisibles.map(f => {
      const vx = Number(f[ejeXId as keyof LaboratorioFilaItem] || 0);
      const vy = Number(f[ejeYId as keyof LaboratorioFilaItem] || 0);
      const pea = Number(f.pea_activa || 90);
      const normZ = maxPea > minPea ? 55 + ((pea - minPea) / (maxPea - minPea)) * (300 - 55) : 140;
      const rDot = Math.max(4.5, Math.min(10, Math.sqrt(normZ / Math.PI)));
      const enFrontera = Boolean(esPareto && cvesFronteraPareto?.has(f.cve_carrera));
      const esFoco = f.cve_carrera === claveFoco;
      const radioFinal = esPareto
        ? esFoco
          ? Math.max(7.2, Math.min(9.5, rDot + 1.5))
          : enFrontera
            ? Math.max(5.8, Math.min(8.2, rDot))
            : Math.max(4.0, Math.min(7.5, rDot * 0.85))
        : esFoco
          ? Math.max(8, rDot + 2)
          : rDot;
      const px = toPxX(vx);
      const py = toPxY(vy);
      return {
        cve: f.cve_carrera,
        fila: f,
        px,
        py,
        rDot: radioFinal,
        enFrontera,
        box: {
          left: px - radioFinal - 2,
          top: py - radioFinal - 2,
          right: px + radioFinal + 2,
          bottom: py + radioFinal + 2
        }
      };
    });

    const puntoMap = new Map(puntosPx.map(p => [p.cve, p]));

    // MODO PARETO: etiquetas anticolisión únicamente para carreras en la frontera (+ hover/foco)
    if (esPareto) {
      const fronteraOrdenada = polilineaPareto
        .map(f => puntoMap.get(f.cve_carrera))
        .filter((pt): pt is NonNullable<typeof pt> => Boolean(pt));

      const segmentosFrontera: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      for (let i = 0; i < fronteraOrdenada.length - 1; i++) {
        segmentosFrontera.push({
          x1: fronteraOrdenada[i].px,
          y1: fronteraOrdenada[i].py,
          x2: fronteraOrdenada[i + 1].px,
          y2: fronteraOrdenada[i + 1].py
        });
      }

      const ptFoco = claveFoco ? puntoMap.get(claveFoco) : undefined;
      const esAngosto = boxSize.w < 480;
      const maxLen = esAngosto ? 16 : 22;
      const fontSize = esAngosto ? 8.4 : 9.6;
      const pillH = esAngosto ? 17 : 20;

      const cajasOcupadas: CajaRect[] = [];
      const lineasGuiaOcupadas: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const cajasNodosFrontera = fronteraOrdenada.map(p => ({ cve: p.cve, box: p.box, px: p.px, py: p.py }));

      // Orden de prioridad: foco primero, luego extremos de la frontera, luego el resto alternando
      const ordenPrioridad: Array<{ pt: (typeof puntosPx)[number]; idxFrontera: number; esFoco: boolean }> = [];
      const agregados = new Set<string>();
      const pushSiNuevo = (pt: (typeof puntosPx)[number] | undefined, idxFrontera: number, esFoco: boolean) => {
        if (!pt || agregados.has(pt.cve)) return;
        agregados.add(pt.cve);
        ordenPrioridad.push({ pt, idxFrontera, esFoco });
      };

      if (ptFoco) {
        const idxF = fronteraOrdenada.findIndex(p => p.cve === ptFoco.cve);
        pushSiNuevo(ptFoco, idxF >= 0 ? idxF : 0, true);
      }
      if (fronteraOrdenada.length > 0) {
        pushSiNuevo(fronteraOrdenada[0], 0, false);
        pushSiNuevo(fronteraOrdenada[fronteraOrdenada.length - 1], fronteraOrdenada.length - 1, false);
      }
      for (let i = 1; i < fronteraOrdenada.length - 1; i++) {
        pushSiNuevo(fronteraOrdenada[i], i, false);
      }

      const etiquetasParetoMap = construirEtiquetasParetoDistintivas(
        ordenPrioridad.map(({ pt, esFoco }) => ({
          cve: pt.cve,
          nombre: pt.fila.nombre_carrera,
          maxLen: esFoco && !esAngosto ? 28 : maxLen
        }))
      );

      const radios = esAngosto ? [20, 30, 42, 56, 72, 90] : [24, 38, 54, 74, 96, 120];
      const margenCaja = esAngosto ? 6 : 5;
      const margenGuia = esAngosto ? 5 : 4;

      ordenPrioridad.forEach(({ pt, idxFrontera, esFoco }) => {
        const texto = etiquetasParetoMap.get(pt.cve) || truncarNombreCallout(pt.fila.nombre_carrera, esFoco && !esAngosto ? 28 : maxLen);
        const pillW = Math.min(
          plotW - 8,
          Math.max(
            esAngosto ? 52 : 68,
            Math.round(texto.length * (fontSize * (esAngosto ? 0.57 : 0.59)) + (esFoco ? (esAngosto ? 14 : 16) : (esAngosto ? 10 : 12)))
          )
        );
        const prefiereArriba = idxFrontera % 2 === 0;

        let mejorPuntaje = Number.POSITIVE_INFINITY;
        let mejorCx = pt.px;
        let mejorCy = pt.py + (prefiereArriba ? -28 : 28);
        let mejorCaja: CajaRect | null = null;
        let mejorGuia: ReturnType<typeof calcularLineaGuiaCallout> | null = null;

        const minCx = plotLeft + 4 + pillW / 2;
        const maxCx = plotRight - 4 - pillW / 2;
        const minCy = plotTop + 4 + pillH / 2;
        const maxCy = plotBottom - 4 - pillH / 2;

        const candidatosPos: Array<{ cx: number; cy: number }> = [];
        const vistosPos = new Set<string>();
        const pushCandidato = (rawCx: number, rawCy: number) => {
          const clampedCx = Math.max(minCx, Math.min(maxCx, rawCx));
          const clampedCy = Math.max(minCy, Math.min(maxCy, rawCy));
          const key = `${Math.round(clampedCx / 2)}_${Math.round(clampedCy / 2)}`;
          if (vistosPos.has(key)) return;
          vistosPos.add(key);
          candidatosPos.push({ cx: clampedCx, cy: clampedCy });
        };

        for (const radio of radios) {
          for (let i = 0; i < 16; i++) {
            const ang = (i * Math.PI * 2) / 16 + (prefiereArriba ? -Math.PI / 2 : Math.PI / 2);
            pushCandidato(
              pt.px + Math.cos(ang) * (radio + pillW * 0.28),
              pt.py + Math.sin(ang) * (radio + pillH * 0.22)
            );
          }
        }
        const dxsExtra = [0, -pillW * 0.4, pillW * 0.4, -pillW * 0.75, pillW * 0.75];
        const dysExtra = [-24, 24, -40, 40, -58, 58];
        for (const dx of dxsExtra) {
          for (const dy of dysExtra) {
            pushCandidato(pt.px + dx, pt.py + dy);
          }
        }

        for (const { cx: clampedCx, cy: clampedCy } of candidatosPos) {
          const pillX = clampedCx - pillW / 2;
          const pillY = clampedCy - pillH / 2;
          const caja: CajaRect = {
            left: pillX,
            top: pillY,
            right: pillX + pillW,
            bottom: pillY + pillH
          };

          // 1) Rechazo estricto de solape entre etiquetas (0 solapes garantizados)
          if (cajasOcupadas.some(c => cajasIntersectan(caja, c, margenCaja))) {
            continue;
          }

          // 2) Rechazo estricto si la nueva etiqueta cruza una línea guía ya colocada
          if (lineasGuiaOcupadas.some(g => cajaCercaDeSegmento(caja, g.x1, g.y1, g.x2, g.y2, margenGuia))) {
            continue;
          }

          const guia = calcularLineaGuiaCallout(pt.px, pt.py, pt.rDot, pillX, pillY, pillW, pillH);

          // 3) Rechazo estricto si la línea guía propia atraviesa otra etiqueta existente
          if (guia.visible && cajasOcupadas.some(c => cajaCercaDeSegmento(c, guia.startX, guia.startY, guia.anchorX, guia.anchorY, margenGuia))) {
            continue;
          }

          // 4) Rechazo estricto si la línea guía propia cruza otra línea guía existente
          if (guia.visible && lineasGuiaOcupadas.some(g => segmentosIntersectan(guia.startX, guia.startY, guia.anchorX, guia.anchorY, g.x1, g.y1, g.x2, g.y2))) {
            continue;
          }

          let costo = 0;

          // Penalizar cubrir el propio punto
          if (cajasIntersectan(caja, pt.box, 5)) {
            costo += 400;
          }

          // Penalizar cubrir cualquier otro nodo de la frontera o cruzarlo con la guía
          for (const nodo of cajasNodosFrontera) {
            if (nodo.cve === pt.cve) continue;
            if (cajasIntersectan(caja, nodo.box, 4)) {
              costo += 260;
            }
            if (guia.visible && cajaCercaDeSegmento(nodo.box, guia.startX, guia.startY, guia.anchorX, guia.anchorY, 3)) {
              costo += 220;
            }
            if (!paretoMap.has(nodo.cve) && Math.abs(clampedCx - nodo.px) < pillW / 2 + 6 && Math.abs(clampedCy - nodo.py) < 52) {
              costo += 45;
            }
          }

          // Penalizar cruzar segmentos de la polilínea azul
          for (const seg of segmentosFrontera) {
            if (cajaCercaDeSegmento(caja, seg.x1, seg.y1, seg.x2, seg.y2, 6)) {
              costo += 95;
            }
            if (guia.visible && segmentosIntersectan(guia.startX, guia.startY, guia.anchorX, guia.anchorY, seg.x1, seg.y1, seg.x2, seg.y2)) {
              costo += 65;
            }
          }

          // Preferir dirección alternada arriba/abajo
          const esArriba = clampedCy < pt.py;
          if (esArriba !== prefiereArriba) {
            costo += 10;
          }

          // Preferir cercanía
          const dist = Math.hypot(clampedCx - pt.px, clampedCy - pt.py);
          costo += dist * 0.16;

          if (costo < mejorPuntaje) {
            mejorPuntaje = costo;
            mejorCx = clampedCx;
            mejorCy = clampedCy;
            mejorCaja = caja;
            mejorGuia = guia;
          }
        }

        if (mejorCaja) {
          cajasOcupadas.push(mejorCaja);
          if (mejorGuia?.visible) {
            lineasGuiaOcupadas.push({
              x1: mejorGuia.startX,
              y1: mejorGuia.startY,
              x2: mejorGuia.anchorX,
              y2: mejorGuia.anchorY
            });
          }
          paretoMap.set(pt.cve, {
            cve: pt.cve,
            texto,
            pillOffsetX: Number((mejorCx - pt.px).toFixed(1)),
            pillOffsetY: Number((mejorCy - pt.py).toFixed(1)),
            pillW,
            pillH,
            rDot: pt.rDot,
            esFoco
          });
        } else if (esFoco) {
          const fallbackCx = Math.max(minCx, Math.min(maxCx, pt.px));
          const fallbackCy = Math.max(minCy, Math.min(maxCy, pt.py - 28));
          const fbPillX = fallbackCx - pillW / 2;
          const fbPillY = fallbackCy - pillH / 2;
          const fbGuia = calcularLineaGuiaCallout(pt.px, pt.py, pt.rDot, fbPillX, fbPillY, pillW, pillH);
          cajasOcupadas.push({ left: fbPillX, top: fbPillY, right: fbPillX + pillW, bottom: fbPillY + pillH });
          if (fbGuia.visible) {
            lineasGuiaOcupadas.push({
              x1: fbGuia.startX,
              y1: fbGuia.startY,
              x2: fbGuia.anchorX,
              y2: fbGuia.anchorY
            });
          }
          paretoMap.set(pt.cve, {
            cve: pt.cve,
            texto,
            pillOffsetX: Number((fallbackCx - pt.px).toFixed(1)),
            pillOffsetY: Number((fallbackCy - pt.py).toFixed(1)),
            pillW,
            pillH,
            rDot: pt.rDot,
            esFoco: true
          });
        }
      });

      const capaPareto: LaboratorioFilaItem[] = [];
      fronteraOrdenada.forEach(p => {
        if (p.cve !== claveFoco) capaPareto.push(p.fila);
      });
      if (ptFoco) {
        capaPareto.push(ptFoco.fila);
      }

      return {
        calloutDestacado: null as CalloutResuelto | null,
        etiquetasPerifericas: perifericas,
        calloutsPareto: paretoMap,
        filasCapaSuperior: capaPareto
      };
    }

    const olsSeg =
      puntosLineaOLS.length === 2
        ? {
            x1: toPxX(Number(puntosLineaOLS[0][ejeXId] ?? dominioX[0])),
            y1: toPxY(Number(puntosLineaOLS[0][ejeYId] ?? dominioY[0])),
            x2: toPxX(Number(puntosLineaOLS[1][ejeXId] ?? dominioX[1])),
            y2: toPxY(Number(puntosLineaOLS[1][ejeYId] ?? dominioY[1]))
          }
        : null;

    const pxMediaX = Number.isFinite(mediaXActual) ? toPxX(mediaXActual) : null;
    const pyMediaY = Number.isFinite(mediaYActual) ? toPxY(mediaYActual) : null;

    const cajasOcupadas: CajaRect[] = [];
    let callout: CalloutResuelto | null = null;

    // 1) Búsqueda radial en 16 ángulos × 4 radios + clamping estricto para el callout pill destacado
    const ptFoco = claveFoco ? puntoMap.get(claveFoco) : undefined;
    if (ptFoco) {
      const texto = truncarNombreCallout(ptFoco.fila.nombre_carrera, boxSize.w < 460 ? 26 : 34);
      const pillH = 24;
      const pillW = Math.min(plotW - 14, Math.max(76, Math.round(texto.length * 6.35) + 18));
      const radios = [34, 52, 74, 98];

      let mejorPuntaje = Number.POSITIVE_INFINITY;
      let mejorCx = ptFoco.px;
      let mejorCy = ptFoco.py - 36;
      let mejorCaja: CajaRect = {
        left: mejorCx - pillW / 2,
        top: mejorCy - pillH / 2,
        right: mejorCx + pillW / 2,
        bottom: mejorCy + pillH / 2
      };

      for (const radio of radios) {
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI * 2) / 16 - Math.PI / 2;
          const rawCx = ptFoco.px + Math.cos(ang) * (radio + pillW * 0.24);
          const rawCy = ptFoco.py + Math.sin(ang) * (radio + pillH * 0.35);

          const clampedCx = Math.max(plotLeft + 4 + pillW / 2, Math.min(plotRight - 4 - pillW / 2, rawCx));
          const clampedCy = Math.max(plotTop + 14 + pillH / 2, Math.min(plotBottom - 6 - pillH / 2, rawCy));

          const caja: CajaRect = {
            left: clampedCx - pillW / 2,
            top: clampedCy - pillH / 2,
            right: clampedCx + pillW / 2,
            bottom: clampedCy + pillH / 2
          };

          let costo = 0;

          // Penalización fuerte si cubre el propio punto foco
          if (cajasIntersectan(caja, ptFoco.box, 7)) {
            costo += 400;
          }

          // Penalización alta por cada círculo que toca o cubre
          for (const otro of puntosPx) {
            if (otro.cve === ptFoco.cve) continue;
            if (cajasIntersectan(caja, otro.box, 5)) {
              costo += 110;
            }
          }

          // Penalización alta por cruzar o rozar la recta OLS
          if (olsSeg && cajaCercaDeSegmento(caja, olsSeg.x1, olsSeg.y1, olsSeg.x2, olsSeg.y2, 9)) {
            costo += 140;
          }

          // Penalización ligera si la línea guía cruza la recta OLS
          if (olsSeg && segmentosIntersectan(ptFoco.px, ptFoco.py, clampedCx, clampedCy, olsSeg.x1, olsSeg.y1, olsSeg.x2, olsSeg.y2)) {
            costo += 22;
          }

          // Penalización suave si cruza líneas de media
          if (pxMediaX !== null && caja.left - 3 <= pxMediaX && caja.right + 3 >= pxMediaX) {
            costo += 8;
          }
          if (pyMediaY !== null && caja.top - 3 <= pyMediaY && caja.bottom + 3 >= pyMediaY) {
            costo += 8;
          }

          // Preferir posiciones cercanas cuando dos candidatas tienen 0 colisiones
          const dist = Math.hypot(clampedCx - ptFoco.px, clampedCy - ptFoco.py);
          costo += dist * 0.08;

          if (costo < mejorPuntaje) {
            mejorPuntaje = costo;
            mejorCx = clampedCx;
            mejorCy = clampedCy;
            mejorCaja = caja;
          }
        }
      }

      cajasOcupadas.push(mejorCaja);
      callout = {
        cve: ptFoco.cve,
        texto,
        pillOffsetX: Number((mejorCx - ptFoco.px).toFixed(1)),
        pillOffsetY: Number((mejorCy - ptFoco.py).toFixed(1)),
        pillW,
        pillH,
        rDot: ptFoco.rDot
      };
    }

    // 2) Etiquetas periféricas estáticas solo cuando quepan con 0 colisiones (sin mutilar palabras)
    const candidatosOffset: Array<{ dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = [
      { dx: 0, dy: -13, anchor: 'middle' },
      { dx: 0, dy: 19, anchor: 'middle' },
      { dx: 12, dy: 3, anchor: 'start' },
      { dx: -12, dy: 3, anchor: 'end' },
      { dx: 11, dy: -11, anchor: 'start' },
      { dx: -11, dy: -11, anchor: 'end' },
      { dx: 11, dy: 16, anchor: 'start' },
      { dx: -11, dy: 16, anchor: 'end' }
    ];

    mapaEtiquetasPlano.forEach((base, cve) => {
      if (cve === claveFoco) return;
      const pt = puntoMap.get(cve);
      if (!pt) return;
      const fontSize = 9.5;
      const opciones = [{ dx: base.dx, dy: base.dy, anchor: base.anchor }, ...candidatosOffset];

      for (const op of opciones) {
        const caja = calcularCajaEtiqueta(pt.px, pt.py, op.dx, op.dy, op.anchor, base.texto, fontSize);
        const dentroDelPlano =
          caja.left >= plotLeft + 3 &&
          caja.right <= plotRight - 3 &&
          caja.top >= plotTop + 14 &&
          caja.bottom <= plotBottom - 4;
        if (!dentroDelPlano) continue;

        if (cajasOcupadas.some(c => cajasIntersectan(caja, c, 9))) continue;
        if (puntosPx.some(otro => otro.cve !== cve && cajasIntersectan(caja, otro.box, 5))) continue;
        if (olsSeg && cajaCercaDeSegmento(caja, olsSeg.x1, olsSeg.y1, olsSeg.x2, olsSeg.y2, 8)) continue;

        cajasOcupadas.push(caja);
        perifericas.set(cve, { cve, texto: base.texto, ...op });
        break;
      }
    });

    // Construimos el arreglo de la capa SVG superior: primero periféricas y AL FINAL la carrera resaltada
    const capaSuperior: LaboratorioFilaItem[] = [];
    perifericas.forEach((_, cve) => {
      const pt = puntoMap.get(cve);
      if (pt) capaSuperior.push(pt.fila);
    });
    if (ptFoco) {
      capaSuperior.push(ptFoco.fila);
    }

    return {
      calloutDestacado: callout,
      etiquetasPerifericas: perifericas,
      calloutsPareto: paretoMap,
      filasCapaSuperior: capaSuperior
    };
  }, [
    filasPlanoVisibles,
    plotBounds,
    boxSize.w,
    dominioX,
    dominioY,
    ejeXId,
    ejeYId,
    puntosLineaOLS,
    mediaXActual,
    mediaYActual,
    mapaEtiquetasPlano,
    claveFoco,
    esPareto,
    usaLogX,
    cvesFronteraPareto,
    polilineaPareto
  ]);

  const mediaXLabel = `Media X: ${formatearTick(mediaXActual, metaEjeX.unidad)}`;
  const mediaYLabel = `Media Y: ${formatearTick(mediaYActual, metaEjeY.unidad)}`;

  return (
    <div className="w-full h-full flex flex-col">
      {/* Título explícito del Eje Y arriba-izquierda (siempre legible, sin rotación) */}
      <div className="flex items-center justify-between gap-2 px-1 pb-0.5 text-[11px] font-extrabold text-slate-700">
        <span className="inline-flex items-center gap-1 text-emerald-800">
          <span aria-hidden="true">↑</span>
          <span>
            {metaEjeY.corto} ({unidadCortaEje(metaEjeY)})
          </span>
        </span>
        <span className="text-[10.5px] font-bold text-slate-500 hidden sm:inline">
          Haz clic en cualquier punto para fijar su ficha
        </span>
      </div>

      {/* Plano SVG Recharts */}
      <div ref={containerRef} className="w-full flex-1 min-h-0 min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ScatterChart key={`scatter-${modoEstudio}-${escalaX}`} margin={CHART_MARGIN}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              type="number"
              dataKey={ejeXId}
              name={metaEjeX.corto}
              scale={usaLogX ? 'log' : 'auto'}
              allowDataOverflow={usaLogX}
              domain={dominioX}
              ticks={ticksX}
              height={X_AXIS_HEIGHT}
              padding={{ left: X_AXIS_PAD_LEFT, right: X_AXIS_PAD_RIGHT }}
              tickFormatter={v => formatearTick(Number(v), metaEjeX.unidad)}
              tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }}
              tickLine={false}
              axisLine={{ stroke: '#CBD5E1' }}
            />
            <YAxis
              type="number"
              dataKey={ejeYId}
              name={metaEjeY.corto}
              domain={dominioY}
              ticks={ticksY}
              width={Y_AXIS_WIDTH}
              tickFormatter={v => formatearTick(Number(v), metaEjeY.unidad)}
              tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }}
              tickLine={false}
              axisLine={false}
            />
            <ZAxis type="number" dataKey="pea_activa" range={[55, 300]} name="Personas en el mercado laboral" />

            {!esPareto && Number.isFinite(mediaXActual) && (
              <ReferenceLine
                x={mediaXActual}
                stroke="#64748B"
                strokeDasharray="4 4"
                strokeWidth={1.3}
                label={(props: unknown) => {
                  const vb = (props as { viewBox?: { x?: number; y?: number } })?.viewBox;
                  const rx = Number(vb?.x ?? 0);
                  const ry = Number(vb?.y ?? CHART_MARGIN.top);
                  if (!Number.isFinite(rx) || rx <= 0) return <g />;
                  const clampedX = Math.max(plotBounds.plotLeft + 46, Math.min(plotBounds.plotRight - 46, rx));
                  return (
                    <g pointerEvents="none">
                      <text
                        x={clampedX}
                        y={Math.max(12, ry - 6)}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight={800}
                        fill="#475569"
                        stroke="#FFFFFF"
                        strokeWidth={3}
                        paintOrder="stroke"
                      >
                        {mediaXLabel}
                      </text>
                    </g>
                  );
                }}
              />
            )}
            {!esPareto && Number.isFinite(mediaYActual) && (
              <ReferenceLine
                y={mediaYActual}
                stroke="#64748B"
                strokeDasharray="4 4"
                strokeWidth={1.3}
                label={(props: unknown) => {
                  const vb = (props as { viewBox?: { x?: number; y?: number; width?: number } })?.viewBox;
                  const rx = Number(vb?.x ?? plotBounds.plotLeft);
                  const rw = Number(vb?.width ?? 0);
                  const ry = Number(vb?.y ?? 0);
                  if (!Number.isFinite(ry) || ry <= 0 || rw <= 0) return <g />;
                  const clampedY = Math.max(plotBounds.plotTop + 14, Math.min(plotBounds.plotBottom - 8, ry - 5));
                  return (
                    <g pointerEvents="none">
                      <text
                        x={rx + rw - 4}
                        y={clampedY}
                        textAnchor="end"
                        fontSize={9.5}
                        fontWeight={800}
                        fill="#475569"
                        stroke="#FFFFFF"
                        strokeWidth={3}
                        paintOrder="stroke"
                      >
                        {mediaYLabel}
                      </text>
                    </g>
                  );
                }}
              />
            )}

            <RechartsTooltip
              cursor={{ strokeDasharray: '3 3', stroke: '#64748B' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length > 0) {
                  const d = payload[0].payload as LaboratorioFilaItem | undefined;
                  if (!d || !d.cve_carrera) return null;
                  const sem = obtenerSemaforoScoreDataROI(d.score_dataroi);
                  const valX = d[ejeXId as keyof LaboratorioFilaItem] as number | undefined;
                  const valY = d[ejeYId as keyof LaboratorioFilaItem] as number | undefined;
                  return (
                    <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl border border-slate-700 shadow-2xl text-xs min-w-[235px]">
                      <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-700">
                        <span className="font-mono text-[10px] text-slate-400">Clave: {d.cve_carrera}</span>
                        {esPareto ? (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                              cvesFronteraPareto?.has(d.cve_carrera)
                                ? 'bg-blue-500/25 text-blue-200 border border-blue-400/45'
                                : 'bg-slate-700/80 text-slate-300 border border-slate-600'
                            }`}
                          >
                            {cvesFronteraPareto?.has(d.cve_carrera) ? 'En frontera eficiente' : 'Dominada'}
                          </span>
                        ) : (
                          <span className="font-black text-emerald-400 tabular-nums">
                            Calif.: {d.score_dataroi}/100 (Grado {sem.grado})
                          </span>
                        )}
                      </div>
                      <p className="font-black text-sm text-white mb-2 leading-snug">{d.nombre_carrera}</p>
                      <div className="space-y-1 tabular-nums">
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-300">{metaEjeX.corto}:</span>
                          <strong className="font-black text-blue-300">{formatearValor(valX, metaEjeX.unidad)}</strong>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-300">{metaEjeY.corto}:</span>
                          <strong className="font-black text-emerald-300">{formatearValor(valY, metaEjeY.unidad)}</strong>
                        </div>
                        <div className="flex justify-between gap-3 pt-1 border-t border-slate-800 text-[11px]">
                          <span className="text-slate-400">Muestra / Mercado laboral:</span>
                          <strong className="text-slate-200">
                            {d.n_encuestados.toLocaleString('es-MX')} enc. · {(d.pea_activa / 1000).toFixed(0)}k
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />

            {/* Capa 1: Recta de tendencia OLS (modo OLS) o polilínea azul de frontera (modo Pareto) */}
            {!esPareto && puntosLineaOLS.length === 2 && (
              <Scatter
                name="Tendencia lineal OLS"
                data={puntosLineaOLS}
                line={{ stroke: '#0F172A', strokeWidth: 2, strokeDasharray: '6 4' }}
                shape={() => <g />}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              />
            )}
            {esPareto && polilineaPareto.length >= 2 && (
              <Scatter
                name="Frontera eficiente de Pareto"
                data={polilineaPareto}
                line={{ stroke: '#2563EB', strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' }}
                lineType="joint"
                shape={() => <g />}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              />
            )}

            {/* Capa 2: Puntos de las licenciaturas (sin etiquetas de texto dentro) */}
            <Scatter
              name="Licenciaturas"
              data={filasPlanoVisibles}
              isAnimationActive={false}
              shape={(rawProps: unknown) => {
                const { cx, cy, payload, size } = (rawProps || {}) as {
                  cx?: number;
                  cy?: number;
                  payload?: LaboratorioFilaItem;
                  size?: number;
                };
                if (!Number.isFinite(cx) || !Number.isFinite(cy) || !payload || cx === undefined || cy === undefined) {
                  return <g />;
                }
                const sem = obtenerSemaforoScoreDataROI(payload.score_dataroi);
                const esDestacada = payload.cve_carrera === claveFoco;
                const enFrontera = Boolean(esPareto && cvesFronteraPareto?.has(payload.cve_carrera));
                const radioBase = Math.max(4.5, Math.min(10, Math.sqrt(Number(size || 90) / Math.PI)));
                const atenuarOtros = Boolean(claveFoco) && !esDestacada;

                if (esDestacada || enFrontera) {
                  // Los nodos en frontera y la carrera destacada se pintan en la capa SVG superior dedicada
                  return (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={Math.max(9, radioBase + 3)}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => onToggleCarreraTocada(payload.cve_carrera)}
                    />
                  );
                }

                if (esPareto) {
                  return (
                    <g className="cursor-pointer" onClick={() => onToggleCarreraTocada(payload.cve_carrera)}>
                      <circle
                        data-scatter-dot={payload.cve_carrera}
                        cx={cx}
                        cy={cy}
                        r={Math.max(4.0, Math.min(7.5, radioBase * 0.85))}
                        fill="#94A3B8"
                        fillOpacity={atenuarOtros ? 0.22 : 0.35}
                        stroke="#FFFFFF"
                        strokeWidth={1}
                      />
                    </g>
                  );
                }

                return (
                  <g className="cursor-pointer" onClick={() => onToggleCarreraTocada(payload.cve_carrera)}>
                    {renderFormaGrado(
                      cx,
                      cy,
                      radioBase,
                      sem.grado,
                      sem.colorHex,
                      atenuarOtros ? 0.28 : 0.86,
                      '#FFFFFF',
                      1.4,
                      payload.cve_carrera
                    )}
                  </g>
                );
              }}
            />

            {/* Capa 3 (SVG SUPERIOR DEDICADA): nodos frontera / etiquetas periféricas + punto destacado */}
            {filasCapaSuperior.length > 0 && (
              <Scatter
                name="Etiquetas y foco"
                data={filasCapaSuperior}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
                shape={(rawProps: unknown) => {
                  const { cx, cy, payload } = (rawProps || {}) as {
                    cx?: number;
                    cy?: number;
                    payload?: LaboratorioFilaItem;
                  };
                  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !payload || cx === undefined || cy === undefined) {
                    return <g />;
                  }

                  if (esPareto) {
                    const enFrontera = Boolean(cvesFronteraPareto?.has(payload.cve_carrera));
                    const esFoco = payload.cve_carrera === claveFoco;
                    const calloutPareto = calloutsPareto.get(payload.cve_carrera);
                    const rDot = calloutPareto?.rDot ?? (esFoco ? 7.5 : 6);
                    const fontSize = boxSize.w < 480 ? 8.4 : 9.6;

                    const nodoSvg = (
                      <g
                        className="cursor-pointer"
                        onClick={() => onToggleCarreraTocada(payload.cve_carrera)}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={esFoco ? rDot + 6 : rDot + 3.8}
                          fill={enFrontera ? '#2563EB' : '#475569'}
                          fillOpacity={esFoco ? 0.28 : 0.2}
                          pointerEvents="none"
                        />
                        <circle
                          data-scatter-dot={payload.cve_carrera}
                          data-pareto-node={enFrontera ? 'frontier' : 'dominated'}
                          cx={cx}
                          cy={cy}
                          r={rDot}
                          fill={enFrontera ? (esFoco ? '#1D4ED8' : '#2563EB') : '#475569'}
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      </g>
                    );

                    if (!calloutPareto) {
                      return <g data-scatter-top-layer="pareto">{nodoSvg}</g>;
                    }

                    const { pillW, pillH, texto } = calloutPareto;
                    const pillCx = Math.max(
                      plotBounds.plotLeft + 4 + pillW / 2,
                      Math.min(plotBounds.plotRight - 4 - pillW / 2, cx + calloutPareto.pillOffsetX)
                    );
                    const pillCy = Math.max(
                      plotBounds.plotTop + 4 + pillH / 2,
                      Math.min(plotBounds.plotBottom - 4 - pillH / 2, cy + calloutPareto.pillOffsetY)
                    );
                    const pillX = pillCx - pillW / 2;
                    const pillY = pillCy - pillH / 2;

                    const guia = calcularLineaGuiaCallout(cx, cy, rDot, pillX, pillY, pillW, pillH);

                    return (
                      <g data-scatter-top-layer="pareto">
                        {guia.visible && (
                          <>
                            <line
                              x1={guia.startX}
                              y1={guia.startY}
                              x2={guia.anchorX}
                              y2={guia.anchorY}
                              stroke="#FFFFFF"
                              strokeWidth={3.2}
                              strokeLinecap="round"
                              pointerEvents="none"
                            />
                            <line
                              data-pareto-leader={payload.cve_carrera}
                              x1={guia.startX}
                              y1={guia.startY}
                              x2={guia.anchorX}
                              y2={guia.anchorY}
                              stroke={esFoco ? '#1D4ED8' : '#60A5FA'}
                              strokeWidth={1.3}
                              strokeLinecap="round"
                              pointerEvents="none"
                            />
                          </>
                        )}
                        {nodoSvg}
                        <g data-pareto-callout={payload.cve_carrera} pointerEvents="none">
                          <rect
                            x={pillX}
                            y={pillY}
                            width={pillW}
                            height={pillH}
                            rx={6}
                            fill={esFoco ? '#DBEAFE' : '#FFFFFF'}
                            fillOpacity={0.96}
                            stroke={esFoco ? '#1D4ED8' : '#93C5FD'}
                            strokeWidth={esFoco ? 1.6 : 1.1}
                          />
                          <text
                            data-pareto-label={payload.cve_carrera}
                            x={pillCx}
                            y={pillCy + fontSize * 0.35}
                            textAnchor="middle"
                            fill={esFoco ? '#1E3A8A' : '#0F172A'}
                            fontSize={fontSize}
                            fontWeight={esFoco ? 800 : 700}
                          >
                            {texto}
                          </text>
                        </g>
                      </g>
                    );
                  }

                  const esDestacada = payload.cve_carrera === claveFoco && calloutDestacado?.cve === payload.cve_carrera;
                  if (esDestacada && calloutDestacado) {
                    const sem = obtenerSemaforoScoreDataROI(payload.score_dataroi);
                    const rDot = calloutDestacado.rDot;
                    const { pillW, pillH, texto } = calloutDestacado;

                    // Clamping estricto sobre la coordenada real de Recharts (cx, cy)
                    const pillCx = Math.max(
                      plotBounds.plotLeft + 4 + pillW / 2,
                      Math.min(plotBounds.plotRight - 4 - pillW / 2, cx + calloutDestacado.pillOffsetX)
                    );
                    const pillCy = Math.max(
                      plotBounds.plotTop + 14 + pillH / 2,
                      Math.min(plotBounds.plotBottom - 6 - pillH / 2, cy + calloutDestacado.pillOffsetY)
                    );
                    const pillX = pillCx - pillW / 2;
                    const pillY = pillCy - pillH / 2;

                    // Punto de anclaje de la línea guía en el borde del pill más cercano al punto
                    const anchorX = Math.max(pillX + 6, Math.min(pillX + pillW - 6, cx));
                    const anchorY = Math.max(pillY + 4, Math.min(pillY + pillH - 4, cy));
                    const vdx = anchorX - cx;
                    const vdy = anchorY - cy;
                    const vLen = Math.hypot(vdx, vdy) || 1;
                    const startX = cx + (vdx / vLen) * (rDot + 5);
                    const startY = cy + (vdy / vLen) * (rDot + 5);

                    return (
                      <g data-scatter-top-layer="highlight">
                        {/* Línea guía con halo blanco para máxima nitidez */}
                        {vLen > rDot + 7 && (
                          <>
                            <line
                              x1={startX}
                              y1={startY}
                              x2={anchorX}
                              y2={anchorY}
                              stroke="#FFFFFF"
                              strokeWidth={4}
                              strokeLinecap="round"
                              pointerEvents="none"
                            />
                            <line
                              x1={startX}
                              y1={startY}
                              x2={anchorX}
                              y2={anchorY}
                              stroke="#2563EB"
                              strokeWidth={1.7}
                              strokeLinecap="round"
                              pointerEvents="none"
                            />
                          </>
                        )}

                        {/* Halo + punto destacado al frente de toda la nube */}
                        <g
                          className="cursor-pointer"
                          onClick={() => onToggleCarreraTocada(payload.cve_carrera)}
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={rDot + 5}
                            fill="#FFFFFF"
                            fillOpacity={0.65}
                            stroke="#2563EB"
                            strokeWidth={2.4}
                          />
                          {renderFormaGrado(
                            cx,
                            cy,
                            rDot,
                            sem.grado,
                            sem.colorHex,
                            1,
                            '#1E3A8A',
                            2.2,
                            payload.cve_carrera
                          )}
                        </g>

                        {/* Callout pill blanco con borde azul y nombre legible */}
                        <g data-scatter-callout={payload.cve_carrera} pointerEvents="none">
                          <rect
                            x={pillX + 1}
                            y={pillY + 2}
                            width={pillW}
                            height={pillH}
                            rx={8}
                            fill="#0F172A"
                            fillOpacity={0.12}
                          />
                          <rect
                            x={pillX}
                            y={pillY}
                            width={pillW}
                            height={pillH}
                            rx={8}
                            fill="#FFFFFF"
                            stroke="#2563EB"
                            strokeWidth={1.7}
                          />
                          <text
                            data-scatter-label={payload.cve_carrera}
                            x={pillCx}
                            y={pillCy + 3.8}
                            textAnchor="middle"
                            fill="#1E3A8A"
                            fontSize={10.8}
                            fontWeight={800}
                          >
                            {texto}
                          </text>
                        </g>
                      </g>
                    );
                  }

                  const per = etiquetasPerifericas.get(payload.cve_carrera);
                  if (!per) return <g />;

                  return (
                    <text
                      data-scatter-label={payload.cve_carrera}
                      x={cx + per.dx}
                      y={cy + per.dy}
                      textAnchor={per.anchor}
                      fill="#0F172A"
                      fontSize={9.5}
                      fontWeight={800}
                      pointerEvents="none"
                      style={{
                        paintOrder: 'stroke',
                        stroke: '#FFFFFF',
                        strokeWidth: 3.4,
                        strokeLinecap: 'round',
                        strokeLinejoin: 'round'
                      }}
                    >
                      {per.texto}
                    </text>
                  );
                }}
              />
            )}
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* Título explícito del Eje X centrado debajo de los ticks */}
      <div className="flex items-center justify-center pt-0.5 text-[11px] font-extrabold text-blue-800">
        <span>
          {metaEjeX.corto} ({unidadCortaEje(metaEjeX)}
          {usaLogX ? ' · escala log' : ''}) <span aria-hidden="true">→</span>
        </span>
      </div>
    </div>
  );
}
