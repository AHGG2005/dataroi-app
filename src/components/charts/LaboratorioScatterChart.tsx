"use client";

import React from 'react';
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
  return (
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
            const etiq = mapaEtiquetasPlano.get(payload.cve_carrera);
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
  );
}
