"use client";

import React, { useState } from 'react';
import { MapPin, Crown } from 'lucide-react';
import type { RegionClave } from '@/lib/dataroiEngine';
import {
  formatoMoneda,
  formatoMonedaCorta,
  resolverEtiquetaLider,
  type ContextoFichaCarrera
} from '@/lib/carreraDiagnostico';

interface TermometrosRegionalesCardProps {
  ctx: ContextoFichaCarrera;
  regionActiva: RegionClave;
  onSelectRegion: (region: RegionClave) => void;
}

export default function TermometrosRegionalesCard({
  ctx,
  regionActiva,
  onSelectRegion
}: TermometrosRegionalesCardProps) {
  const { filasComparativaRegional, techoDinamicoSueldoRegional } = ctx;
  const [metricaRegionalVista, setMetricaRegionalVista] = useState<'sueldo' | 'formalidad'>('sueldo');
  const regionesConMuestra = filasComparativaRegional.filter(r => r.celdaDisponible);
  const esVistaSueldo = metricaRegionalVista === 'sueldo';

  const ticksEje = esVistaSueldo
    ? [0, 0.25, 0.5, 0.75, 1].map(f => ({
        pct: f * 100,
        label: f === 0 ? '$0' : formatoMonedaCorta(Math.round((techoDinamicoSueldoRegional * f) / 500) * 500)
      }))
    : [0, 25, 50, 75, 100].map(v => ({
        pct: v,
        label: `${v}%`
      }));

  return (
    <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Comparativa por macrorregión</span>
          </h3>

          <div className="no-print inline-flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0" role="group" aria-label="Métrica regional">
            <button
              type="button"
              aria-pressed={esVistaSueldo}
              onClick={() => setMetricaRegionalVista('sueldo')}
              className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                esVistaSueldo ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Salario ($)
            </button>
            <button
              type="button"
              aria-pressed={!esVistaSueldo}
              onClick={() => setMetricaRegionalVista('formalidad')}
              className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                !esVistaSueldo ? 'bg-emerald-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Formalidad (%)
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-600 mb-3.5">
          {esVistaSueldo
            ? 'Haz clic en cualquier región para consultarla. Cada línea muestra la brecha salarial desde solo preparatoria (○) hasta esta carrera (●).'
            : 'Haz clic en cualquier región para consultarla. Cada línea muestra el salto en formalidad oficial INEGI desde solo preparatoria (○) hasta esta carrera (●).'}
        </p>

        {/* Eje compartido superior */}
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 px-3 pb-1.5 tabular-nums">
          {ticksEje.map(t => (
            <span key={t.pct}>{t.label}</span>
          ))}
        </div>

        <div className="space-y-2.5">
          {filasComparativaRegional.map((item) => {
            const esActiva = regionActiva === item.region;
            const disp = item.celdaDisponible;
            const etiquetaLider = disp
              ? resolverEtiquetaLider(regionesConMuestra, item.region, metricaRegionalVista)
              : null;

            const posCarreraPct = esVistaSueldo
              ? Math.max(4, Math.min(97, (item.sueldoCarrera / techoDinamicoSueldoRegional) * 100))
              : Math.max(4, Math.min(97, item.formalidadPct));

            const posPrepaPct = esVistaSueldo
              ? Math.max(4, Math.min(97, (item.sueldoPrepa / techoDinamicoSueldoRegional) * 100))
              : Math.max(4, Math.min(97, item.formalidadPrepaPct));

            const superaPrepa = esVistaSueldo
              ? item.sueldoCarrera >= item.sueldoPrepa
              : item.formalidadPct >= item.formalidadPrepaPct;

            const leftPuente = Math.min(posPrepaPct, posCarreraPct);
            const widthPuente = Math.abs(posCarreraPct - posPrepaPct);

            const valorPrincipalTexto = !disp
              ? 'Sin muestra'
              : esVistaSueldo
                ? formatoMoneda(item.sueldoCarrera)
                : `${item.formalidadPct.toFixed(1)}%`;

            const diffValor = esVistaSueldo ? Math.round(item.premioPct) : Number(item.diffFormalidadPts.toFixed(1));
            const textoBadgeDiff = !disp
              ? 'Sin dato'
              : esVistaSueldo
                ? `${diffValor >= 0 ? `+${diffValor}%` : `${diffValor}%`} vs. Prepa`
                : `${diffValor >= 0 ? `+${diffValor.toFixed(1)}` : diffValor.toFixed(1)} pts`;

            const textoRefPrepa = esVistaSueldo
              ? `Prepa: ${formatoMoneda(item.sueldoPrepa)}`
              : `Prepa: ${item.formalidadPrepaPct.toFixed(1)}%`;

            const colorPuente = !superaPrepa
              ? 'bg-rose-500'
              : esVistaSueldo
                ? 'bg-blue-600'
                : 'bg-emerald-600';

            const colorNodoCarrera = !superaPrepa
              ? 'bg-rose-600'
              : esVistaSueldo
                ? 'bg-blue-700'
                : 'bg-emerald-700';

            return (
              <button
                key={item.region}
                type="button"
                disabled={!disp}
                onClick={() => disp && onSelectRegion(item.region)}
                title={!disp ? `Muestra insuficiente en ${item.nombreCorto}` : `${item.nombreCorto} (${item.estados}) · Calificación DataROI: ${item.scoreDataROIRegional}/100`}
                className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors ${
                  !disp
                    ? 'border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed'
                    : esActiva
                      ? esVistaSueldo
                        ? 'border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15'
                        : 'border-emerald-600 bg-emerald-50/45 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/60 cursor-pointer'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-xs font-black ${esActiva ? (esVistaSueldo ? 'text-blue-700' : 'text-emerald-700') : 'text-slate-900'}`}>
                      {item.nombreCorto}
                    </span>
                    {etiquetaLider && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                        <Crown className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" />
                        {etiquetaLider === 'lider' ? 'Líder' : 'Mejor calif.'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <span className="text-xs sm:text-sm font-black text-slate-950">{valorPrincipalTexto}</span>
                    <span className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded leading-none whitespace-nowrap ${
                      !disp
                        ? 'bg-slate-200 text-slate-600'
                        : superaPrepa
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          : 'bg-rose-50 text-rose-700 border border-rose-200/70'
                    }`}>
                      {textoBadgeDiff}
                    </span>
                  </div>
                </div>

                {/* Riel Dumbbell compartido (○ Prepa ──────● Carrera) */}
                <div
                  className="relative h-5 flex items-center my-1"
                  aria-hidden="true"
                >
                  {/* Guías verticales sutiles a 25%, 50%, 75% */}
                  <div className="absolute inset-y-0 left-1/4 w-px bg-slate-200/70" />
                  <div className="absolute inset-y-0 left-1/2 w-px bg-slate-200/70" />
                  <div className="absolute inset-y-0 left-3/4 w-px bg-slate-200/70" />

                  {/* Riel base sutil */}
                  <div className="w-full h-1 bg-slate-200/80 rounded-full relative" />

                  {/* Puente de brecha entre Prepa y Carrera */}
                  {disp && (
                    <div
                      className={`absolute h-1.5 rounded-full transition-[left,width] duration-500 ${colorPuente}`}
                      style={{ left: `${leftPuente}%`, width: `${Math.max(1.5, widthPuente)}%` }}
                    />
                  )}

                  {/* Nodo hueco Solo Prepa (○) */}
                  <div
                    className="absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-800 -translate-x-1/2 z-10 shadow-2xs"
                    style={{ left: `${posPrepaPct}%` }}
                  />

                  {/* Nodo sólido Carrera (●) */}
                  {disp && (
                    <div
                      className={`absolute w-4 h-4 rounded-full border-2 border-white shadow-sm -translate-x-1/2 z-20 ${colorNodoCarrera}`}
                      style={{ left: `${posCarreraPct}%` }}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mt-1 tabular-nums">
                  <span className="text-slate-600 font-semibold">{textoRefPrepa}</span>
                  <span className={`font-bold ${esVistaSueldo ? 'text-blue-700' : 'text-emerald-700'}`}>
                    {!disp ? 'Muestra insuficiente' : `Calificación: ${item.scoreDataROIRegional}/100`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3 font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full bg-white border-2 border-slate-800" aria-hidden="true" />
            Solo preparatoria
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`inline-block w-3 h-3 rounded-full ${esVistaSueldo ? 'bg-blue-700' : 'bg-emerald-700'}`} aria-hidden="true" />
            Esta carrera
          </span>
        </div>
        {regionActiva !== 'nacional' && (
          <button
            type="button"
            onClick={() => onSelectRegion('nacional')}
            className="no-print font-bold text-blue-600 hover:underline cursor-pointer"
          >
            Restablecer a Nacional
          </button>
        )}
      </div>
    </div>
  );
}
