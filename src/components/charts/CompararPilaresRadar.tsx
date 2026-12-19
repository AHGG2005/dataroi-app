"use client";

import React, { useId, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  PILARES_DATAROI_DEF,
  type ClavePilarDataROI
} from '@/lib/excelReportGenerator';
import type { RegionClave } from '@/lib/dataroiEngine';

export interface PerfilPilarRadar {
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

interface CompararPilaresRadarProps {
  perfilesComparados: PerfilPilarRadar[];
  pilaresMediosActivos: Record<ClavePilarDataROI, number> | null;
  regionActiva: RegionClave;
  regionCorto: string;
  todasSinMuestra: boolean;
}

type ModoVistaRadar = 'superpuestos' | 'separados';

const ANILLOS_GUIA = [25, 50, 75, 100] as const;

const ETIQUETAS_PILAR_RADAR: Record<ClavePilarDataROI, { radar: string; mini: string; matriz: string }> = {
  retornoSalarial: { radar: 'Retorno salarial', mini: 'Retorno', matriz: 'Retorno salarial' },
  empleabilidad: { radar: 'Empleabilidad', mini: 'Empleabilidad', matriz: 'Empleabilidad' },
  calidadOIT: { radar: 'Empleo estable', mini: 'Empleo estable', matriz: 'Empleo estable' },
  meritocracia: { radar: 'Meritocracia', mini: 'Meritocracia', matriz: 'Meritocracia' },
  blindajeFuturo: { radar: 'Protección IA', mini: 'Protección IA', matriz: 'Protección IA' },
  estabilidadVida: { radar: 'Estabilidad', mini: 'Estabilidad', matriz: 'Estabilidad' }
};

function MarkerRadarSvg({
  forma,
  color,
  size = 12,
  resaltado = false,
  apagado = false
}: {
  forma: 'circle' | 'square' | 'diamond';
  color: string;
  size?: number;
  resaltado?: boolean;
  apagado?: boolean;
}) {
  const fill = apagado ? '#94A3B8' : color;
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" className="shrink-0 overflow-visible">
      {resaltado && !apagado && (
        <circle cx="9" cy="9" r="8.2" fill="none" stroke={color} strokeWidth="1.6" opacity={0.45} />
      )}
      {forma === 'circle' && (
        <circle cx="9" cy="9" r="5.5" fill={fill} stroke="#FFFFFF" strokeWidth="1.7" />
      )}
      {forma === 'square' && (
        <rect x="3.5" y="3.5" width="11" height="11" rx="2.2" fill={fill} stroke="#FFFFFF" strokeWidth="1.7" />
      )}
      {forma === 'diamond' && (
        <polygon points="9,2.2 15.8,9 9,15.8 2.2,9" fill={fill} stroke="#FFFFFF" strokeWidth="1.7" />
      )}
    </svg>
  );
}

function VerticeMarkerSvg({
  x,
  y,
  forma,
  color,
  resaltado = false,
  compacto = false
}: {
  x: number;
  y: number;
  forma: 'circle' | 'square' | 'diamond';
  color: string;
  resaltado?: boolean;
  compacto?: boolean;
}) {
  const r = compacto ? (resaltado ? 4.4 : 3.6) : resaltado ? 5.2 : 4.2;
  return (
    <>
      {resaltado && (
        <circle cx={x} cy={y} r={r + 3.8} fill={color} fillOpacity={0.2} />
      )}
      {forma === 'circle' && (
        <circle cx={x} cy={y} r={r} fill={color} stroke="#FFFFFF" strokeWidth={1.5} />
      )}
      {forma === 'square' && (
        <rect
          x={x - r * 0.9}
          y={y - r * 0.9}
          width={r * 1.8}
          height={r * 1.8}
          rx={1.4}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.4}
        />
      )}
      {forma === 'diamond' && (
        <polygon
          points={`${x},${y - r * 1.2} ${x + r * 1.2},${y} ${x},${y + r * 1.2} ${x - r * 1.2},${y}`}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.4}
        />
      )}
    </>
  );
}

function calcularPuntoHex(cx: number, cy: number, R: number, idx: number, valor: number) {
  const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / 6;
  const r = (Math.max(0, Math.min(100, valor)) / 100) * R;
  return {
    x: Number((cx + r * Math.cos(ang)).toFixed(1)),
    y: Number((cy + r * Math.sin(ang)).toFixed(1))
  };
}

function construirPuntosPoligono(cx: number, cy: number, R: number, valores: number[]): string {
  return valores
    .map((val, idx) => {
      const pt = calcularPuntoHex(cx, cy, R, idx, val);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');
}

function obtenerValoresPilares(pilares: Record<ClavePilarDataROI, number>): number[] {
  return PILARES_DATAROI_DEF.map(p =>
    Math.max(0, Math.min(100, Math.round(pilares[p.key] ?? 0)))
  );
}

function truncarEncabezadoPorPalabra(texto: string, maxLen: number): string {
  const limpio = String(texto || '').trim();
  if (limpio.length <= maxLen) return limpio;
  const palabras = limpio.split(/\s+/);
  let acc = '';
  for (const pal of palabras) {
    const sig = acc ? `${acc} ${pal}` : pal;
    if (sig.length > maxLen - 1) break;
    acc = sig;
  }
  if (!acc) return palabras[0];
  acc = acc.replace(/\s+(?:y|e|o|u|de|del|la|las|el|los|en|con|para|por|a)$/i, '');
  acc = acc.replace(/[,;:\-–]+$/, '').trim();
  return `${acc}…`;
}

export default function CompararPilaresRadar({
  perfilesComparados,
  pilaresMediosActivos,
  regionActiva,
  regionCorto,
  todasSinMuestra
}: CompararPilaresRadarProps) {
  const [modoVista, setModoVista] = useState<ModoVistaRadar>('superpuestos');
  const [cveFoco, setCveFoco] = useState<string | null>(null);
  const [ocultasCves, setOcultasCves] = useState<string[]>([]);
  const radarUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const cvesActualesSet = useMemo(
    () => new Set(perfilesComparados.map(p => p.cve)),
    [perfilesComparados]
  );

  const ocultasEfectivasSet = useMemo(() => {
    const filtradas = ocultasCves.filter(c => cvesActualesSet.has(c));
    if (filtradas.length >= perfilesComparados.length) {
      return new Set<string>();
    }
    return new Set(filtradas);
  }, [ocultasCves, cvesActualesSet, perfilesComparados.length]);

  const perfilesVisibles = useMemo(
    () => perfilesComparados.filter(p => !ocultasEfectivasSet.has(p.cve)),
    [perfilesComparados, ocultasEfectivasSet]
  );

  const hayOcultas = ocultasEfectivasSet.size > 0;
  const cveFocoEfectiva =
    cveFoco && perfilesVisibles.some(p => p.cve === cveFoco) ? cveFoco : null;

  const toggleVisibilidadCarrera = (cve: string) => {
    setOcultasCves(prev => {
      const limpias = prev.filter(c => cvesActualesSet.has(c));
      if (limpias.includes(cve)) {
        return limpias.filter(c => c !== cve);
      }
      const visiblesRestantes = perfilesComparados.filter(
        p => p.cve !== cve && !limpias.includes(p.cve)
      );
      if (visiblesRestantes.length === 0) {
        return limpias;
      }
      return [...limpias, cve];
    });
  };

  const etiquetaPromedio =
    regionActiva === 'nacional' ? 'Promedio nacional' : `Promedio ${regionCorto}`;

  const valoresPromedio = useMemo(() => {
    if (!pilaresMediosActivos) return null;
    return PILARES_DATAROI_DEF.map(p => {
      const raw = pilaresMediosActivos[p.key];
      return typeof raw === 'number' && Number.isFinite(raw)
        ? Math.max(0, Math.min(100, Math.round(raw)))
        : 0;
    });
  }, [pilaresMediosActivos]);

  // Orden de pintado SVG: la carrera enfocada se renderiza al final (pasa al frente)
  const perfilesParaRadar = useMemo(() => {
    const validos = perfilesVisibles.filter(p => !p.sinMuestraContexto);
    if (!cveFocoEfectiva) return validos;
    return [...validos].sort((a, b) => {
      if (a.cve === cveFocoEfectiva) return 1;
      if (b.cve === cveFocoEfectiva) return -1;
      return 0;
    });
  }, [perfilesVisibles, cveFocoEfectiva]);

  const filasMatriz = useMemo(() => {
    return PILARES_DATAROI_DEF.map((pilar, idx) => {
      const media = valoresPromedio ? valoresPromedio[idx] : null;
      const puntajes = perfilesComparados.map(p => {
        const oculta = ocultasEfectivasSet.has(p.cve);
        const valor = Math.max(0, Math.min(100, Math.round(p.pilares[pilar.key] ?? 0)));
        return {
          cve: p.cve,
          nombre: p.nombre,
          nombreCorto: p.nombreCorto,
          paleta: p.paleta,
          sinMuestra: p.sinMuestraContexto,
          oculta,
          valor
        };
      });
      const activosValidos = puntajes.filter(pt => !pt.sinMuestra && !pt.oculta);
      const maxVal = activosValidos.length > 0 ? Math.max(...activosValidos.map(pt => pt.valor)) : 0;
      const minVal = activosValidos.length > 0 ? Math.min(...activosValidos.map(pt => pt.valor)) : 0;
      const hayLiderClaro = activosValidos.length >= 2 && maxVal > minVal;
      return {
        pilar,
        media,
        puntajes,
        maxVal,
        hayLiderClaro
      };
    });
  }, [perfilesComparados, ocultasEfectivasSet, valoresPromedio]);

  const W = 460;
  const H = 304;
  const cx = 230;
  const cy = 152;
  const R = 100;

  const posEtiquetaPrincipal = (idx: number) => {
    switch (idx) {
      case 0:
        return { x: cx, y: 24, anchor: 'middle' as const };
      case 1:
        return { x: cx + 98, y: 97, anchor: 'start' as const };
      case 2:
        return { x: cx + 98, y: 202, anchor: 'start' as const };
      case 3:
        return { x: cx, y: 274, anchor: 'middle' as const };
      case 4:
        return { x: cx - 98, y: 202, anchor: 'end' as const };
      default:
        return { x: cx - 98, y: 97, anchor: 'end' as const };
    }
  };

  const posEtiquetaMini = (idx: number, mcx: number) => {
    switch (idx) {
      case 0:
        return { x: mcx, y: 18, anchor: 'middle' as const };
      case 1:
        return { x: mcx + 80, y: 80, anchor: 'start' as const };
      case 2:
        return { x: mcx + 80, y: 174, anchor: 'start' as const };
      case 3:
        return { x: mcx, y: 234, anchor: 'middle' as const };
      case 4:
        return { x: mcx - 80, y: 174, anchor: 'end' as const };
      default:
        return { x: mcx - 80, y: 80, anchor: 'end' as const };
    }
  };

  const renderMatrizCompacta = (esAnchoCompleto: boolean) => (
    <div className="min-w-0 flex flex-col justify-between">
      {/* Vista tabular en sm+ */}
      <div className="hidden sm:block rounded-xl border border-slate-200/80 bg-white overflow-hidden">
        <table className="w-full text-left border-collapse text-xs tabular-nums">
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px]">
              <th className="py-2 pl-3 pr-2 font-extrabold text-slate-700">
                Pilar y peso
              </th>
              <th className="py-2 px-2 text-right font-bold text-slate-600 whitespace-nowrap">
                Prom.
              </th>
              {perfilesComparados.map(p => {
                const oculta = ocultasEfectivasSet.has(p.cve);
                const esFoco = cveFocoEfectiva === p.cve;
                const atenuada = Boolean(cveFocoEfectiva) && !esFoco;
                return (
                  <th
                    key={p.cve}
                    onMouseEnter={() => {
                      if (!oculta) setCveFoco(p.cve);
                    }}
                    onMouseLeave={() => setCveFoco(null)}
                    className={`py-2 px-2 text-right font-extrabold transition-opacity ${
                      esFoco ? 'bg-slate-100/90' : ''
                    } ${oculta ? 'opacity-35' : atenuada ? 'opacity-45' : 'opacity-100'}`}
                  >
                    <button
                      type="button"
                      title={p.nombre}
                      onFocus={() => {
                        if (!oculta) setCveFoco(p.cve);
                      }}
                      onBlur={() => setCveFoco(null)}
                      onClick={() => toggleVisibilidadCarrera(p.cve)}
                      className={`inline-flex items-start justify-end gap-1.5 ml-auto rounded px-1 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        esAnchoCompleto ? 'max-w-[205px]' : 'max-w-[116px] xl:max-w-[152px]'
                      }`}
                    >
                      <span className="mt-[3px] shrink-0">
                        <MarkerRadarSvg
                          forma={p.paleta.forma}
                          color={p.paleta.hex}
                          size={10}
                          resaltado={esFoco}
                          apagado={oculta}
                        />
                      </span>
                      <span className="line-clamp-2 text-left leading-[1.2] whitespace-normal text-slate-800">
                        {truncarEncabezadoPorPalabra(p.nombreCorto, esAnchoCompleto ? 34 : 28)}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filasMatriz.map(({ pilar, media, puntajes, maxVal, hayLiderClaro }) => (
              <tr key={pilar.key} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2 pl-3 pr-2">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="font-bold text-slate-900 truncate" title={pilar.label}>
                      {ETIQUETAS_PILAR_RADAR[pilar.key].matriz}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/80 shrink-0">
                      {pilar.pesoPct}%
                    </span>
                  </div>
                </td>
                <td className="py-2 px-2 text-right font-semibold text-slate-500 whitespace-nowrap">
                  {media !== null ? media : '—'}
                </td>
                {puntajes.map(pt => {
                  const esLider = !pt.sinMuestra && !pt.oculta && hayLiderClaro && pt.valor === maxVal;
                  const esFoco = cveFocoEfectiva === pt.cve;
                  const atenuada = Boolean(cveFocoEfectiva) && !esFoco;
                  return (
                    <td
                      key={pt.cve}
                      onMouseEnter={() => {
                        if (!pt.oculta) setCveFoco(pt.cve);
                      }}
                      onMouseLeave={() => setCveFoco(null)}
                      title={`${pt.nombre}: ${pt.sinMuestra ? 'Sin dato suficiente' : `${pt.valor}/100`}`}
                      className={`py-2 px-2 text-right whitespace-nowrap transition-opacity ${
                        esFoco ? 'bg-slate-100/80' : ''
                      } ${pt.oculta ? 'opacity-30' : atenuada ? 'opacity-40' : 'opacity-100'}`}
                    >
                      <span className="inline-flex items-center justify-end gap-1">
                        <MarkerRadarSvg
                          forma={pt.paleta.forma}
                          color={pt.paleta.hex}
                          size={9}
                          apagado={pt.oculta}
                        />
                        <span
                          className={
                            pt.sinMuestra
                              ? 'text-[10.5px] font-semibold text-amber-700'
                              : esLider
                                ? 'font-black text-slate-950'
                                : esFoco
                                  ? 'font-extrabold text-slate-900'
                                  : 'font-semibold text-slate-600'
                          }
                        >
                          {pt.sinMuestra ? 'Sin dato' : pt.valor}
                        </span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Vista móvil legible (< 640px, 0 px overflow) */}
      <div className="sm:hidden divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white">
        {filasMatriz.map(({ pilar, media, puntajes, maxVal, hayLiderClaro }) => (
          <div key={pilar.key} className="px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-slate-900 truncate">
                {ETIQUETAS_PILAR_RADAR[pilar.key].matriz}{' '}
                <span className="text-[10.5px] font-semibold text-slate-500">({pilar.pesoPct}%)</span>
              </span>
              {media !== null && (
                <span className="text-[10.5px] font-bold text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                  Prom. {media}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
              {puntajes.map(pt => {
                const esLider = !pt.sinMuestra && !pt.oculta && hayLiderClaro && pt.valor === maxVal;
                const esFoco = cveFocoEfectiva === pt.cve;
                const atenuada = Boolean(cveFocoEfectiva) && !esFoco;
                return (
                  <button
                    key={pt.cve}
                    type="button"
                    onFocus={() => {
                      if (!pt.oculta) setCveFoco(pt.cve);
                    }}
                    onBlur={() => setCveFoco(null)}
                    onClick={() => {
                      if (!pt.oculta) setCveFoco(prev => (prev === pt.cve ? null : pt.cve));
                    }}
                    className={`inline-flex items-center gap-1 transition-opacity cursor-pointer ${
                      pt.oculta ? 'opacity-30' : atenuada ? 'opacity-40' : 'opacity-100'
                    }`}
                  >
                    <MarkerRadarSvg
                      forma={pt.paleta.forma}
                      color={pt.paleta.hex}
                      size={10}
                      apagado={pt.oculta}
                    />
                    <span
                      className={
                        pt.sinMuestra
                          ? 'text-[11px] font-semibold text-amber-700'
                          : esLider
                            ? 'font-black text-slate-950'
                            : 'font-semibold text-slate-700'
                      }
                    >
                      {pt.sinMuestra ? 'Sin dato' : pt.valor}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-2 text-[11px] text-slate-500 leading-snug">
        En negrita aparece el puntaje más alto de cada pilar. Escala de 0 a 100 puntos.
      </p>
    </div>
  );

  return (
    <section className="print-avoid-break bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
      {/* Cabecera + controles superiores */}
      <div className="space-y-2.5 pb-3 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-950 leading-tight">
              Desempeño en los 6 pilares DataROI (0–100)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pasa el cursor sobre una carrera o su columna para enfocarla; haz clic en su chip para mostrarla u ocultarla.
            </p>
          </div>

          <div
            role="group"
            aria-label="Modo de vista del radar de pilares"
            className="inline-flex self-start sm:self-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0"
          >
            <button
              type="button"
              aria-pressed={modoVista === 'superpuestos'}
              onClick={() => setModoVista('superpuestos')}
              className={`px-2.5 py-1 min-h-[28px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                modoVista === 'superpuestos'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Superpuestos
            </button>
            <button
              type="button"
              aria-pressed={modoVista === 'separados'}
              onClick={() => setModoVista('separados')}
              className={`px-2.5 py-1 min-h-[28px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                modoVista === 'separados'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Separados
            </button>
          </div>
        </div>

        {/* Chips interactivos de carreras + promedio contextual + Ver todas */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {perfilesComparados.map(p => {
            const oculta = ocultasEfectivasSet.has(p.cve);
            const esUltimaActiva = !oculta && perfilesVisibles.length <= 1;
            const esFoco = cveFocoEfectiva === p.cve;
            const atenuada = Boolean(cveFocoEfectiva) && !esFoco;

            return (
              <button
                key={p.cve}
                type="button"
                aria-pressed={!oculta}
                title={
                  oculta
                    ? `Mostrar ${p.nombre} en el radar`
                    : esUltimaActiva
                      ? `${p.nombre} (debe quedar al menos una carrera visible)`
                      : `Ocultar ${p.nombre} del radar`
                }
                onMouseEnter={() => {
                  if (!oculta) setCveFoco(p.cve);
                }}
                onMouseLeave={() => setCveFoco(null)}
                onFocus={() => {
                  if (!oculta) setCveFoco(p.cve);
                }}
                onBlur={() => setCveFoco(null)}
                onClick={() => toggleVisibilidadCarrera(p.cve)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-opacity cursor-pointer max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  oculta
                    ? 'bg-slate-50 text-slate-500 border-dashed border-slate-300 line-through opacity-55 hover:opacity-80'
                    : esFoco
                      ? `${p.paleta.pillSoftClass} ring-1 ring-slate-400/50 opacity-100`
                      : `bg-slate-50 text-slate-800 border-slate-200 hover:bg-white ${atenuada ? 'opacity-45' : 'opacity-100'}`
                }`}
              >
                <MarkerRadarSvg
                  forma={p.paleta.forma}
                  color={p.paleta.hex}
                  size={12}
                  resaltado={esFoco}
                  apagado={oculta}
                />
                <span className="truncate max-w-[210px] sm:max-w-[240px]">{p.nombreCorto}</span>
              </button>
            );
          })}

          {hayOcultas && (
            <button
              type="button"
              onClick={() => setOcultasCves([])}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
            >
              Ver todas
            </button>
          )}

          {valoresPromedio && (
            <span className="inline-flex items-center gap-1.5 text-slate-700 px-2 py-1 text-[11px] font-bold">
              <span className="w-4 border-t-2 border-dashed border-slate-500 inline-block shrink-0" aria-hidden="true" />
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
      ) : modoVista === 'superpuestos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-center">
          {/* Izquierda: 1 radar hexagonal SVG superpuesto */}
          <div className="lg:col-span-5 flex items-center justify-center min-w-0">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={`Radar comparativo de 6 pilares DataROI (${perfilesParaRadar.map(p => p.nombreCorto).join(', ')}) frente al ${etiquetaPromedio.toLowerCase()}`}
              className="w-full max-w-[460px] h-auto block"
            >
              <defs>
                {perfilesParaRadar.map(p => (
                  <radialGradient
                    key={`grad-sup-${p.cve}`}
                    id={`cmp-sup-${radarUid}-${p.cve}`}
                    gradientUnits="userSpaceOnUse"
                    cx={cx}
                    cy={cy}
                    r={R}
                  >
                    <stop offset="0%" stopColor={p.paleta.hex} stopOpacity={0.05} />
                    <stop offset="55%" stopColor={p.paleta.hex} stopOpacity={0.20} />
                    <stop offset="100%" stopColor={p.paleta.hex} stopOpacity={0.44} />
                  </radialGradient>
                ))}
              </defs>

              {/* Base hexagonal sólida + 4 anillos de contorno concéntricos (25, 50, 75, 100) */}
              <polygon
                data-radar-base="100"
                points={construirPuntosPoligono(cx, cy, R, [100, 100, 100, 100, 100, 100])}
                fill="#F8FAFC"
                stroke="none"
              />
              {ANILLOS_GUIA.map(nivel => (
                <polygon
                  key={nivel}
                  data-radar-ring={nivel}
                  points={construirPuntosPoligono(cx, cy, R, [nivel, nivel, nivel, nivel, nivel, nivel])}
                  fill="none"
                  stroke={nivel === 100 || nivel === 50 ? '#CBD5E1' : '#DCE4EE'}
                  strokeWidth={nivel === 100 ? 1.2 : 1}
                />
              ))}

              {/* Radios a los 6 vértices */}
              {PILARES_DATAROI_DEF.map((pilar, idx) => {
                const ptMax = calcularPuntoHex(cx, cy, R, idx, 100);
                return (
                  <line
                    key={`eje-${pilar.key}`}
                    x1={cx}
                    y1={cy}
                    x2={ptMax.x}
                    y2={ptMax.y}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Contorno punteado del promedio contextual */}
              {valoresPromedio && (
                <polygon
                  points={construirPuntosPoligono(cx, cy, R, valoresPromedio)}
                  fill="#94A3B8"
                  fillOpacity={0.07}
                  stroke="#64748B"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  strokeLinejoin="round"
                />
              )}

              {/* Polígonos y vértices de carreras (enfocada siempre al frente con gradiente radial invertido) */}
              {perfilesParaRadar.map(p => {
                const vals = obtenerValoresPilares(p.pilares);
                const esFoco = cveFocoEfectiva === p.cve;
                const atenuada = Boolean(cveFocoEfectiva) && !esFoco;
                const usarGradienteRadial = esFoco || perfilesParaRadar.length === 1;

                return (
                  <g
                    key={p.cve}
                    opacity={atenuada ? 0.15 : 1}
                    className="transition-opacity duration-200"
                  >
                    <polygon
                      points={construirPuntosPoligono(cx, cy, R, vals)}
                      fill={`url(#cmp-sup-${radarUid}-${p.cve})`}
                      fillOpacity={usarGradienteRadial ? 1 : 0.48}
                      stroke={p.paleta.hex}
                      strokeWidth={esFoco ? 2.8 : 2.2}
                      strokeLinejoin="round"
                      className="cursor-pointer"
                      onMouseEnter={() => setCveFoco(p.cve)}
                      onMouseLeave={() => setCveFoco(null)}
                    >
                      <title>{p.nombre}</title>
                    </polygon>

                    {vals.map((val, idx) => {
                      const pt = calcularPuntoHex(cx, cy, R, idx, val);
                      const pilarMeta = PILARES_DATAROI_DEF[idx];
                      return (
                        <g
                          key={`${p.cve}-${pilarMeta.key}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setCveFoco(p.cve)}
                          onMouseLeave={() => setCveFoco(null)}
                        >
                          <title>{`${p.nombre} · ${pilarMeta.label}: ${val}/100`}</title>
                          <VerticeMarkerSvg
                            x={pt.x}
                            y={pt.y}
                            forma={p.paleta.forma}
                            color={p.paleta.hex}
                            resaltado={esFoco}
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Etiquetas de los 6 ejes */}
              {PILARES_DATAROI_DEF.map((pilar, idx) => {
                const pos = posEtiquetaPrincipal(idx);
                return (
                  <g key={`lbl-${pilar.key}`} className="pointer-events-none">
                    <text
                      x={pos.x}
                      y={pos.y}
                      textAnchor={pos.anchor}
                      fontSize="11"
                      fontWeight="800"
                      fill="#1E293B"
                    >
                      {ETIQUETAS_PILAR_RADAR[pilar.key].radar}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + 13}
                      textAnchor={pos.anchor}
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#64748B"
                    >
                      {`Peso ${pilar.pesoPct}%`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Derecha: matriz compacta de 6 filas */}
          <div className="lg:col-span-7 min-w-0">
            {renderMatrizCompacta(false)}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 2 o 3 mini-radares lado a lado */}
          <div
            className={`grid grid-cols-1 gap-3 ${
              perfilesVisibles.length === 3
                ? 'md:grid-cols-3'
                : perfilesVisibles.length === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-1 max-w-md mx-auto'
            }`}
          >
            {perfilesVisibles.map(p => {
              const esFoco = cveFocoEfectiva === p.cve;
              const atenuada = Boolean(cveFocoEfectiva) && !esFoco;
              const vals = obtenerValoresPilares(p.pilares);
              const mW = 360;
              const mH = 258;
              const mcx = 180;
              const mcy = 128;
              const mR = 78;

              return (
                <div
                  key={p.cve}
                  onMouseEnter={() => setCveFoco(p.cve)}
                  onMouseLeave={() => setCveFoco(null)}
                  className={`rounded-xl border p-3 transition-opacity flex flex-col gap-1.5 ${
                    esFoco
                      ? 'bg-white border-slate-300 shadow-xs'
                      : 'bg-slate-50/55 border-slate-200/80'
                  } ${atenuada ? 'opacity-40' : 'opacity-100'}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MarkerRadarSvg forma={p.paleta.forma} color={p.paleta.hex} size={11} resaltado={esFoco} />
                    <span className="text-xs font-black text-slate-900 truncate" title={p.nombre}>
                      {p.nombreCorto}
                    </span>
                  </div>

                  {p.sinMuestraContexto ? (
                    <div className="flex-1 min-h-[160px] flex items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-4 text-center">
                      <p className="text-[11px] font-bold text-amber-900">
                        Sin dato suficiente en {regionCorto} para trazar los 6 pilares.
                      </p>
                    </div>
                  ) : (
                    <svg
                      viewBox={`0 0 ${mW} ${mH}`}
                      role="img"
                      aria-label={`Radar de 6 pilares para ${p.nombreCorto} frente al ${etiquetaPromedio.toLowerCase()}`}
                      className="w-full max-w-[340px] mx-auto h-auto block"
                    >
                      <defs>
                        <radialGradient
                          id={`cmp-sep-${radarUid}-${p.cve}`}
                          gradientUnits="userSpaceOnUse"
                          cx={mcx}
                          cy={mcy}
                          r={mR}
                        >
                          <stop offset="0%" stopColor={p.paleta.hex} stopOpacity={0.05} />
                          <stop offset="55%" stopColor={p.paleta.hex} stopOpacity={0.20} />
                          <stop offset="100%" stopColor={p.paleta.hex} stopOpacity={0.44} />
                        </radialGradient>
                      </defs>

                      <polygon
                        data-radar-base="100"
                        points={construirPuntosPoligono(mcx, mcy, mR, [100, 100, 100, 100, 100, 100])}
                        fill="#FFFFFF"
                        stroke="none"
                      />
                      {ANILLOS_GUIA.map(nivel => (
                        <polygon
                          key={nivel}
                          data-radar-ring={nivel}
                          points={construirPuntosPoligono(mcx, mcy, mR, [nivel, nivel, nivel, nivel, nivel, nivel])}
                          fill="none"
                          stroke={nivel === 100 || nivel === 50 ? '#CBD5E1' : '#DCE4EE'}
                          strokeWidth={nivel === 100 ? 1.2 : 1}
                        />
                      ))}

                      {PILARES_DATAROI_DEF.map((pilar, idx) => {
                        const ptMax = calcularPuntoHex(mcx, mcy, mR, idx, 100);
                        return (
                          <line
                            key={`meje-${pilar.key}`}
                            x1={mcx}
                            y1={mcy}
                            x2={ptMax.x}
                            y2={ptMax.y}
                            stroke="#E2E8F0"
                            strokeWidth={0.9}
                          />
                        );
                      })}

                      {valoresPromedio && (
                        <polygon
                          points={construirPuntosPoligono(mcx, mcy, mR, valoresPromedio)}
                          fill="#94A3B8"
                          fillOpacity={0.07}
                          stroke="#64748B"
                          strokeWidth={1.4}
                          strokeDasharray="4 3"
                          strokeLinejoin="round"
                        />
                      )}

                      <polygon
                        points={construirPuntosPoligono(mcx, mcy, mR, vals)}
                        fill={`url(#cmp-sep-${radarUid}-${p.cve})`}
                        fillOpacity={1}
                        stroke={p.paleta.hex}
                        strokeWidth={esFoco ? 2.8 : 2.2}
                        strokeLinejoin="round"
                      />

                      {vals.map((val, idx) => {
                        const pt = calcularPuntoHex(mcx, mcy, mR, idx, val);
                        const pilarMeta = PILARES_DATAROI_DEF[idx];
                        return (
                          <g key={`mvert-${pilarMeta.key}`}>
                            <title>{`${pilarMeta.label}: ${val}/100`}</title>
                            <VerticeMarkerSvg
                              x={pt.x}
                              y={pt.y}
                              forma={p.paleta.forma}
                              color={p.paleta.hex}
                              resaltado={esFoco}
                              compacto
                            />
                          </g>
                        );
                      })}

                      {PILARES_DATAROI_DEF.map((pilar, idx) => {
                        const pos = posEtiquetaMini(idx, mcx);
                        const val = vals[idx];
                        return (
                          <g key={`mlbl-${pilar.key}`} className="pointer-events-none">
                            <text
                              x={pos.x}
                              y={pos.y}
                              textAnchor={pos.anchor}
                              fontSize="10"
                              fontWeight="700"
                              fill="#334155"
                            >
                              {ETIQUETAS_PILAR_RADAR[pilar.key].mini}
                            </text>
                            <text
                              x={pos.x}
                              y={pos.y + 12}
                              textAnchor={pos.anchor}
                              fontSize="10"
                              fontWeight="800"
                              fill={p.paleta.hex}
                            >
                              {val}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              );
            })}
          </div>

          {/* Matriz compacta debajo */}
          {renderMatrizCompacta(true)}
        </div>
      )}
    </section>
  );
}
