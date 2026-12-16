"use client";

import React, { useState } from 'react';
import { CheckCircle2, GraduationCap, ArrowRight, Building2 } from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';
import type { ContextoFichaCarrera, SegmentoCalidadHover } from '@/lib/carreraDiagnostico';

interface CalidadEmpleadoresCardProps {
  ctx: ContextoFichaCarrera;
}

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
            <CheckCircle2 className="w-5 h-5 text-blue-600" aria-hidden="true" />
            Calidad de ocupación ({ocupadosCount.toLocaleString('es-MX')} ocupados)
          </h3>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
            Desempleo: {desempleoSeguro.toFixed(1)}% ({desempleadosCount.toLocaleString('es-MX')})
          </span>
        </div>
        <p className="text-xs text-slate-600 mb-3">
          La barra reparte al 100% de las personas ocupadas según clasificación oficial del INEGI (<strong className="text-slate-900">{tasaFormalidadPct}% formalidad oficial INEGI</strong>). Entre trabajadores asalariados: <strong className="text-slate-800">{tasaFormalidadContractualPct}% cobertura contractual</strong>{formalidadContractualPrepa !== null ? ` (vs. ${formalidadContractualPrepa}% Prepa)` : ''}.
        </p>

        <div
          className="w-full h-8 rounded-xl overflow-hidden flex bg-slate-100 mb-3 p-0.5 border border-slate-200/80"
          onMouseLeave={() => setSegmentoCalidadHover(null)}
        >
          <button
            type="button"
            aria-pressed={segmentoCalidadHover === 'formal'}
            aria-label={`Formalidad oficial INEGI: ${tasaFormalidadPct}%`}
            onClick={() => setSegmentoCalidadHover(prev => (prev === 'formal' ? null : 'formal'))}
            onMouseEnter={() => setSegmentoCalidadHover('formal')}
            style={{ width: `${tasaFormalidadPct}%` }}
            className={`h-full bg-teal-600 border-r border-white rounded-l-lg transition-opacity duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'formal' ? 'opacity-45' : 'opacity-100'}`}
          />
          <button
            type="button"
            aria-pressed={segmentoCalidadHover === 'informal'}
            aria-label={`Informalidad laboral INEGI: ${tasaInformalidadPct}%`}
            onClick={() => setSegmentoCalidadHover(prev => (prev === 'informal' ? null : 'informal'))}
            onMouseEnter={() => setSegmentoCalidadHover('informal')}
            style={{ width: `${tasaInformalidadPct}%` }}
            className={`h-full bg-slate-400 rounded-r-lg transition-opacity duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${segmentoCalidadHover && segmentoCalidadHover !== 'informal' ? 'opacity-45' : 'opacity-100'}`}
          />
        </div>

        {/* Solo las 2 tarjetas ligadas a la barra 100% */}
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
            <p className="text-lg font-black text-teal-800 mt-0.5 tabular-nums">{tasaFormalidadPct}%</p>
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
            <p className="text-lg font-black text-slate-900 mt-0.5 tabular-nums">{tasaInformalidadPct}%</p>
            <p className="text-[11px] text-slate-600 tabular-nums">{countInformal.toLocaleString('es-MX')} ocupados</p>
          </div>
        </div>

        {/* Franja secundaria diferenciada para Empleo estable (sin puntito falso de leyenda) */}
        <div className="mt-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50/50 border border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
              <span>Empleo estable</span>
              <MicroAyuda termino="empleo_estable" />
            </span>
            <span className="block text-[11px] text-slate-600">
              Medido solo entre trabajadores asalariados (contrato escrito y AFORE)
            </span>
          </div>
          <strong className="text-xl font-black text-blue-700 tabular-nums">
            {tasaEmpleoCalidadPct}%
          </strong>
        </div>

        {(calidadEstablePrepa !== null || desempleoPrepa !== null) && (
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-slate-800 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-slate-600" aria-hidden="true" />
                Diferencia frente a solo preparatoria en {regionCortoUI} ({etiquetaGeneroActual})
              </span>
              {satPrepaActivo && (
                <span className="text-[11px] font-bold text-slate-600">
                  Muestra Prepa: {satPrepaActivo.n_encuestados_reales.toLocaleString('es-MX')} enc.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {calidadEstablePrepa !== null && diffCalidadVsPrepa !== null && (
                <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] font-bold text-slate-600 block">Empleo estable</span>
                  <div className="flex items-center justify-between gap-1 mt-0.5 tabular-nums">
                    <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                      {calidadEstablePrepa}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{tasaEmpleoCalidadPct}%</strong>
                    </span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 ${
                      diffCalidadVsPrepa >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {diffCalidadVsPrepa >= 0 ? `+${diffCalidadVsPrepa}` : diffCalidadVsPrepa} pts
                    </span>
                  </div>
                </div>
              )}

              {informalidadPrepaExacta !== null && diffInformalidadVsPrepa !== null && (
                <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] font-bold text-slate-600 block">Informalidad</span>
                  <div className="flex items-center justify-between gap-1 mt-0.5 tabular-nums">
                    <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                      {informalidadPrepaExacta}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{tasaInformalidadPct}%</strong>
                    </span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 ${
                      diffInformalidadVsPrepa <= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {diffInformalidadVsPrepa > 0 ? `+${diffInformalidadVsPrepa}` : diffInformalidadVsPrepa} pts
                    </span>
                  </div>
                </div>
              )}

              {desempleoPrepa !== null && diffDesempleoVsPrepa !== null && (
                <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80">
                  <span className="text-[11px] font-bold text-slate-600 block">Desempleo abierto</span>
                  <div className="flex items-center justify-between gap-1 mt-0.5 tabular-nums">
                    <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                      {desempleoPrepa}% <ArrowRight className="w-2.5 h-2.5 text-slate-400" /> <strong className="text-slate-900">{desempleoSeguro.toFixed(1)}%</strong>
                    </span>
                    <span className={`font-black px-1.5 py-0.5 rounded text-[10.5px] whitespace-nowrap shrink-0 ${
                      diffDesempleoVsPrepa <= 0.3 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {diffDesempleoVsPrepa > 0 ? `+${diffDesempleoVsPrepa}` : diffDesempleoVsPrepa} pts
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-base font-black text-slate-900 flex items-center gap-2 mb-1">
          <Building2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
          Distribución de empleadores (composición 100%)
        </h3>
        <p className="text-xs text-slate-600 mb-3.5">
          Proporción real de profesionistas ocupados según el tamaño y tipo de establecimiento donde trabajan.
        </p>

        <div
          role="img"
          aria-label={`Distribución de empleadores: ${listaEmpleadores.map(e => `${e.name} ${e.value.toFixed(1)}%`).join(', ')}`}
          className="w-full h-7 rounded-xl overflow-hidden flex bg-slate-100 border border-slate-200/80 mb-3.5"
        >
          {listaEmpleadores.map((item) => (
            <div
              key={item.id}
              data-employer-pct={item.value.toFixed(1)}
              title={`${item.name}: ${item.value.toFixed(1)}%`}
              style={{ width: `${Math.max(0, item.value)}%` }}
              className={`h-full border-r-2 border-white last:border-r-0 transition-[width] duration-500 flex items-center justify-center text-[11px] font-black text-white overflow-hidden ${item.estilo.barClass}`}
            >
              {item.value >= 9 ? `${Math.round(item.value)}%` : ''}
            </div>
          ))}
        </div>

        <ul className="space-y-2 text-xs">
          {listaEmpleadores.map((item, i) => {
            const conteoPersonasSector = Math.round(ocupadosCount * (item.value / 100));
            return (
              <li
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/80"
              >
                <div className="flex items-start sm:items-center justify-between gap-2 min-w-0 flex-1">
                  <div className="flex items-start sm:items-center gap-2 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-sm shrink-0 mt-0.5 sm:mt-0 ${item.estilo.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-black border shrink-0 ${item.estilo.badgeClass}`}>
                      #{i + 1}
                    </span>
                    <span className="font-bold text-slate-800 leading-snug">{item.name}</span>
                  </div>
                  <strong className="sm:hidden font-black text-slate-950 shrink-0 text-right tabular-nums">
                    {item.value.toFixed(1)}%
                  </strong>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-6 sm:pl-0 shrink-0">
                  <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                    {conteoPersonasSector.toLocaleString('es-MX')} prof.
                  </span>
                  <strong className="hidden sm:inline font-black text-slate-950 min-w-[3.2rem] text-right tabular-nums">
                    {item.value.toFixed(1)}%
                  </strong>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
