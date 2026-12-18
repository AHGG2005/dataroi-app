"use client";

import React, { useId } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  ReferenceArea
} from 'recharts';
import type { PuntoFlujoAcumuladoROI } from '@/lib/dataroiEngine';

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

const formatoMonedaCorta = (valor: number) => {
  const signo = valor < 0 ? '-' : '';
  const abs = Math.abs(valor || 0);
  if (abs >= 1_000_000) return `${signo}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1000) return `${signo}$${Math.round(abs / 1000)}k`;
  return `${signo}$${Math.round(abs)}`;
};

const formatoTickAnio = (v: number) => {
  if (v === 0) return 'Egreso';
  if (v < 0) return Number.isInteger(v) ? `${v}a` : `${v.toFixed(1)}a`;
  return `+${v}a`;
};

interface PropsCurvaFlujoRoi30Anios {
  serie: PuntoFlujoAcumuladoROI[];
  paybackDescontado: number | null;
  vpn30Anios: number;
  tasaDescuentoPct: number;
}

interface TooltipPayloadItem {
  payload?: PuntoFlujoAcumuladoROI;
}

function TooltipFlujo30Anios({
  active,
  payload
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  const punto = payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!active || !punto) return null;

  const etapaTexto =
    punto.etapa === 'estudio'
      ? 'Etapa de estudios'
      : punto.etapa === 'joven'
        ? 'Recién egresado (22 a 29 años)'
        : punto.etapa === 'consolidado'
          ? 'Consolidado (30 a 40 años)'
          : 'Senior (41+ años)';

  return (
    <div className="bg-slate-900/95 text-white p-2.5 rounded-xl border border-slate-700 shadow-xl text-[11px] max-w-[225px]">
      <p className="font-black text-blue-300">{punto.etiqueta}</p>
      <p className="text-slate-300 mb-1.5">{etapaTexto}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-slate-300">Saldo acumulado:</span>
        <strong className={`font-black tabular-nums ${punto.acumuladoDesc >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
          {punto.acumuladoDesc >= 0 ? `+${formatoMoneda(punto.acumuladoDesc)}` : formatoMoneda(punto.acumuladoDesc)}
        </strong>
      </div>
      <div className="flex items-center justify-between gap-3 mt-0.5">
        <span className="text-slate-300">Flujo del año:</span>
        <strong className="text-white font-bold tabular-nums">
          {punto.flujoAnualDesc >= 0 ? `+${formatoMoneda(punto.flujoAnualDesc)}` : formatoMoneda(punto.flujoAnualDesc)}
        </strong>
      </div>
    </div>
  );
}

export function CurvaFlujoRoi30Anios({
  serie,
  paybackDescontado,
  vpn30Anios,
  tasaDescuentoPct
}: PropsCurvaFlujoRoi30Anios) {
  const gradientId = useId().replace(/:/g, '');
  if (!serie || serie.length === 0) return null;

  const valores = serie.map(p => p.acumuladoDesc);
  const minVal = Math.min(0, ...valores);
  const maxVal = Math.max(0, ...valores);

  let offsetCero = 0.5;
  if (maxVal <= 0) {
    offsetCero = 0;
  } else if (minVal >= 0) {
    offsetCero = 1;
  } else {
    offsetCero = Math.max(0, Math.min(1, maxVal / (maxVal - minVal)));
  }

  const inicioX = serie[0].anioRelativo;
  const finX = serie[serie.length - 1].anioRelativo;
  const tieneEquilibrio = paybackDescontado !== null && Number.isFinite(paybackDescontado);
  const xEquilibrio = tieneEquilibrio ? Math.min(finX, Math.max(0.1, paybackDescontado)) : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 space-y-2.5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-black text-slate-900 block">
            Flujo neto acumulado a valor presente (estudios a 30 años)
          </span>
          <span className="text-[11px] text-slate-600 block">
            Debajo de $0 recuperas inversión y tiempo de estudio. Arriba de $0 es valor neto real a tasa {tasaDescuentoPct.toFixed(1)}%.
          </span>
        </div>
        <span
          className={`text-[11px] font-black px-2.5 py-1 rounded-lg border shrink-0 tabular-nums ${
            tieneEquilibrio && vpn30Anios >= 0
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {tieneEquilibrio
            ? `Equilibrio: +${paybackDescontado.toFixed(1)} años tras egreso`
            : 'No alcanza equilibrio en 30 años'}
        </span>
      </div>

      <div className="w-full h-[225px] sm:h-[245px] min-w-0">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={210}
          initialDimension={{ width: 640, height: 230 }}
        >
          <AreaChart data={serie} margin={{ top: 20, right: 14, left: 2, bottom: 4 }}>
            <defs>
              <linearGradient id={`split-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={0} stopColor="#059669" stopOpacity={0.34} />
                <stop offset={offsetCero} stopColor="#059669" stopOpacity={0.11} />
                <stop offset={offsetCero} stopColor="#E11D48" stopOpacity={0.13} />
                <stop offset={1} stopColor="#E11D48" stopOpacity={0.34} />
              </linearGradient>
              <linearGradient id={`stroke-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={0} stopColor="#047857" />
                <stop offset={offsetCero} stopColor="#047857" />
                <stop offset={offsetCero} stopColor="#BE123C" />
                <stop offset={1} stopColor="#BE123C" />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />

            {/* Micro-etiquetas discretas por etapa salarial */}
            <ReferenceArea
              x1={0}
              x2={5}
              fill="#F8FAFC"
              fillOpacity={0.35}
              label={{
                value: 'Joven',
                position: 'insideTop',
                fill: '#64748B',
                fontSize: 10,
                fontWeight: 700,
                offset: 4
              }}
            />
            <ReferenceArea
              x1={5}
              x2={15}
              fill="transparent"
              label={{
                value: 'Consolidado',
                position: 'insideTop',
                fill: '#64748B',
                fontSize: 10,
                fontWeight: 700,
                offset: 4
              }}
            />
            <ReferenceArea
              x1={15}
              x2={finX}
              fill="#F8FAFC"
              fillOpacity={0.25}
              label={{
                value: 'Senior',
                position: 'insideTop',
                fill: '#64748B',
                fontSize: 10,
                fontWeight: 700,
                offset: 4
              }}
            />

            <XAxis
              dataKey="anioRelativo"
              type="number"
              domain={[inicioX, finX]}
              ticks={[inicioX, 0, 5, 15, 30]}
              tickFormatter={(v: number) => formatoTickAnio(Number(v))}
              tick={{ fill: '#475569', fontSize: 10.5, fontWeight: 700 }}
              tickLine={false}
              axisLine={{ stroke: '#CBD5E1' }}
            />
            <YAxis
              width={50}
              tickFormatter={(v: number) => formatoMonedaCorta(Number(v))}
              tick={{ fill: '#475569', fontSize: 10.5, fontWeight: 600 }}
              tickLine={false}
              axisLine={false}
            />
            <RechartsTooltip
              allowEscapeViewBox={{ x: false, y: false }}
              content={<TooltipFlujo30Anios />}
            />

            <ReferenceLine y={0} stroke="#0F172A" strokeWidth={1.5} />
            <ReferenceLine x={0} stroke="#64748B" strokeDasharray="3 3" strokeWidth={1.2} />
            <ReferenceLine x={5} stroke="#CBD5E1" strokeDasharray="3 3" strokeWidth={1} />
            <ReferenceLine x={15} stroke="#CBD5E1" strokeDasharray="3 3" strokeWidth={1} />
            {xEquilibrio !== null && (
              <ReferenceLine x={xEquilibrio} stroke="#047857" strokeDasharray="4 2" strokeWidth={1.5} />
            )}

            <Area
              type="monotone"
              dataKey="acumuladoDesc"
              baseValue={0}
              stroke={`url(#stroke-${gradientId})`}
              strokeWidth={2.4}
              fill={`url(#split-${gradientId})`}
              fillOpacity={1}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default CurvaFlujoRoi30Anios;
