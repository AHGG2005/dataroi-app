"use client";

import React, { useSyncExternalStore } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend
} from 'recharts';

function subscribeMediaSm(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(min-width: 640px)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function getSnapshotMediaSm(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(min-width: 640px)').matches;
}

export interface PerfilBarraRegional {
  cve: string;
  nombreCorto: string;
  paleta: {
    hex: string;
    forma: 'circle' | 'square' | 'diamond';
  };
}

interface CompararBarrasRegionalesChartProps {
  datosBarrasRegionales: Record<string, string | number | boolean>[];
  techoYRegionales: number;
  ticksYRegionales: number[];
  perfilesComparados: PerfilBarraRegional[];
  formatoMoneda: (valor: number) => string;
  renderMarker: (forma: 'circle' | 'square' | 'diamond', color: string, size?: number) => React.ReactNode;
}

export default function CompararBarrasRegionalesChart({
  datosBarrasRegionales,
  techoYRegionales,
  ticksYRegionales,
  perfilesComparados,
  formatoMoneda,
  renderMarker
}: CompararBarrasRegionalesChartProps) {
  const esPantallaAncha = useSyncExternalStore(subscribeMediaSm, getSnapshotMediaSm, () => true);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={datosBarrasRegionales} margin={{ top: 10, right: 12, left: 2, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="region"
          interval={0}
          tickFormatter={(val: string) => {
            if (esPantallaAncha) return val;
            return val === 'Bajío-Occ.' ? 'Bajío' : val === 'Sur-Sureste' ? 'Sur' : val;
          }}
          tick={{ fontSize: 10.5, fill: '#475569', fontWeight: 700 }}
        />
        <YAxis
          width={46}
          domain={[0, techoYRegionales]}
          ticks={ticksYRegionales}
          tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
          tick={{ fontSize: 11, fill: '#475569' }}
        />
        <RechartsTooltip
          content={({ active, payload, label }) => {
            if (!active || !payload || payload.length === 0) return null;
            const row = payload[0]?.payload as Record<string, string | number | boolean> | undefined;
            return (
              <div className="bg-slate-900/95 text-white p-2.5 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1 max-w-[230px]">
                <p className="font-black text-blue-300">{String(label || '')}</p>
                {perfilesComparados.map(car => {
                  const sinDato = Boolean(row?.[`sinDato_${car.cve}`]);
                  const valorNum = Number(row?.[car.cve] || 0);
                  return (
                    <div key={car.cve} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-slate-200 truncate">
                        {renderMarker(car.paleta.forma, car.paleta.hex, 10)}
                        <span className="truncate">{car.nombreCorto}</span>
                      </span>
                      <strong className={`font-black shrink-0 tabular-nums ${sinDato ? 'text-amber-300' : 'text-white'}`}>
                        {sinDato ? 'Sin dato suficiente' : formatoMoneda(valorNum)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            );
          }}
        />
        <Legend
          content={() => (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-xs font-bold text-slate-700">
              {perfilesComparados.map(p => (
                <span key={p.cve} className="inline-flex items-center gap-1.5">
                  {renderMarker(p.paleta.forma, p.paleta.hex, 11)}
                  <span>{p.nombreCorto}</span>
                </span>
              ))}
            </div>
          )}
        />
        {perfilesComparados.map(p => (
          <Bar
            key={p.cve}
            dataKey={p.cve}
            name={p.cve}
            fill={p.paleta.hex}
            maxBarSize={48}
            isAnimationActive={false}
            shape={(barProps: unknown) => {
              const b = barProps as {
                x?: number;
                y?: number;
                width?: number;
                height?: number;
                fill?: string;
                payload?: Record<string, string | number | boolean>;
              };
              const bx = Number(b.x ?? 0);
              const by = Number(b.y ?? 0);
              const bw = Math.max(4, Number(b.width ?? 0));
              const bh = Math.max(0, Number(b.height ?? 0));
              const sinDato = Boolean(b.payload?.[`sinDato_${p.cve}`]);
              if (sinDato) {
                const baselineY = by + bh;
                return (
                  <g>
                    <rect
                      x={bx + 1}
                      y={baselineY - 22}
                      width={Math.max(4, bw - 2)}
                      height={20}
                      rx={4}
                      fill="#F8FAFC"
                      stroke={b.fill || p.paleta.hex}
                      strokeWidth={1.2}
                      strokeDasharray="3 2"
                    />
                    <text
                      x={bx + bw / 2}
                      y={baselineY - 9}
                      textAnchor="middle"
                      fontSize={8.5}
                      fontWeight={700}
                      fill="#64748B"
                    >
                      {bw < 34 ? 'N/D' : 'Sin dato'}
                    </text>
                  </g>
                );
              }
              return (
                <rect
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx={6}
                  fill={b.fill || p.paleta.hex}
                />
              );
            }}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
