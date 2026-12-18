"use client";

import React, { useState } from 'react';
import { CheckCircle2, GraduationCap, ArrowRight, Building2 } from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';
import type { ContextoFichaCarrera, EmpleadorItemUI, SegmentoCalidadHover } from '@/lib/carreraDiagnostico';

interface CalidadEmpleadoresCardProps {
  ctx: ContextoFichaCarrera;
}

function DonutEmpleadoresSvg({
  items,
  ocupadosCount
}: {
  items: EmpleadorItemUI[];
  ocupadosCount: number;
}) {
  const r = 42;
  const cx = 56;
  const cy = 56;
  const circ = 2 * Math.PI * r;
  const suma = items.reduce((acc, it) => acc + Math.max(0, it.value), 0) || 100;

  const segmentos = items.reduce<Array<{ item: EmpleadorItemUI; len: number; offset: number; nextAcc: number }>>(
    (acc, it) => {
      const prevAcc = acc.length > 0 ? acc[acc.length - 1].nextAcc : 0;
      const frac = Math.max(0, it.value) / suma;
      const len = frac * circ;
      const offset = -prevAcc * circ;
      return [...acc, { item: it, len, offset, nextAcc: prevAcc + frac }];
    },
    []
  );

  const ocupadosCorto =
    ocupadosCount >= 1_000_000
      ? `${(ocupadosCount / 1_000_000).toFixed(1)}M`
      : ocupadosCount >= 1000
        ? `${Math.round(ocupadosCount / 1000)}k`
        : ocupadosCount.toLocaleString('es-MX');

  return (
    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
      <svg
        viewBox="0 0 112 112"
        role="img"
        aria-label={`Distribución de empleadores: ${items.map(e => `${e.name} ${e.value.toFixed(1)}%`).join(', ')}`}
        className="w-28 h-28 -rotate-90 block"
      >
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F1F5F9" strokeWidth={16} />
        {segmentos.map(({ item, len, offset }) => (
          <circle
            key={item.id}
            data-employer-pct={item.value.toFixed(1)}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={item.estilo.hex}
            strokeWidth={16}
            strokeDasharray={`${Math.max(0, len - 1.1)} ${circ}`}
            strokeDashoffset={offset}
          >
            <title>{`${item.name}: ${item.value.toFixed(1)}%`}</title>
          </circle>
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight pointer-events-none">
        <strong className="text-sm font-black text-slate-950 tabular-nums">{ocupadosCorto}</strong>
        <span className="text-[10px] font-bold text-slate-600">ocupados</span>
      </div>
    </div>
  );
}

const fmtPts = (val: number) => `${val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} pts`;

export default function CalidadEmpleadoresCard({ ctx }: CalidadEmpleadoresCardProps) {
  const {
    ocupadosCount,
    desempleoSeguro,
    desempleadosCount,
    tasaFormalidadPct,
    tasaFormalidadContractualPct,
    formalidadContractualPrepa,
    tasaInformalidadPct,
    countFormalidadTotal,
    countInformal,
    tasaEmpleoCalidadPct,
    calidadEstablePrepa,
    diffCalidadVsPrepa,
    desempleoPrepa,
    informalidadPrepaExacta,
    diffInformalidadVsPrepa,
    diffDesempleoVsPrepa,
    regionCortoUI,
    etiquetaGeneroActual,
    satPrepaActivo,
    listaEmpleadores
  } = ctx;

  const [segmentoCalidadHover, setSegmentoCalidadHover] = useState<SegmentoCalidadHover>(null);

  return (
    <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between space-y-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Calidad de ocupación ({ocupadosCount.toLocaleString('es-MX')} ocupados)</span>
          </h3>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 tabular-nums">
            Desempleo: {desempleoSeguro.toFixed(1)}% ({desempleadosCount.toLocaleString('es-MX')})
          </span>
        </div>

        {/* Bloque A: Universo total de ocupados (100% ENOE) */}
        <div className="mt-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-extrabold text-slate-700">
              Universo total de ocupados (100% clasificación INEGI)
            </span>
            <span className="font-bold text-slate-600 tabular-nums">
              {tasaFormalidadPct.toFixed(1)}% formal · {tasaInformalidadPct.toFixed(1)}% informal
            </span>
          </div>

          <div
            className="w-full h-7 rounded-xl overflow-hidden flex bg-slate-100 p-0.5 border border-slate-200/80"
            onMouseLeave={() => setSegmentoCalidadHover(null)}
          >
            <button
              type="button"
              aria-pressed={segmentoCalidadHover === 'formal'}
              aria-label={`Formalidad oficial INEGI: ${tasaFormalidadPct.toFixed(1)}%`}
              onClick={() => setSegmentoCalidadHover(prev => (prev === 'formal' ? null : 'formal'))}
              onMouseEnter={() => setSegmentoCalidadHover('formal')}
              style={{ width: `${tasaFormalidadPct}%` }}
              className={`h-full bg-teal-600 border-r border-white rounded-l-lg transition-opacity duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'formal' ? 'opacity-45' : 'opacity-100'}`}
            />
            <button
              type="button"
              aria-pressed={segmentoCalidadHover === 'informal'}
              aria-label={`Informalidad laboral INEGI: ${tasaInformalidadPct.toFixed(1)}%`}
              onClick={() => setSegmentoCalidadHover(prev => (prev === 'informal' ? null : 'informal'))}
              onMouseEnter={() => setSegmentoCalidadHover('informal')}
              style={{ width: `${tasaInformalidadPct}%` }}
              className={`h-full bg-slate-400 rounded-r-lg transition-opacity duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'informal' ? 'opacity-45' : 'opacity-100'}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs" onMouseLeave={() => setSegmentoCalidadHover(null)}>
            <div
              onMouseEnter={() => setSegmentoCalidadHover('formal')}
              className={`text-left p-3 rounded-xl border transition-[background-color,border-color,opacity,transform] duration-200 ${
                segmentoCalidadHover === 'formal'
                  ? 'bg-teal-50/70 border-teal-600 ring-2 ring-teal-500/15 -translate-y-0.5 shadow-xs'
                  : segmentoCalidadHover ? 'bg-slate-50 border-slate-200/80 opacity-65' : 'bg-white border-slate-200/80 hover:border-teal-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 font-bold text-slate-800">
                <button
                  type="button"
                  aria-pressed={segmentoCalidadHover === 'formal'}
                  onClick={() => setSegmentoCalidadHover(prev => (prev === 'formal' ? null : 'formal'))}
                  className="flex-1 text-left inline-flex items-center gap-1.5 min-h-[28px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-md"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-600 shrink-0" aria-hidden="true" />
                  <span>Formalidad oficial INEGI</span>
                </button>
                <MicroAyuda termino="formalidad" />
              </div>
              <p className="text-lg font-black text-teal-800 mt-0.5 tabular-nums">{tasaFormalidadPct.toFixed(1)}%</p>
              <p className="text-[11px] text-slate-600 tabular-nums">{countFormalidadTotal.toLocaleString('es-MX')} ocupados</p>
            </div>

            <div
              onMouseEnter={() => setSegmentoCalidadHover('informal')}
              className={`text-left p-3 rounded-xl border transition-[background-color,border-color,opacity,transform] duration-200 ${
                segmentoCalidadHover === 'informal'
                  ? 'bg-slate-100 border-slate-600 ring-2 ring-slate-500/15 -translate-y-0.5 shadow-xs'
                  : segmentoCalidadHover ? 'bg-slate-50 border-slate-200/80 opacity-65' : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 font-bold text-slate-800">
                <button
                  type="button"
                  aria-pressed={segmentoCalidadHover === 'informal'}
                  onClick={() => setSegmentoCalidadHover(prev => (prev === 'informal' ? null : 'informal'))}
                  className="flex-1 text-left inline-flex items-center gap-1.5 min-h-[28px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 rounded-md"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                  <span>Informalidad laboral</span>
                </button>
                <MicroAyuda termino="informalidad" />
              </div>
              <p className="text-lg font-black text-slate-900 mt-0.5 tabular-nums">{tasaInformalidadPct.toFixed(1)}%</p>
              <p className="text-[11px] text-slate-600 tabular-nums">{countInformal.toLocaleString('es-MX')} ocupados</p>
            </div>
          </div>
        </div>

        {/* Bloque B: Subgrupo de trabajadores asalariados (nómina) */}
        <div className="mt-3 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-2 text-xs">
          <span className="text-[11px] font-extrabold text-blue-900 block">
            Subgrupo de trabajadores asalariados (en nómina)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-white/90 px-3 py-2 rounded-lg border border-blue-200/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <span>Empleo estable</span>
                  <MicroAyuda termino="empleo_estable" />
                </span>
                <span className="block text-[10.5px] text-slate-600">Contrato escrito y AFORE</span>
              </div>
              <strong className="text-lg font-black text-blue-700 tabular-nums shrink-0">
                {tasaEmpleoCalidadPct.toFixed(1)}%
              </strong>
            </div>
            <div className="bg-white/90 px-3 py-2 rounded-lg border border-blue-200/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-slate-900 block">Cobertura contractual</span>
                <span className="block text-[10.5px] text-slate-600 tabular-nums">
                  {formalidadContractualPrepa !== null
                    ? `vs. ${formalidadContractualPrepa.toFixed(1)}% solo Prepa`
                    : 'Prestaciones básicas de ley'}
                </span>
              </div>
              <strong className="text-lg font-black text-slate-900 tabular-nums shrink-0">
                {tasaFormalidadContractualPct.toFixed(1)}%
              </strong>
            </div>
          </div>
        </div>

        {(calidadEstablePrepa !== null || desempleoPrepa !== null) && (
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-slate-800 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                <span>Frente a solo preparatoria en {regionCortoUI} ({etiquetaGeneroActual})</span>
              </span>
              {satPrepaActivo && (
                <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                  Muestra Prepa: {satPrepaActivo.n_encuestados_reales.toLocaleString('es-MX')} enc.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {calidadEstablePrepa !== null && diffCalidadVsPrepa !== null && (
                <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-600">Empleo estable</span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 tabular-nums ${
                      diffCalidadVsPrepa >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {fmtPts(diffCalidadVsPrepa)}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-700 inline-flex items-center gap-1 tabular-nums">
                    <span>{calidadEstablePrepa.toFixed(1)}%</span>
                    <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <strong className="text-slate-950 font-black">{tasaEmpleoCalidadPct.toFixed(1)}%</strong>
                  </div>
                </div>
              )}

              {informalidadPrepaExacta !== null && diffInformalidadVsPrepa !== null && (
                <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-600">Informalidad</span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 tabular-nums ${
                      diffInformalidadVsPrepa <= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {fmtPts(diffInformalidadVsPrepa)}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-700 inline-flex items-center gap-1 tabular-nums">
                    <span>{informalidadPrepaExacta.toFixed(1)}%</span>
                    <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <strong className="text-slate-950 font-black">{tasaInformalidadPct.toFixed(1)}%</strong>
                  </div>
                </div>
              )}

              {desempleoPrepa !== null && diffDesempleoVsPrepa !== null && (
                <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-600">Desempleo</span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 tabular-nums ${
                      diffDesempleoVsPrepa <= 0.3 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {fmtPts(diffDesempleoVsPrepa)}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-700 inline-flex items-center gap-1 tabular-nums">
                    <span>{desempleoPrepa.toFixed(1)}%</span>
                    <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <strong className="text-slate-950 font-black">{desempleoSeguro.toFixed(1)}%</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Distribución de empleadores: Donut SVG compacto + tabla semántica alineada */}
      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-base font-black text-slate-900 flex items-center gap-2 mb-1">
          <Building2 className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
          <span>Distribución de empleadores (composición 100%)</span>
        </h3>
        <p className="text-xs text-slate-600 mb-3.5">
          Proporción de profesionistas ocupados según tamaño y tipo de establecimiento. Cada tipo conserva el mismo color en todo el sitio.
        </p>

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <DonutEmpleadoresSvg items={listaEmpleadores} ocupadosCount={ocupadosCount} />

          <ul className="w-full flex-1 space-y-1.5 text-xs">
            {listaEmpleadores.map((item, i) => {
              const conteoPersonasSector = Math.round(ocupadosCount * (item.value / 100));
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/80"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-sm shrink-0 ${item.estilo.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-black border shrink-0 ${item.estilo.badgeClass}`}>
                      #{i + 1}
                    </span>
                    <span className="font-bold text-slate-800 leading-snug line-clamp-2" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                    <span className="hidden md:inline text-[11px] font-semibold text-slate-500">
                      {conteoPersonasSector.toLocaleString('es-MX')} prof.
                    </span>
                    <strong className="font-black text-slate-950 min-w-[3.2rem] text-right">
                      {item.value.toFixed(1)}%
                    </strong>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
