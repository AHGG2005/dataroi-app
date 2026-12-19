"use client";

import React from 'react';

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

interface PropsBarraComposicionROI {
  costoColegiatura: number;
  costoTitulacion: number;
  costoOperativo: number;
  esSupervivencia: boolean;
  esExcluido?: boolean;
}

export function BarraComposicionInversionROI({
  costoColegiatura,
  costoTitulacion,
  costoOperativo,
  esSupervivencia,
  esExcluido = false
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
      nombre: 'Titulación',
      monto: costoTitulacion,
      pct: total > 0 ? Math.round((costoTitulacion / total) * 100) : 0,
      barClass: 'bg-slate-600',
      dotClass: 'bg-slate-600'
    },
    {
      id: 'operativo',
      nombre: esExcluido
        ? 'Gasto operativo (excluido)'
        : esSupervivencia
          ? 'Gasto operativo (superv.)'
          : 'Gasto operativo',
      monto: costoOperativo,
      pct: total > 0 ? Math.round((costoOperativo / total) * 100) : 0,
      barClass: esExcluido ? 'bg-slate-400' : esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700',
      dotClass: esExcluido ? 'bg-slate-400' : esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700'
    }
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-slate-600">Composición de cartera directa</span>
        <span className="text-slate-500 font-semibold tabular-nums">100% del desembolso</span>
      </div>
      <div
        role="img"
        aria-label={`Composición de inversión directa: ${tramos.map(t => `${t.nombre} ${t.pct}%`).join(', ')}`}
        className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200"
      >
        {total > 0 &&
          tramos.map(t => {
            const ancho = (t.monto / total) * 100;
            if (ancho <= 0) return null;
            return (
              <div
                key={t.id}
                title={`${t.nombre}: ${formatoMoneda(t.monto)} (${t.pct}%)`}
                style={{ width: `${ancho}%` }}
                className={`h-full border-r border-white last:border-r-0 transition-[width] duration-300 ${t.barClass}`}
              />
            );
          })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-700">
        {tramos.map(t => (
          <span
            key={t.id}
            title={`${t.nombre}: ${formatoMoneda(t.monto)} MXN`}
            className="inline-flex items-center gap-1.5"
          >
            <span className={`w-2 h-2 rounded-xs shrink-0 ${t.dotClass}`} aria-hidden="true" />
            <span className="tabular-nums">
              {t.nombre} <strong className="font-black text-slate-900">{t.pct}%</strong>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
