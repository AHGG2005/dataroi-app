"use client";

import React from 'react';
import { TrendingUp } from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';
import {
  formatoMoneda,
  formatoMonedaCorta,
  type ContextoFichaCarrera
} from '@/lib/carreraDiagnostico';

interface ProgresionEdadSectionProps {
  ctx: ContextoFichaCarrera;
}

export default function ProgresionEdadSection({ ctx }: ProgresionEdadSectionProps) {
  const {
    regionCortoUI,
    etiquetaGeneroActual,
    edadUsaRespaldoNacional,
    sueldoJovenCarrera,
    sueldoConsolidado30_40,
    sueldoSenior41Mas,
    perfilEdadUI,
    sueldoPrepaJoven,
    sueldoPrepa30Mas,
    sueldoP25Carrera,
    sueldoP50Carrera,
    sueldoP75Carrera
  } = ctx;

  const escalones = [
    {
      id: '22_29',
      titulo: '22–29 años · Recién egresado',
      sueldo: sueldoJovenCarrera,
      n: perfilEdadUI?.n_joven_22_29 ?? 0,
      barClass: 'bg-gradient-to-r from-sky-600 to-blue-500'
    },
    {
      id: '30_40',
      titulo: '30–40 años · Consolidado',
      sueldo: sueldoConsolidado30_40,
      n: perfilEdadUI?.n_consolidado_30_40 ?? 0,
      barClass: 'bg-gradient-to-r from-blue-700 to-indigo-600'
    },
    {
      id: '41_mas',
      titulo: '41+ años · Senior',
      sueldo: sueldoSenior41Mas,
      n: perfilEdadUI?.n_senior_41_mas ?? 0,
      barClass: 'bg-gradient-to-r from-indigo-800 to-slate-800'
    }
  ];

  const maxEsc = Math.max(
    18000,
    sueldoPrepaJoven,
    sueldoPrepa30Mas,
    ...escalones.map(e => Number(e.sueldo || 0))
  );
  const posPrepaJovenPct = Math.max(4, Math.min(97, (sueldoPrepaJoven / maxEsc) * 100));
  const posPrepa30MasPct = Math.max(4, Math.min(97, (sueldoPrepa30Mas / maxEsc) * 100));

  return (
    <div className="lg:col-span-7 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
          <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Progresión salarial por etapa ({edadUsaRespaldoNacional ? 'Ref. nacional' : regionCortoUI})</span>
          </h2>
          {sueldoJovenCarrera != null && (sueldoSenior41Mas != null || sueldoConsolidado30_40 != null) && (
            (() => {
              const sueldoTope = sueldoSenior41Mas ?? sueldoConsolidado30_40 ?? sueldoJovenCarrera;
              const crecPct = sueldoJovenCarrera > 0 ? Math.round(((sueldoTope - sueldoJovenCarrera) / sueldoJovenCarrera) * 100) : 0;
              return (
                <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${
                  crecPct >= 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}>
                  {crecPct >= 0 ? `+${crecPct}%` : `${crecPct}%`} de trayectoria
                </span>
              );
            })()
          )}
        </div>
        <p className="text-xs text-slate-600 mb-4">
          {edadUsaRespaldoNacional
            ? `Muestra por grupo etario insuficiente en ${regionCortoUI}. Se muestran los escalones nacionales observados en ENOE (${etiquetaGeneroActual}).`
            : `Progresión salarial real observada por etapa profesional en ENOE (${regionCortoUI} · ${etiquetaGeneroActual}) con referencia de Solo Prepa joven (22–29).`}
        </p>

        <div className="space-y-3.5">
          {escalones.map(esc => {
            const disp = esc.sueldo != null && esc.sueldo > 0;
            const anchoPct = disp ? Math.max(8, Math.min(98, (Number(esc.sueldo) / maxEsc) * 100)) : 0;
            const esJoven = esc.id === '22_29';
            const prepaPos = esJoven ? posPrepaJovenPct : posPrepa30MasPct;
            const prepaMonto = esJoven ? sueldoPrepaJoven : sueldoPrepa30Mas;
            return (
              <div key={esc.id} className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">{esc.titulo}</span>
                    {esc.n > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 whitespace-nowrap">
                        n = {esc.n.toLocaleString('es-MX')} enc.
                      </span>
                    )}
                    {esc.n > 0 && esc.n < 25 && (
                      <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                        Muestra reducida (suavizada)
                      </span>
                    )}
                  </div>
                  <strong className="text-sm font-black text-slate-950">
                    {disp ? `${formatoMoneda(Number(esc.sueldo))}/mes` : 'Muestra insuficiente'}
                  </strong>
                </div>

                <div className="w-full h-3.5 bg-slate-100 rounded-full relative overflow-visible border border-slate-200/70">
                  {disp && (
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${esc.barClass}`}
                      style={{ width: `${anchoPct}%` }}
                    />
                  )}
                  <div
                    title={`Solo Prepa ${esJoven ? '22–29 años' : '30+ años'}: ${formatoMoneda(prepaMonto)}/mes`}
                    className="absolute -top-1 -bottom-1 w-1 bg-amber-700 rounded-full z-10"
                    style={{ left: `calc(${prepaPos}% - 2px)` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-600">
        {sueldoP50Carrera != null && sueldoP25Carrera != null && sueldoP75Carrera != null && (
          <div className="bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-slate-700">
            <span>
              Dispersión salarial real: la mitad central gana entre <strong className="text-slate-900">{formatoMoneda(sueldoP25Carrera)}</strong> (P25) y <strong className="text-slate-900">{formatoMoneda(sueldoP75Carrera)}</strong> (P75) al mes · Mediana (P50): <strong className="text-slate-900">{formatoMoneda(sueldoP50Carrera)}</strong>
            </span>
            <MicroAyuda termino="mediana_cuartiles" />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-1 h-3.5 bg-amber-700 rounded-full inline-block shrink-0" aria-hidden="true" />
            Marca ámbar = Solo Prepa: {formatoMonedaCorta(sueldoPrepaJoven)} (22–29) · {formatoMonedaCorta(sueldoPrepa30Mas)} (30+)
          </span>
          <span>Fuente: Microdatos ENOE (INEGI)</span>
        </div>
      </div>
    </div>
  );
}
