"use client";

import React from 'react';
import MicroAyuda from '@/components/MicroAyuda';

export interface PropsRielesBarrerasChart {
  titulo: string;
  subtitulo: string;
  ayudaTermino?: 'desarraigo' | 'pluriempleo';
  valor: number;
  mediaContextual: number;
  mediaNacional: number;
  esVistaRegional: boolean;
  minEscala: number;
  maxEscala: number;
  unidad?: '%' | ' hrs' | 'estrato';
}

export default function RielesBarrerasChart({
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
}: PropsRielesBarrerasChart) {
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
  const diffFmt = esEscalaEstrato ? diff.toFixed(2) : diff.toFixed(1);
  const textoValor = esEscalaEstrato ? `${valor.toFixed(2)} / 4` : `${valor.toFixed(1)}${unidad}`;
  const textoMin = esEscalaEstrato ? `${minRiel.toFixed(1)}` : `${Math.round(minRiel)}${unidad}`;
  const textoMediaCtx = esEscalaEstrato ? `${mediaContextual.toFixed(2)}` : `${mediaContextual.toFixed(1)}${unidad}`;
  const textoMediaNac = esEscalaEstrato ? `${mediaNacional.toFixed(2)}` : `${mediaNacional.toFixed(1)}${unidad}`;
  const textoMax = esEscalaEstrato ? `${maxRiel.toFixed(1)}` : `${Math.round(maxRiel)}${unidad}`;

  const etiquetaMedia = esVistaRegional
    ? `Media: ${textoMediaCtx} (Nac ${textoMediaNac})`
    : `Media: ${textoMediaNac}`;
  const posEtiquetaMedia = Math.max(16, Math.min(84, posMedia));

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
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded tabular-nums ${colorBadge}`}>
            {diff > 0 ? `+${diffFmt}${sufijoDiff}` : `${diffFmt}${sufijoDiff}`} vs. media
          </span>
          <span className="text-sm font-black text-slate-900 min-w-[4rem] text-right tabular-nums">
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
            className={`absolute top-0 bottom-0 rounded-full transition-[left,width] duration-500 ${colorTallo}`}
            style={{ left: `${leftTallo}%`, width: `${Math.max(1.5, widthTallo)}%` }}
          />
        </div>

        <div
          aria-hidden="true"
          className="absolute -top-0.5 -bottom-0.5 z-10 -translate-x-1/2 pointer-events-none flex items-center justify-center"
          style={{ left: `${posMedia}%` }}
        >
          <svg width="4" height="20" viewBox="0 0 4 20" shapeRendering="geometricPrecision">
            <rect x="1" y="0" width="2" height="20" rx="1" fill="#0F172A" />
          </svg>
        </div>

        <div
          aria-hidden="true"
          className={`absolute w-4 h-4 rounded-full border-2 border-white ring-4 shadow-sm z-20 -translate-x-1/2 transition-[left] duration-500 ${colorNodo}`}
          style={{ left: `${posNodo}%` }}
        />
      </div>

      {/* Etiqueta de media alineada dinámicamente bajo posMedia */}
      <div className="relative h-4 text-[11px] text-slate-700 font-bold mb-0.5">
        <span
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${posEtiquetaMedia}%` }}
        >
          ▲ {etiquetaMedia}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="text-emerald-700 whitespace-nowrap">
          {esEscalaEstrato ? `← Origen más diverso (${textoMin})` : `← Menor carga (${textoMin})`}
        </span>
        <span className="text-amber-800 whitespace-nowrap text-right">
          {esEscalaEstrato ? `Origen más acomodado (${textoMax}) →` : `Mayor carga (${textoMax}) →`}
        </span>
      </div>
    </div>
  );
}
