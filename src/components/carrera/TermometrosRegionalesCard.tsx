"use client";

import React, { useState } from 'react';
import { MapPin, Crown } from 'lucide-react';
import type { RegionClave } from '@/lib/dataroiEngine';
import {
  formatoMoneda,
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

  return (
    <div className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600" aria-hidden="true" />
            Comparativa por macrorregión
          </h3>

          <div className="no-print inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              aria-pressed={metricaRegionalVista === 'sueldo'}
              onClick={() => setMetricaRegionalVista('sueldo')}
              className={`px-3 py-1 min-h-[36px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                metricaRegionalVista === 'sueldo' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vista: salario ($)
            </button>
            <button
              type="button"
              aria-pressed={metricaRegionalVista === 'formalidad'}
              onClick={() => setMetricaRegionalVista('formalidad')}
              className={`px-3 py-1 min-h-[36px] rounded-lg text-xs font-black transition-colors active:scale-95 cursor-pointer ${
                metricaRegionalVista === 'formalidad' ? 'bg-emerald-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vista: formalidad (%)
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          {metricaRegionalVista === 'sueldo'
            ? 'Haz clic en cualquier región para consultarla. Los termómetros azules comparan el sueldo frente a la línea negra de Preparatoria.'
            : 'Haz clic en cualquier región para consultarla. Los termómetros esmeralda comparan la formalidad oficial INEGI frente a solo Preparatoria.'}
        </p>

        <div className="space-y-2.5 pt-1">
          {filasComparativaRegional.map((item) => {
            const esActiva = regionActiva === item.region;
            const esVistaSueldo = metricaRegionalVista === 'sueldo';
            const disp = item.celdaDisponible;
            const etiquetaLider = disp
              ? resolverEtiquetaLider(regionesConMuestra, item.region, metricaRegionalVista)
              : null;

            const anchoBarraPct = esVistaSueldo
              ? Math.max(8, Math.min(96, (item.sueldoCarrera / techoDinamicoSueldoRegional) * 100))
              : Math.max(8, Math.min(96, item.formalidadPct));

            const posMarcaPrepaPct = esVistaSueldo
              ? Math.max(6, Math.min(94, (item.sueldoPrepa / techoDinamicoSueldoRegional) * 100))
              : Math.max(6, Math.min(94, item.formalidadPrepaPct));

            const valorPrincipalTexto = !disp
              ? 'Sin muestra'
              : esVistaSueldo
                ? formatoMoneda(item.sueldoCarrera)
                : `${Math.round(item.formalidadPct)}%`;

            const diffValor = esVistaSueldo ? Math.round(item.premioPct) : Math.round(item.diffFormalidadPts);
            const textoBadgeDiff = !disp
              ? 'Sin dato'
              : esVistaSueldo
                ? `${diffValor >= 0 ? `+${diffValor}%` : `${diffValor}%`} vs. Prepa`
                : `${diffValor >= 0 ? `+${diffValor}` : `${diffValor}`} pts vs. Prepa`;

            const textoRefPrepa = esVistaSueldo
              ? `Prepa: ${formatoMoneda(item.sueldoPrepa)}`
              : `Prepa: ${Math.round(item.formalidadPrepaPct)}%`;

            const claseGradienteHorizontal = esVistaSueldo
              ? esActiva
                ? 'bg-gradient-to-r from-blue-700 via-blue-600 to-sky-400'
                : 'bg-gradient-to-r from-blue-600/85 to-sky-400/85'
              : esActiva
                ? 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-400'
                : 'bg-gradient-to-r from-emerald-600/85 to-teal-400/85';

            return (
              <button
                key={item.region}
                type="button"
                disabled={!disp}
                onClick={() => disp && onSelectRegion(item.region)}
                title={!disp ? `Muestra insuficiente en ${item.nombreCorto}` : `${item.nombreCorto} (${item.estados}) · Calificación DataROI: ${item.scoreDataROIRegional}/100`}
                className={`w-full text-left p-3 rounded-xl border transition-colors ${
                  !disp
                    ? 'border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed'
                    : esActiva
                      ? esVistaSueldo
                        ? 'border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15'
                        : 'border-emerald-600 bg-emerald-50/45 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-blue-300 cursor-pointer'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-xs font-black ${esActiva ? (esVistaSueldo ? 'text-blue-700' : 'text-emerald-700') : 'text-slate-900'}`}>
                      {item.nombreCorto}
                    </span>
                    {etiquetaLider && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black uppercase tracking-wider">
                        <Crown className="w-2.5 h-2.5 text-amber-600" aria-hidden="true" />
                        {etiquetaLider === 'lider' ? 'Líder' : 'Mejor calif.'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs sm:text-sm font-black text-slate-900">{valorPrincipalTexto}</span>
                    <span className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded leading-none whitespace-nowrap ${
                      !disp
                        ? 'bg-slate-200 text-slate-600'
                        : diffValor >= 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                    }`}>
                      {textoBadgeDiff}
                    </span>
                  </div>
                </div>

                <div className="w-full h-3 bg-slate-100 rounded-full relative border border-slate-200/70 overflow-visible my-1.5">
                  {disp && (
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${claseGradienteHorizontal}`}
                      style={{ width: `${anchoBarraPct}%` }}
                    />
                  )}
                  <div
                    title={textoRefPrepa}
                    className="absolute -top-0.5 -bottom-0.5 w-1 bg-slate-950 rounded-full z-20 shadow-xs"
                    style={{ left: `calc(${posMarcaPrepaPct}% - 2px)` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mt-1">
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

      <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="flex items-center gap-1.5 font-semibold text-slate-600">
          <span className="inline-block w-1 h-3.5 bg-slate-950 rounded-full" aria-hidden="true" />
          Marca negra = Solo preparatoria en esa región ({metricaRegionalVista === 'sueldo' ? 'salario' : 'formalidad'})
        </span>
        {regionActiva !== 'nacional' && (
          <button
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
