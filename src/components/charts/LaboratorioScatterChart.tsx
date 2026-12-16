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
  ReferenceLine,
  Cell
} from 'recharts';
import { obtenerSemaforoScoreDataROI } from '@/lib/excelReportGenerator';
import type { LaboratorioFilaItem } from '@/lib/dataroiServerData';

export type UnidadEjeLab = 'MXN' | '%' | 'estrato' | 'hrs' | 'personas' | 'pts';

export interface MetaEjeScatter {
  id: string;
  corto: string;
  unidad: UnidadEjeLab;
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

function cajaCercaDeSegmento(
  box: CajaRect,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  margen = 6
): boolean {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const esquinas: [number, number][] = [
    [cx, cy],
    [box.left, box.top],
    [box.right, box.top],
    [box.left, box.bottom],
    [box.right, box.bottom],
    [cx, box.top],
    [cx, box.bottom]
  ];
  return esquinas.some(([qx, qy]) => distanciaPuntoASegmento(qx, qy, x1, y1, x2, y2) < margen);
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
  const ancho = Math.max(24, texto.length * fontSize * 0.58 + 6);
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
  onToggleCarreraTocada: (cve: string) => void;
  formatearTick: (val: number, unidad: UnidadEjeLab) => string;
  formatearValor: (val: number | null | undefined, unidad: UnidadEjeLab) => string;
}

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

  const etiquetasSinColision = useMemo(() => {
    const resueltas = new Map<string, EtiquetaPlanoItem>();
    if (mapaEtiquetasPlano.size === 0 || filasPlanoVisibles.length === 0) return resueltas;

    const plotLeft = 6 + 52 + 8;
    const plotRight = Math.max(plotLeft + 120, boxSize.w - 24 - 12);
    const plotTop = 18;
    const plotBottom = Math.max(plotTop + 100, boxSize.h - 18 - 30);

    const spanX = Math.max(0.0001, dominioX[1] - dominioX[0]);
    const spanY = Math.max(0.0001, dominioY[1] - dominioY[0]);
    const toPxX = (v: number) => plotLeft + ((v - dominioX[0]) / spanX) * (plotRight - plotLeft);
    const toPxY = (v: number) => plotBottom - ((v - dominioY[0]) / spanY) * (plotBottom - plotTop);

    const claveFoco = carreraTocadaCve || carreraDestacadaCve;
    const peas = filasPlanoVisibles.map(f => Number(f.pea_activa || 90));
    const minPea = Math.min(...peas);
    const maxPea = Math.max(...peas);

    const puntosPx = filasPlanoVisibles.map(f => {
      const vx = Number(f[ejeXId as keyof LaboratorioFilaItem] || 0);
      const vy = Number(f[ejeYId as keyof LaboratorioFilaItem] || 0);
      const pea = Number(f.pea_activa || 90);
      const normZ = maxPea > minPea ? 55 + ((pea - minPea) / (maxPea - minPea)) * (310 - 55) : 140;
      const rDot = Math.max(4.5, Math.min(10.5, Math.sqrt(normZ / Math.PI)));
      const radioFinal = f.cve_carrera === claveFoco ? Math.max(8, rDot + 2) : rDot;
      return {
        cve: f.cve_carrera,
        px: toPxX(vx),
        py: toPxY(vy),
        box: {
          left: toPxX(vx) - radioFinal - 2,
          top: toPxY(vy) - radioFinal - 2,
          right: toPxX(vx) + radioFinal + 2,
          bottom: toPxY(vy) + radioFinal + 2
        }
      };
    });

    const puntoMap = new Map(puntosPx.map(p => [p.cve, p]));
    const olsSeg =
      puntosLineaOLS.length === 2
        ? {
            x1: toPxX(Number(puntosLineaOLS[0][ejeXId] ?? dominioX[0])),
            y1: toPxY(Number(puntosLineaOLS[0][ejeYId] ?? dominioY[0])),
            x2: toPxX(Number(puntosLineaOLS[1][ejeXId] ?? dominioX[1])),
            y2: toPxY(Number(puntosLineaOLS[1][ejeYId] ?? dominioY[1]))
          }
        : null;

    const cajasTextoColocadas: CajaRect[] = [];
    const ordenClaves = Array.from(mapaEtiquetasPlano.keys()).sort((a, b) =>
      a === claveFoco ? -1 : b === claveFoco ? 1 : 0
    );

    const candidatosOffset: Array<{ dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = [
      { dx: 0, dy: -15, anchor: 'middle' },
      { dx: 0, dy: 20, anchor: 'middle' },
      { dx: 13, dy: 3, anchor: 'start' },
      { dx: -13, dy: 3, anchor: 'end' },
      { dx: 12, dy: -12, anchor: 'start' },
      { dx: -12, dy: -12, anchor: 'end' },
      { dx: 12, dy: 18, anchor: 'start' },
      { dx: -12, dy: 18, anchor: 'end' },
      { dx: 0, dy: -26, anchor: 'middle' },
      { dx: 0, dy: 30, anchor: 'middle' }
    ];

    ordenClaves.forEach(cve => {
      const base = mapaEtiquetasPlano.get(cve);
      const pt = puntoMap.get(cve);
      if (!base || !pt) return;
      const esDestacada = cve === claveFoco;
      const fontSize = esDestacada ? 10.5 : 9.5;

      const opciones = [
        { dx: base.dx, dy: base.dy, anchor: base.anchor },
        ...candidatosOffset
      ];

      for (const op of opciones) {
        const caja = calcularCajaEtiqueta(pt.px, pt.py, op.dx, op.dy, op.anchor, base.texto, fontSize);
        const dentroDelPlano =
          caja.left >= plotLeft + 2 &&
          caja.right <= plotRight - 2 &&
          caja.top >= plotTop + 2 &&
          caja.bottom <= plotBottom - 2;
        if (!dentroDelPlano) continue;

        const chocaTexto = cajasTextoColocadas.some(c => cajasIntersectan(caja, c, 6));
        if (chocaTexto) continue;

        const chocaCirculoAjeno = puntosPx.some(
          otro => otro.cve !== cve && cajasIntersectan(caja, otro.box, 4)
        );
        if (chocaCirculoAjeno) continue;

        const chocaOls = !esDestacada && olsSeg
          ? cajaCercaDeSegmento(caja, olsSeg.x1, olsSeg.y1, olsSeg.x2, olsSeg.y2, 6)
          : false;
        if (chocaOls) continue;

        cajasTextoColocadas.push(caja);
        resueltas.set(cve, { ...base, ...op, destacada: esDestacada });
        return;
      }

      if (esDestacada) {
        const cajaFallback = calcularCajaEtiqueta(pt.px, pt.py, base.dx, base.dy, base.anchor, base.texto, fontSize);
        cajasTextoColocadas.push(cajaFallback);
        resueltas.set(cve, { ...base, destacada: true });
      }
    });

    return resueltas;
  }, [
    mapaEtiquetasPlano,
    filasPlanoVisibles,
    boxSize,
    dominioX,
    dominioY,
    ejeXId,
    ejeYId,
    puntosLineaOLS,
    carreraTocadaCve,
    carreraDestacadaCve
  ]);

  return (
    <div ref={containerRef} className="w-full h-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 18, right: 24, bottom: 18, left: 6 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            type="number"
            dataKey={ejeXId}
            name={metaEjeX.corto}
            domain={dominioX}
            ticks={ticksX}
            padding={{ left: 8, right: 12 }}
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
            width={52}
            tickFormatter={v => formatearTick(Number(v), metaEjeY.unidad)}
            tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }}
            tickLine={false}
            axisLine={false}
          />
          <ZAxis type="number" dataKey="pea_activa" range={[55, 310]} name="Personas en el mercado laboral" />

          {Number.isFinite(mediaXActual) && (
            <ReferenceLine x={mediaXActual} stroke="#64748B" strokeDasharray="4 4" strokeWidth={1.3} />
          )}
          {Number.isFinite(mediaYActual) && (
            <ReferenceLine y={mediaYActual} stroke="#64748B" strokeDasharray="4 4" strokeWidth={1.3} />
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
                      <span className="font-black text-emerald-400 tabular-nums">
                        Calif.: {d.score_dataroi}/100 (Grado {sem.grado})
                      </span>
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

          {puntosLineaOLS.length === 2 && (
            <Scatter
              name="Tendencia lineal OLS"
              data={puntosLineaOLS}
              line={{ stroke: '#0F172A', strokeWidth: 2, strokeDasharray: '6 4' }}
              shape={() => <g />}
              legendType="none"
              isAnimationActive={false}
            />
          )}

          <Scatter
            name="Licenciaturas"
            data={filasPlanoVisibles}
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
              const etiq = etiquetasSinColision.get(payload.cve_carrera);
              const claveFoco = carreraTocadaCve || carreraDestacadaCve;
              const esDestacada = payload.cve_carrera === claveFoco;
              const radioBase = Math.max(4.5, Math.min(10.5, Math.sqrt(Number(size || 90) / Math.PI)));
              const rDot = esDestacada ? Math.max(8, radioBase + 2) : radioBase;
              const atenuarOtros = Boolean(claveFoco) && !esDestacada;

              return (
                <g className="cursor-pointer" onClick={() => onToggleCarreraTocada(payload.cve_carrera)}>
                  {esDestacada && (
                    <circle cx={cx} cy={cy} r={rDot + 5} fill="none" stroke="#2563EB" strokeWidth={2.5} opacity={0.85} />
                  )}
                  <circle
                    data-scatter-dot={payload.cve_carrera}
                    cx={cx}
                    cy={cy}
                    r={rDot}
                    fill={sem.colorHex}
                    fillOpacity={atenuarOtros ? 0.32 : 0.85}
                    stroke={esDestacada ? '#1E3A8A' : '#FFFFFF'}
                    strokeWidth={esDestacada ? 2.2 : 1.5}
                  />
                  {etiq && (
                    <text
                      data-scatter-label={payload.cve_carrera}
                      x={cx + etiq.dx}
                      y={cy + etiq.dy}
                      textAnchor={etiq.anchor}
                      fill={esDestacada ? '#1D4ED8' : '#0F172A'}
                      fontSize={esDestacada ? 10.5 : 9.5}
                      fontWeight={800}
                      style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' }}
                    >
                      {etiq.texto}
                    </text>
                  )}
                </g>
              );
            }}
          >
            {filasPlanoVisibles.map((entry, index) => {
              const sem = obtenerSemaforoScoreDataROI(entry.score_dataroi);
              return <Cell key={`cell-${index}`} fill={sem.colorHex} />;
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
