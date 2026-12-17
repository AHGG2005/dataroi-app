"use client";

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  PILARES_DATAROI_DEF,
  type ClavePilarDataROI
} from '@/lib/excelReportGenerator';
import type { RegionClave } from '@/lib/dataroiEngine';

export interface PerfilPilarDumbbell {
  cve: string;
  nombre: string;
  nombreCorto: string;
  sinMuestraContexto: boolean;
  paleta: {
    hex: string;
    forma: 'circle' | 'square' | 'diamond';
    nombre: string;
    pillSoftClass: string;
  };
  pilares: Record<ClavePilarDataROI, number>;
}

interface CompararPilaresDumbbellProps {
  perfilesComparados: PerfilPilarDumbbell[];
  pilaresMediosActivos: Record<ClavePilarDataROI, number> | null;
  regionActiva: RegionClave;
  regionCorto: string;
  todasSinMuestra: boolean;
}

function MarkerDumbbellSvg({
  forma,
  color,
  size = 13,
  resaltado = false
}: {
  forma: 'circle' | 'square' | 'diamond';
  color: string;
  size?: number;
  resaltado?: boolean;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" className="shrink-0 overflow-visible">
      {resaltado && (
        <circle cx="9" cy="9" r="8.2" fill="none" stroke={color} strokeWidth="1.6" opacity={0.45} />
      )}
      {forma === 'circle' && (
        <circle cx="9" cy="9" r="5.6" fill={color} stroke="#FFFFFF" strokeWidth="1.8" />
      )}
      {forma === 'square' && (
        <rect x="3.5" y="3.5" width="11" height="11" rx="2.2" fill={color} stroke="#FFFFFF" strokeWidth="1.8" />
      )}
      {forma === 'diamond' && (
        <polygon points="9,2.2 15.8,9 9,15.8 2.2,9" fill={color} stroke="#FFFFFF" strokeWidth="1.8" />
      )}
    </svg>
  );
}

/**
 * Calcula un desplazamiento vertical mínimo (±5 px o -6/0/+6 px) cuando dos o tres
 * carreras empatan exactamente (o quedan a <= 2 puntos) sobre el mismo riel 0-100.
 */
function calcularOffsetsEmpate(
  puntos: Array<{ cve: string; valor: number; sinMuestra: boolean }>
): Map<string, number> {
  const offsets = new Map<string, number>();
  const validos = puntos.filter(p => !p.sinMuestra).sort((a, b) => a.valor - b.valor);
  let i = 0;
  while (i < validos.length) {
    const grupo = [validos[i]];
    let j = i + 1;
    while (j < validos.length && Math.abs(validos[j].valor - grupo[grupo.length - 1].valor) <= 2) {
      grupo.push(validos[j]);
      j++;
    }
    if (grupo.length === 1) {
      offsets.set(grupo[0].cve, 0);
    } else if (grupo.length === 2) {
      offsets.set(grupo[0].cve, -5);
      offsets.set(grupo[1].cve, 5);
    } else {
      offsets.set(grupo[0].cve, -6);
      offsets.set(grupo[1].cve, 0);
      offsets.set(grupo[2].cve, 6);
    }
    i = j;
  }
  return offsets;
}

export default function CompararPilaresDumbbell({
  perfilesComparados,
  pilaresMediosActivos,
  regionActiva,
  regionCorto,
  todasSinMuestra
}: CompararPilaresDumbbellProps) {
  const [cveHover, setCveHover] = useState<string | null>(null);
  const [cveFija, setCveFija] = useState<string | null>(null);
  const cveActiva = cveHover ?? cveFija;

  const etiquetaPromedio =
    regionActiva === 'nacional' ? 'Promedio nacional' : `Promedio ${regionCorto}`;

  return (
    <section className="print-avoid-break bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
      {/* Cabecera + leyenda interactiva única */}
      <div className="space-y-2.5 pb-3 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-base sm:text-lg font-black text-slate-950">
            Desempeño en los 6 pilares DataROI (0–100)
          </h2>
          <p className="text-xs text-slate-600">
            Pasa el cursor o toca una carrera en la leyenda para resaltar su perfil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {perfilesComparados.map(p => {
            const esFija = cveFija === p.cve;
            const esResaltada = cveActiva === p.cve;
            const atenuada = Boolean(cveActiva) && !esResaltada;
            return (
              <button
                key={p.cve}
                type="button"
                aria-pressed={esFija}
                title={p.nombre}
                onMouseEnter={() => setCveHover(p.cve)}
                onMouseLeave={() => setCveHover(null)}
                onFocus={() => setCveHover(p.cve)}
                onBlur={() => setCveHover(null)}
                onClick={() => setCveFija(prev => (prev === p.cve ? null : p.cve))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-opacity cursor-pointer max-w-full ${
                  esFija
                    ? `${p.paleta.pillSoftClass} ring-1 ring-slate-400/50`
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                } ${atenuada ? 'opacity-45' : 'opacity-100'}`}
              >
                <MarkerDumbbellSvg forma={p.paleta.forma} color={p.paleta.hex} size={13} resaltado={esResaltada} />
                <span className="truncate max-w-[230px] sm:max-w-[260px]">{p.nombreCorto}</span>
              </button>
            );
          })}

          {pilaresMediosActivos && (
            <span className="inline-flex items-center gap-1.5 text-slate-700 px-2 py-1 text-[11px] font-bold">
              <span className="h-3.5 border-l-2 border-dashed border-slate-700 inline-block shrink-0" aria-hidden="true" />
              <span>{etiquetaPromedio}</span>
            </span>
          )}
        </div>
      </div>

      {todasSinMuestra ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-6 text-center space-y-2">
          <AlertTriangle className="w-6 h-6 text-amber-600 mx-auto" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-bold text-amber-900">
            Ninguna de las carreras seleccionadas alcanza muestra estadística directa para este cruce región/perfil.
          </p>
          <p className="text-xs text-amber-800">
            Cambia a &ldquo;Todo México&rdquo; o selecciona &ldquo;Todos&rdquo; para comparar los 6 pilares completos.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {PILARES_DATAROI_DEF.map(pilar => {
            const puntos = perfilesComparados.map(p => ({
              cve: p.cve,
              nombre: p.nombre,
              nombreCorto: p.nombreCorto,
              paleta: p.paleta,
              sinMuestra: p.sinMuestraContexto,
              valor: Math.max(0, Math.min(100, Math.round(p.pilares[pilar.key as ClavePilarDataROI] ?? 0)))
            }));

            const validos = puntos.filter(pt => !pt.sinMuestra);
            const minVal = validos.length > 0 ? Math.min(...validos.map(pt => pt.valor)) : 0;
            const maxVal = validos.length > 0 ? Math.max(...validos.map(pt => pt.valor)) : 0;
            const hayBrecha = validos.length >= 2 && maxVal > minVal;
            const offsets = calcularOffsetsEmpate(puntos);

            const mediaPilarRaw = pilaresMediosActivos?.[pilar.key as ClavePilarDataROI];
            const mediaPilar =
              typeof mediaPilarRaw === 'number' && Number.isFinite(mediaPilarRaw)
                ? Math.max(0, Math.min(100, Math.round(mediaPilarRaw)))
                : null;

            return (
              <div
                key={pilar.key}
                className="py-2.5 first:pt-1 last:pb-1 flex flex-col sm:grid sm:grid-cols-[204px_1fr_144px] sm:items-center gap-1.5 sm:gap-3.5"
              >
                {/* Nombre del pilar + metadatos (en móvil apila puntajes junto al encabezado) */}
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-[13px] font-black text-slate-900 leading-tight truncate">
                      {pilar.label}
                    </span>
                    <span className="sm:hidden text-[10.5px] font-bold text-slate-500 whitespace-nowrap tabular-nums">
                      Peso {pilar.pesoPct}%{mediaPilar !== null ? ` · Prom. ${mediaPilar}` : ''}
                    </span>
                  </div>

                  {/* Subtítulo en escritorio */}
                  <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                    <span>Peso {pilar.pesoPct}%</span>
                    {mediaPilar !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 font-bold">Prom. {mediaPilar}</span>
                      </>
                    )}
                  </div>

                  {/* Puntajes apilados arriba del riel en móvil (< 640px) */}
                  <div className="flex sm:hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                    {puntos.map(pt => {
                      const esLider = !pt.sinMuestra && hayBrecha && pt.valor === maxVal;
                      const atenuado = Boolean(cveActiva) && cveActiva !== pt.cve;
                      return (
                        <span
                          key={pt.cve}
                          className={`inline-flex items-center gap-1 transition-opacity ${
                            atenuado ? 'opacity-35' : 'opacity-100'
                          }`}
                        >
                          <MarkerDumbbellSvg forma={pt.paleta.forma} color={pt.paleta.hex} size={10} />
                          <span className={esLider ? 'font-black text-slate-950' : 'font-semibold text-slate-700'}>
                            {pt.sinMuestra ? 'N/D' : pt.valor}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Riel unificado 0–100 (Dumbbell + marcas ● ■ ◆ + promedio vertical único) */}
                <div className="relative h-7 flex items-center px-2">
                  <div className="relative w-full h-1.5 rounded-full bg-slate-100 border border-slate-200/80 overflow-visible">
                    {/* Guías 0, 25, 50, 75, 100 */}
                    {[0, 25, 50, 75, 100].map(tick => (
                      <div
                        key={tick}
                        className="absolute -top-1 -bottom-1 w-px bg-slate-200/90 pointer-events-none"
                        style={{ left: `${tick}%` }}
                        aria-hidden="true"
                      />
                    ))}

                    {/* Conector de rango min-max (Dumbbell) */}
                    {hayBrecha && (
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-slate-300/90"
                        style={{
                          left: `${minVal}%`,
                          width: `${Math.max(1, maxVal - minVal)}%`
                        }}
                        aria-hidden="true"
                      />
                    )}

                    {/* Marca única vertical discontinua del promedio contextual */}
                    {mediaPilar !== null && (
                      <div
                        title={`${etiquetaPromedio}: ${mediaPilar}/100`}
                        className="absolute -top-2 -bottom-2 border-l-2 border-dashed border-slate-700 z-10 pointer-events-none"
                        style={{ left: `${mediaPilar}%` }}
                      />
                    )}

                    {/* Marcadores ● ■ ◆ sobre el mismo carril con offset ante empates */}
                    {validos.map(pt => {
                      const offsetY = offsets.get(pt.cve) ?? 0;
                      const esResaltada = cveActiva === pt.cve;
                      const atenuada = Boolean(cveActiva) && !esResaltada;
                      return (
                        <div
                          key={pt.cve}
                          title={`${pt.nombre}: ${pt.valor}/100`}
                          onMouseEnter={() => setCveHover(pt.cve)}
                          onMouseLeave={() => setCveHover(null)}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 transition-opacity cursor-default ${
                            esResaltada ? 'z-30' : 'z-20'
                          } ${atenuada ? 'opacity-30' : 'opacity-100'}`}
                          style={{
                            left: `${pt.valor}%`,
                            top: `calc(50% + ${offsetY}px)`
                          }}
                        >
                          <MarkerDumbbellSvg
                            forma={pt.paleta.forma}
                            color={pt.paleta.hex}
                            size={esResaltada ? 16 : 14}
                            resaltado={esResaltada}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Columna derecha de puntajes alineados en escritorio */}
                <div className="hidden sm:flex items-center justify-end gap-2 text-xs tabular-nums">
                  {puntos.map(pt => {
                    const esLider = !pt.sinMuestra && hayBrecha && pt.valor === maxVal;
                    const esResaltada = cveActiva === pt.cve;
                    const atenuado = Boolean(cveActiva) && !esResaltada;
                    return (
                      <span
                        key={pt.cve}
                        title={`${pt.nombre}: ${pt.sinMuestra ? 'Sin dato suficiente' : `${pt.valor}/100`}`}
                        className={`inline-flex items-center gap-1 min-w-[38px] justify-end transition-opacity ${
                          atenuado ? 'opacity-35' : 'opacity-100'
                        }`}
                      >
                        <MarkerDumbbellSvg forma={pt.paleta.forma} color={pt.paleta.hex} size={10} />
                        <span
                          className={
                            pt.sinMuestra
                              ? 'text-[10.5px] font-semibold text-amber-700'
                              : esLider || esResaltada
                                ? 'font-black text-slate-950'
                                : 'font-semibold text-slate-600'
                          }
                        >
                          {pt.sinMuestra ? 'N/D' : pt.valor}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Eje numérico compartido 0 - 25 - 50 - 75 - 100 */}
          <div className="pt-2 flex flex-col sm:grid sm:grid-cols-[204px_1fr_144px] sm:gap-3.5">
            <span className="hidden sm:block text-[10.5px] font-semibold text-slate-500">
              Escala de pilares
            </span>
            <div className="flex justify-between text-[10.5px] font-mono font-bold text-slate-500 px-2 tabular-nums">
              <span>0</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100</span>
            </div>
            <span className="hidden sm:block text-right text-[10.5px] font-semibold text-slate-500">
              Puntajes (/100)
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
