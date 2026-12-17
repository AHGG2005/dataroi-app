"use client";

import React from 'react';

const formatoMoneda = (valor: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(valor || 0);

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
      nombre: esSupervivencia ? 'Gasto operativo (superv.)' : 'Gasto operativo',
      monto: costoOperativo,
      pct: total > 0 ? Math.round((costoOperativo / total) * 100) : 0,
      barClass: esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700',
      dotClass: esSupervivencia ? 'bg-emerald-700' : 'bg-amber-700'
    }
  ];

  return (
    <div className="my-2.5 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-700">
        <span className="font-bold">Inversión directa de bolsillo (composición)</span>
        <strong className="font-black text-slate-900 tabular-nums">{formatoMoneda(total)} MXN</strong>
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
                className={`h-full border-r border-white last:border-r-0 transition-[width] duration-500 ${t.barClass}`}
              />
            );
          })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-700">
        {tramos.map(t => (
          <span key={t.id} className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-xs shrink-0 ${t.dotClass}`} aria-hidden="true" />
            <span className="tabular-nums">
              {t.nombre}: <strong className="font-black text-slate-900">{t.pct}%</strong>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
