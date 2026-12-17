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

function DiagramaCuartilicoTufteSvg({
  p25,
  p50,
  p75,
  promedio
}: {
  p25: number;
  p50: number;
  p75: number;
  promedio: number;
}) {
  const rawMin = Math.min(p25, p50, promedio);
  const rawMax = Math.max(p75, p50, promedio);
  const rangoBruto = Math.max(2000, rawMax - rawMin);
  const pasoTick = rangoBruto <= 9000 ? 2000 : rangoBruto <= 24000 ? 5000 : 10000;

  const minEscala = Math.max(0, Math.floor((rawMin - pasoTick * 0.45) / pasoTick) * pasoTick);
  const maxEscala = Math.ceil((rawMax + pasoTick * 0.45) / pasoTick) * pasoTick;
  const span = Math.max(pasoTick, maxEscala - minEscala);

  const ticks: number[] = [];
  for (let v = minEscala; v <= maxEscala + 1; v += pasoTick) {
    ticks.push(v);
    if (ticks.length > 8) break;
  }

  const W = 460;
  const H = 114;
  const padL = 22;
  const padR = 22;
  const plotW = W - padL - padR;

  const toX = (val: number) =>
    Number((padL + Math.max(0, Math.min(1, (val - minEscala) / span)) * plotW).toFixed(1));

  const xP25 = toX(p25);
  const xP50 = toX(p50);
  const xP75 = toX(p75);
  const xProm = toX(promedio);
  const boxW = Math.max(6, Number((xP75 - xP25).toFixed(1)));
  const anchoIzq = Math.max(0, xP50 - xP25);
  const anchoDer = Math.max(0, xP75 - xP50);
  const maxSubSeg = Math.max(anchoIzq, anchoDer);
  const mostrarTextoCentral = maxSubSeg >= 64;
  const xTextoCentral =
    anchoDer >= anchoIzq
      ? Number(((xP50 + 3 + xP75 - 2) / 2).toFixed(1))
      : Number(((xP25 + 2 + xP50 - 3) / 2).toFixed(1));

  // Clamping seguro de etiquetas superiores/inferiores para que jamás salgan del viewBox
  const xLabelP50 = Math.max(padL + 58, Math.min(W - padR - 58, xP50));
  const promEtiquetaAIzquierda = xProm > W - 115;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Diagrama cuartílico salarial: 25% gana hasta ${formatoMoneda(p25)}, típico o mediana P50 ${formatoMoneda(p50)}, promedio ${formatoMoneda(promedio)} y percentil 75 ${formatoMoneda(p75)} mensuales`}
      className="w-full h-auto block"
    >
      {/* Líneas guía verticales sutiles de la escala real */}
      {ticks.map(t => {
        const xt = toX(t);
        return (
          <g key={t}>
            <line x1={xt} y1={28} x2={xt} y2={88} stroke="#E2E8F0" strokeWidth={1} strokeDasharray="2 3" />
            <line x1={xt} y1={86} x2={xt} y2={91} stroke="#94A3B8" strokeWidth={1.2} />
            <text
              x={xt}
              y={104}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#64748B"
            >
              {t === 0 ? '$0' : `$${Math.round(t / 1000)}k`}
            </text>
          </g>
        );
      })}

      {/* Eje base horizontal ligero (Tufte) */}
      <line x1={padL} y1={88} x2={W - padR} y2={88} stroke="#CBD5E1" strokeWidth={1.2} />

      {/* Caja exacta P25-P75 sin colas falsas */}
      <rect
        x={xP25}
        y={38}
        width={boxW}
        height={24}
        rx={3}
        fill="#DBEAFE"
        stroke="#60A5FA"
        strokeWidth={1.2}
      />
      {/* Corchetes verticales exactos en P25 y P75 */}
      <line x1={xP25} y1={34} x2={xP25} y2={66} stroke="#1D4ED8" strokeWidth={2.2} strokeLinecap="round" />
      <line x1={xP75} y1={34} x2={xP75} y2={66} stroke="#1D4ED8" strokeWidth={2.2} strokeLinecap="round" />

      {mostrarTextoCentral && (
        <text
          x={xTextoCentral}
          y={53}
          textAnchor="middle"
          fontSize="9"
          fontWeight="800"
          fill="#1E40AF"
          opacity={0.8}
        >
          50% central
        </text>
      )}

      {/* Mediana P50: línea vertical gruesa + nodo superior + etiqueta única */}
      <line x1={xP50} y1={31} x2={xP50} y2={68} stroke="#1D4ED8" strokeWidth={3} strokeLinecap="round" />
      <circle cx={xP50} cy={31} r={4.5} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.6} />
      <text
        x={xLabelP50}
        y={17}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fill="#1E3A8A"
      >
        {`Típico (P50): ${formatoMoneda(p50)}`}
      </text>

      {/* Promedio: diamante hueco negro en nivel vertical diferenciado (y=75) */}
      <line x1={xProm} y1={62} x2={xProm} y2={70} stroke="#0F172A" strokeWidth={1.2} strokeDasharray="2 2" />
      <polygon
        points={`${xProm},69 ${xProm + 5.5},75 ${xProm},81 ${xProm - 5.5},75`}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={2.2}
      />
      <text
        x={xProm}
        y={79}
        textAnchor={promEtiquetaAIzquierda ? 'end' : 'start'}
        dx={promEtiquetaAIzquierda ? -9 : 9}
        fontSize="9.5"
        fontWeight="800"
        fill="#0F172A"
        stroke="#F8FAFC"
        strokeWidth={2.8}
        paintOrder="stroke"
      >
        {`Prom. ${formatoMonedaCorta(promedio)}`}
      </text>
    </svg>
  );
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
  ) * 1.15;

  const pctPrepaJoven = Math.max(8, Math.min(82, (sueldoPrepaJoven / maxEsc) * 100));
  const pctPrepa30Mas = Math.max(8, Math.min(82, (sueldoPrepa30Mas / maxEsc) * 100));
  const bottomPasoMin = Math.min(pctPrepaJoven, pctPrepa30Mas);
  const alturaConectorPaso = Math.abs(pctPrepa30Mas - pctPrepaJoven);

  const salto1 =
    sueldoJovenCarrera && sueldoConsolidado30_40 && sueldoJovenCarrera > 0
      ? Math.round(((sueldoConsolidado30_40 - sueldoJovenCarrera) / sueldoJovenCarrera) * 100)
      : null;
  const salto2 =
    sueldoConsolidado30_40 && sueldoSenior41Mas && sueldoConsolidado30_40 > 0
      ? Math.round(((sueldoSenior41Mas - sueldoConsolidado30_40) / sueldoConsolidado30_40) * 100)
      : null;

  const tieneBoxPlot =
    sueldoP50Carrera != null &&
    sueldoP25Carrera != null &&
    sueldoP75Carrera != null &&
    sueldoP75Carrera > 0;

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
                <span className={`text-xs font-black px-2.5 py-1 rounded-lg border tabular-nums ${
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
            : `Progresión salarial observada por etapa en ENOE (${regionCortoUI} · ${etiquetaGeneroActual}) frente a los peldaños de solo preparatoria.`}
        </p>

        {/* Escalera de 3 columnas verticales + peldaños reales de Solo Prepa */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80">
          <div className="flex justify-end mb-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-50/95 border border-amber-200 text-[10.5px] font-extrabold text-amber-900 whitespace-nowrap tabular-nums">
              <span className="inline-block w-3.5 border-t-2 border-dashed border-amber-700/90" aria-hidden="true" />
              Solo Prepa: {formatoMonedaCorta(sueldoPrepaJoven)} (22–29) · {formatoMonedaCorta(sueldoPrepa30Mas)} (30+)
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
            {/* Peldaño 1 de Solo Prepa (22–29 años) */}
            <div
              className="absolute left-0 w-1/3 border-t-2 border-dashed border-amber-700/90 z-20 pointer-events-none"
              style={{ bottom: `${pctPrepaJoven}%` }}
              aria-hidden="true"
            />
            {/* Conector vertical entre peldaño joven y 30+ */}
            {alturaConectorPaso > 0.5 && (
              <div
                className="absolute left-1/3 border-l-2 border-dashed border-amber-700/75 z-20 pointer-events-none"
                style={{ bottom: `${bottomPasoMin}%`, height: `${alturaConectorPaso}%` }}
                aria-hidden="true"
              />
            )}
            {/* Peldaño 2 de Solo Prepa (30–40 y 41+ años) */}
            <div
              className="absolute left-1/3 right-0 border-t-2 border-dashed border-amber-700/90 z-20 pointer-events-none"
              style={{ bottom: `${pctPrepa30Mas}%` }}
              aria-hidden="true"
            />

            <div className="grid grid-cols-3 gap-3 sm:gap-5 h-full items-end px-2 sm:px-4 relative z-10">
              {escalones.map(esc => {
                const disp = esc.sueldo != null && esc.sueldo > 0;
                const alturaPct = disp ? Math.max(10, Math.min(92, (Number(esc.sueldo) / maxEsc) * 100)) : 0;
                return (
                  <div key={esc.id} className="h-full flex flex-col justify-end items-center min-w-0">
                    {disp ? (
                      <>
                        <span className="relative z-30 bg-white/95 px-1.5 py-0.5 rounded-md text-xs sm:text-sm font-black text-slate-950 mb-1 tabular-nums text-center">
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

      {/* Diagrama cuartílico Tufte SVG (P25–P50–P75 + diamante Promedio) */}
      <div className="pt-3 border-t border-slate-100 space-y-2.5 text-[11px] text-slate-600">
        {tieneBoxPlot && (
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2 text-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900 inline-flex items-center gap-1.5">
                <span>Dispersión salarial real: aquí gana la mitad central (P25–P75)</span>
                <MicroAyuda termino="mediana_cuartiles" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-blue-800">
                <span className="w-3 h-2 rounded-[2px] bg-blue-100 border border-blue-400 inline-block" aria-hidden="true" />
                50% central
              </span>
            </div>

            <DiagramaCuartilicoTufteSvg
              p25={sueldoP25Carrera!}
              p50={sueldoP50Carrera!}
              p75={sueldoP75Carrera!}
              promedio={sueldoParaRadar}
            />

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums pt-1 border-t border-slate-200/60">
              <span>
                P25: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoP25Carrera!)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-700 inline-block" aria-hidden="true" />
                Típico (P50): <strong className="text-blue-800 font-black">{formatoMoneda(sueldoP50Carrera!)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                  <polygon points="5,1 9,5 5,9 1,5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
                </svg>
                Promedio: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoParaRadar)}</strong>
              </span>
              <span>
                P75: <strong className="text-slate-900 font-black">{formatoMoneda(sueldoP75Carrera!)}</strong>
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end text-[11px] text-slate-600">
          <span>Fuente: Microdatos ENOE (INEGI)</span>
        </div>
      </div>
    </div>
  );
}
