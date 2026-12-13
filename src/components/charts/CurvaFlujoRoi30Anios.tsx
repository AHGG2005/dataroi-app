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
  ReferenceLine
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

interface PropsBarraComposicionROI {
  costoColegiatura: number;
  costoTitulacion: number;
  costoOperativo: number;
  esSupervivencia: boolean;
}

export function BarraComposicionInversionROI({
  costoColegiatura,
  costoTitulacion,
  costoOperativo,
  esSupervivencia
}: PropsBarraComposicionROI) {
  const total = Math.max(0, costoColegiatura + costoTitulacion + costoOperativo);
  const tramos = [
    {
      id: 'colegiatura',
      nombre: 'Colegiatura',
      monto: costoColegiatura,
      pct: total > 0 ? Math.round((costoColegiatura / total) * 100) : 0,
      barClass: 'bg-blue-700',
      dotClass: 'bg-blue-700'
    },
    {
      id: 'titulacion',
      nombre: 'Titulación y cédula',
      monto: costoTitulacion,
      pct: total > 0 ? Math.round((costoTitulacion / total) * 100) : 0,
      barClass: 'bg-slate-600',
      dotClass: 'bg-slate-600'
    },
    {
      id: 'operativo',
      nombre: esSupervivencia ? 'Gasto operativo (Superv.)' : 'Gasto operativo',
      monto: costoOperativo,
      pct: total > 0 ? Math.round((costoOperativo / total) * 100) : 0,
      barClass: esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700',
      dotClass: esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700'
    }
  ];

  return (
    <div className="my-2.5 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-700">
        <span className="font-bold">Cómo se divide tu inversión directa</span>
        <strong className="font-black text-slate-900">{formatoMoneda(total)}</strong>
      </div>
      <div
        role="img"
        aria-label={`Composición de inversión directa: ${tramos.map(t => `${t.nombre} ${t.pct}%`).join(', ')}`}
        className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200 border border-slate-200"
      >
        {total > 0 &&
          tramos.map(t => {
            const ancho = (t.monto / total) * 100;
            if (ancho <= 0) return null;
            return (
              <div
                key={t.id}
                style={{ width: `${ancho}%` }}
                className={`h-full border-r border-white last:border-r-0 transition-all duration-500 ${t.barClass}`}
              />
            );
          })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-700">
        {tramos.map(t => (
          <span key={t.id} className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-xs shrink-0 ${t.dotClass}`} aria-hidden="true" />
            <span>
              {t.nombre}: <strong className="font-black text-slate-900">{t.pct}%</strong>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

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
    <div className="bg-slate-900/95 text-white p-2.5 rounded-xl border border-slate-700 shadow-xl text-[11px] max-w-[215px]">
      <p className="font-black text-blue-300">{punto.etiqueta}</p>
      <p className="text-slate-300 mb-1.5">{etapaTexto}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-slate-300">Saldo acumulado:</span>
        <strong className={`font-black ${punto.acumuladoDesc >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
          {punto.acumuladoDesc >= 0 ? `+${formatoMoneda(punto.acumuladoDesc)}` : formatoMoneda(punto.acumuladoDesc)}
        </strong>
      </div>
      <div className="flex items-center justify-between gap-3 mt-0.5">
        <span className="text-slate-300">Flujo del año:</span>
        <strong className="text-white font-bold">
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

  // Maneja 100% negativo, 100% positivo y mixto sin división por cero
  let offsetCero = 0.5;
  if (maxVal <= 0) {
    offsetCero = 0;
  } else if (minVal >= 0) {
    offsetCero = 1;
  } else {
    offsetCero = Math.max(0, Math.min(1, maxVal / (maxVal - minVal)));
  }

  const anioPaybackEntero =
    paybackDescontado !== null && Number.isFinite(paybackDescontado)
      ? Math.min(30, Math.max(1, Math.round(paybackDescontado)))
      : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-black text-slate-900 block">
            Flujo neto acumulado a valor presente (estudios a 30 años)
          </span>
          <span className="text-[11px] text-slate-600 block">
            Debajo de $0 aún recuperas la inversión y el tiempo de estudio. Arriba de $0 es ganancia neta real (tasa {tasaDescuentoPct.toFixed(1)}%).
          </span>
        </div>
        <span
          className={`text-[11px] font-black px-2 py-0.5 rounded-md border ${
            vpn30Anios >= 0
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {anioPaybackEntero !== null ? `Equilibrio: ~año ${anioPaybackEntero}` : 'Sin cruce a positivo'}
        </span>
      </div>

      <div className="w-full h-44">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={serie} margin={{ top: 10, right: 10, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id={`split-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={0} stopColor="#059669" stopOpacity={0.35} />
                <stop offset={offsetCero} stopColor="#059669" stopOpacity={0.12} />
                <stop offset={offsetCero} stopColor="#E11D48" stopOpacity={0.14} />
                <stop offset={1} stopColor="#E11D48" stopOpacity={0.35} />
              </linearGradient>
              <linearGradient id={`stroke-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={0} stopColor="#047857" />
                <stop offset={offsetCero} stopColor="#047857" />
                <stop offset={offsetCero} stopColor="#BE123C" />
                <stop offset={1} stopColor="#BE123C" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="anioRelativo"
              type="number"
              domain={['dataMin', 'dataMax']}
              ticks={[serie[0].anioRelativo, 0, 10, 20, 30]}
              tickFormatter={(v: number) => (v === 0 ? 'Egreso' : v < 0 ? `${v}a` : `+${v}a`)}
              tick={{ fill: '#475569', fontSize: 10.5, fontWeight: 700 }}
              tickLine={false}
              axisLine={{ stroke: '#CBD5E1' }}
            />
            <YAxis
              width={48}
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
            <ReferenceLine x={0} stroke="#64748B" strokeDasharray="3 3" />
            {anioPaybackEntero !== null && (
              <ReferenceLine x={anioPaybackEntero} stroke="#047857" strokeDasharray="4 2" />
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
