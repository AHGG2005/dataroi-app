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
    sueldoP75Carrera,
    sueldoParaRadar
  } = ctx;

  const escalones = [
    {
      id: '22_29',
      rango: '22–29 años',
      etapa: 'Recién egresado',
      sueldo: sueldoJovenCarrera,
      n: perfilEdadUI?.n_joven_22_29 ?? 0,
      barClass: 'bg-sky-500'
    },
    {
      id: '30_40',
      rango: '30–40 años',
      etapa: 'Consolidado',
      sueldo: sueldoConsolidado30_40,
      n: perfilEdadUI?.n_consolidado_30_40 ?? 0,
      barClass: 'bg-blue-600'
    },
    {
      id: '41_mas',
      rango: '41+ años',
      etapa: 'Senior',
      sueldo: sueldoSenior41Mas,
      n: perfilEdadUI?.n_senior_41_mas ?? 0,
      barClass: 'bg-indigo-800'
    }
  ];

  const maxEsc = Math.max(
    18000,
    sueldoPrepaJoven,
    sueldoPrepa30Mas,
    ...escalones.map(e => Number(e.sueldo || 0))
  ) * 1.12;

  const prepaMin = Math.min(sueldoPrepaJoven, sueldoPrepa30Mas);
  const prepaMax = Math.max(sueldoPrepaJoven, sueldoPrepa30Mas);
  const prepaPromedioLinea = (prepaMin + prepaMax) / 2;
  const pctLineaPrepa = Math.max(10, Math.min(82, (prepaPromedioLinea / maxEsc) * 100));
  const etiquetaLineaPrepa =
    Math.abs(prepaMax - prepaMin) >= 500
      ? `Solo Prepa (${formatoMonedaCorta(prepaMin)}–${formatoMonedaCorta(prepaMax)})`
      : `Solo Prepa (${formatoMonedaCorta(prepaPromedioLinea)})`;

  const salto1 =
    sueldoJovenCarrera && sueldoConsolidado30_40 && sueldoJovenCarrera > 0
      ? Math.round(((sueldoConsolidado30_40 - sueldoJovenCarrera) / sueldoJovenCarrera) * 100)
      : null;
  const salto2 =
    sueldoConsolidado30_40 && sueldoSenior41Mas && sueldoConsolidado30_40 > 0
      ? Math.round(((sueldoSenior41Mas - sueldoConsolidado30_40) / sueldoConsolidado30_40) * 100)
      : null;

  // Escala del box-plot ciudadano (Candado 2: siempre contiene [P25, P75, Promedio])
  const tieneBoxPlot =
    sueldoP50Carrera != null &&
    sueldoP25Carrera != null &&
    sueldoP75Carrera != null &&
    sueldoP75Carrera > 0;

  let boxMinEsc = 0;
  let boxMaxEsc = 1;
  let pctP25 = 25;
  let pctP50 = 50;
  let pctP75 = 75;
  let pctPromedio = 55;

  if (tieneBoxPlot) {
    const rawMin = Math.min(sueldoP25Carrera, sueldoParaRadar);
    const rawMax = Math.max(sueldoP75Carrera, sueldoParaRadar);
    const pad = Math.max(1500, (rawMax - rawMin) * 0.14);
    boxMinEsc = Math.max(0, rawMin - pad);
    boxMaxEsc = rawMax + pad;
    const span = Math.max(1, boxMaxEsc - boxMinEsc);
    const toPct = (v: number) => Math.max(2, Math.min(98, ((v - boxMinEsc) / span) * 100));
    pctP25 = toPct(sueldoP25Carrera);
    pctP50 = toPct(sueldoP50Carrera);
    pctP75 = toPct(sueldoP75Carrera);
    pctPromedio = toPct(sueldoParaRadar);
  }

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
            : `Progresión salarial observada por etapa en ENOE (${regionCortoUI} · ${etiquetaGeneroActual}) frente a la línea punteada de solo preparatoria.`}
        </p>

        {/* Escalera de 3 columnas verticales + badges de salto */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80">
          <div className="flex justify-end mb-2.5">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50/95 border border-amber-200 text-[10.5px] font-extrabold text-amber-900 whitespace-nowrap">
              <span className="inline-block w-3.5 border-t-2 border-dashed border-amber-700/90" aria-hidden="true" />
              {etiquetaLineaPrepa}
            </span>
          </div>

          {(salto1 !== null || salto2 !== null) && (
            <div className="grid grid-cols-3 gap-3 mb-2 text-[11px] font-black text-center">
              <div className="text-slate-500 font-semibold">Inicio</div>
              <div>
                {salto1 !== null && (
                  <span className={`inline-block px-2 py-0.5 rounded-md border tabular-nums ${
                    salto1 >= 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}>
                    {salto1 >= 0 ? `+${salto1}%` : `${salto1}%`} vs. 22–29
                  </span>
                )}
              </div>
              <div>
                {salto2 !== null && (
                  <span className={`inline-block px-2 py-0.5 rounded-md border tabular-nums ${
                    salto2 >= 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}>
                    {salto2 >= 0 ? `+${salto2}%` : `${salto2}%`} vs. 30–40
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="relative h-48 border-b border-slate-200 pt-7">
            {/* Línea punteada de referencia Solo Prepa */}
            <div
              className="absolute left-0 right-0 border-t-2 border-dashed border-amber-700/85 z-20 pointer-events-none"
              style={{ bottom: `${pctLineaPrepa}%` }}
              aria-hidden="true"
            />

            <div className="grid grid-cols-3 gap-3 sm:gap-5 h-full items-end px-2 sm:px-4 relative z-10">
              {escalones.map(esc => {
                const disp = esc.sueldo != null && esc.sueldo > 0;
                const alturaPct = disp ? Math.max(10, Math.min(96, (Number(esc.sueldo) / maxEsc) * 100)) : 0;
                return (
                  <div key={esc.id} className="h-full flex flex-col justify-end items-center min-w-0">
                    {disp ? (
                      <>
                        <span className="text-xs sm:text-sm font-black text-slate-950 mb-1.5 tabular-nums text-center">
                          {formatoMoneda(Number(esc.sueldo))}
                        </span>
                        <div
                          className={`w-full max-w-[92px] rounded-t-xl transition-[height] duration-500 shadow-xs ${esc.barClass}`}
                          style={{ height: `${alturaPct}%` }}
                          aria-label={`${esc.rango} ${esc.etapa}: ${formatoMoneda(Number(esc.sueldo))} mensuales`}
                        />
                      </>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-500 mb-3 text-center">
                        Sin dato
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-5 pt-2.5 px-2 sm:px-4 text-center">
            {escalones.map(esc => (
              <div key={esc.id} className="min-w-0 space-y-0.5">
                <span className="block text-xs font-black text-slate-900">{esc.rango}</span>
                <span className="block text-[11px] font-semibold text-slate-600">{esc.etapa}</span>
                {esc.n > 0 && (
                  <span className="inline-block text-[10.5px] font-semibold text-slate-500 tabular-nums">
                    n = {esc.n.toLocaleString('es-MX')} enc.
                  </span>
                )}
                {esc.n > 0 && esc.n < 25 && (
                  <span className="block text-[10px] font-bold text-amber-800">
                    Muestra reducida
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Box-plot ciudadano de dispersión salarial */}
      <div className="pt-3 border-t border-slate-100 space-y-2.5 text-[11px] text-slate-600">
        {tieneBoxPlot && (
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5 text-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900 inline-flex items-center gap-1.5">
                <span>Dispersión salarial real: aquí gana la mitad central (P25–P75)</span>
                <MicroAyuda termino="mediana_cuartiles" />
              </span>
              <span className="text-[11px] font-bold text-blue-800 tabular-nums">
                Típico (P50): {formatoMoneda(sueldoP50Carrera!)}/mes
              </span>
            </div>

            <div className="relative h-8 flex items-center px-1">
              <div className="w-full h-2 bg-slate-200/90 rounded-full relative">
                {/* Tramo sombreado P25 a P75 */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 h-4 rounded-md bg-blue-200/90 border border-blue-400"
                  style={{ left: `${pctP25}%`, width: `${Math.max(4, pctP75 - pctP25)}%` }}
                  title={`Mitad central (P25–P75): ${formatoMoneda(sueldoP25Carrera!)} a ${formatoMoneda(sueldoP75Carrera!)}`}
                />
                {/* Marca vertical discreta de Promedio */}
                <div
                  className="absolute -top-2 -bottom-2 w-0.5 bg-slate-800 z-10"
                  style={{ left: `${pctPromedio}%` }}
                  title={`Promedio consolidado: ${formatoMoneda(sueldoParaRadar)}/mes`}
                />
                {/* Punto sólido en P50 (Sueldo típico / mediana) */}
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-blue-700 border-2 border-white shadow-sm z-20"
                  style={{ left: `${pctP50}%` }}
                  title={`Sueldo típico / mediana (P50): ${formatoMoneda(sueldoP50Carrera!)}/mes`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <span>
                P25: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoP25Carrera!)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-700 inline-block" aria-hidden="true" />
                Sueldo típico (P50): <strong className="text-blue-800 font-black">{formatoMoneda(sueldoP50Carrera!)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-0.5 h-3 bg-slate-800 inline-block" aria-hidden="true" />
                Promedio: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoParaRadar)}</strong>
              </span>
              <span>
                P75: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoP75Carrera!)}</strong>
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-4 border-t-2 border-dashed border-amber-700 inline-block shrink-0" aria-hidden="true" />
            Línea punteada = Solo Prepa ({formatoMonedaCorta(sueldoPrepaJoven)} joven · {formatoMonedaCorta(sueldoPrepa30Mas)} 30+)
          </span>
          <span>Fuente: Microdatos ENOE (INEGI)</span>
        </div>
      </div>
    </div>
  );
}
