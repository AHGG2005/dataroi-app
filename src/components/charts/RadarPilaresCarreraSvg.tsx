"use client";

import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import type { PilarLollipopItem } from '@/lib/carreraDiagnostico';

export interface PropsRadarPilaresCarreraSvg {
  datos: PilarLollipopItem[];
  regionCorto: string;
  scoreGlobal: number;
}

const ANILLOS_GUIA = [25, 50, 75, 100] as const;

export default function RadarPilaresCarreraSvg({
  datos,
  regionCorto,
  scoreGlobal
}: PropsRadarPilaresCarreraSvg) {
  const [pilarActivoKey, setPilarActivoKey] = useState<string | null>(null);

  const W = 400;
  const H = 304;
  const cx = 200;
  const cy = 150;
  const R = 82;

  const puntoEnRadio = (idx: number, valor: number) => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / 6;
    const r = (Math.max(0, Math.min(100, valor)) / 100) * R;
    return {
      x: Number((cx + r * Math.cos(ang)).toFixed(1)),
      y: Number((cy + r * Math.sin(ang)).toFixed(1)),
      cos: Math.cos(ang),
      sin: Math.sin(ang)
    };
  };

  const construirPoligono = (valores: number[]) =>
    valores
      .map((val, idx) => {
        const pt = puntoEnRadio(idx, val);
        return `${pt.x},${pt.y}`;
      })
      .join(' ');

  const puntosCarrera = datos.map((d, idx) => ({
    ...d,
    pt: puntoEnRadio(idx, d.Carrera),
    ptMax: puntoEnRadio(idx, 100)
  }));

  const polyCarrera = construirPoligono(datos.map(d => d.Carrera));
  const polyMedia = construirPoligono(datos.map(d => d['Media Contextual']));

  const obtenerPosicionEtiqueta = (idx: number) => {
    // 0: arriba, 1: arriba-der, 2: abajo-der, 3: abajo, 4: abajo-izq, 5: arriba-izq
    switch (idx) {
      case 0:
        return { x: cx, y: 31, anchor: 'middle' as const };
      case 1:
        return { x: cx + 84, y: 98, anchor: 'start' as const };
      case 2:
        return { x: cx + 84, y: 192, anchor: 'start' as const };
      case 3:
        return { x: cx, y: 259, anchor: 'middle' as const };
      case 4:
        return { x: cx - 84, y: 192, anchor: 'end' as const };
      default:
        return { x: cx - 84, y: 98, anchor: 'end' as const };
    }
  };

  const descripcionAria = datos
    .map(d => `${d.nombreCorto}: ${d.Carrera} de 100 (media ${d['Media Contextual']}, diferencia ${d.diff >= 0 ? `+${d.diff}` : d.diff})`)
    .join('; ');

  return (
    <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-5 md:p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between gap-4">
      <div>
        <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2 mb-1">
          <Compass className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>Desempeño en 6 pilares (0–100)</span>
        </h2>
        <p className="text-xs text-slate-600">
          Perfil de la carrera frente al contorno punteado de la media en {regionCorto}.
        </p>
      </div>

      <div className="w-full max-w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Radar de 6 pilares DataROI en ${regionCorto}: ${descripcionAria}. Calificación global ${scoreGlobal} de 100.`}
          className="w-full max-w-full h-auto block"
        >
          {/* Anillos hexagonales guía */}
          {ANILLOS_GUIA.map(nivel => (
            <polygon
              key={nivel}
              points={construirPoligono([nivel, nivel, nivel, nivel, nivel, nivel])}
              fill={nivel === 100 ? '#F8FAFC' : 'none'}
              stroke={nivel === 100 ? '#CBD5E1' : '#E2E8F0'}
              strokeWidth={nivel === 100 ? 1.2 : 1}
            />
          ))}

          {/* Radios hacia cada vértice */}
          {puntosCarrera.map(item => (
            <line
              key={`eje-${item.key}`}
              x1={cx}
              y1={cy}
              x2={item.ptMax.x}
              y2={item.ptMax.y}
              stroke="#E2E8F0"
              strokeWidth={1}
            />
          ))}

          {/* Marcas numéricas discretas de escala en el eje superior */}
          {([50, 100] as const).map(nivel => {
            const yEsc = Number((cy - (nivel / 100) * R).toFixed(1));
            return (
              <text
                key={`esc-${nivel}`}
                x={cx + 4}
                y={yEsc + 3}
                fontSize="8.5"
                fontWeight="700"
                fill="#94A3B8"
              >
                {nivel}
              </text>
            );
          })}

          {/* Contorno punteado de media contextual */}
          <polygon
            points={polyMedia}
            fill="#94A3B8"
            fillOpacity={0.11}
            stroke="#334155"
            strokeWidth={1.7}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />

          {/* Polígono de la carrera */}
          <polygon
            points={polyCarrera}
            fill="#2563EB"
            fillOpacity={0.2}
            stroke="#1D4ED8"
            strokeWidth={2.3}
            strokeLinejoin="round"
          />

          {/* Vértices accesibles (forma + color) y etiquetas limpias */}
          {puntosCarrera.map((item, idx) => {
            const esActivo = pilarActivoKey === item.key;
            const estado =
              item.diff >= 3
                ? { fill: '#059669', texto: '#047857', forma: 'circle' as const }
                : item.diff <= -3
                  ? { fill: '#D97706', texto: '#B45309', forma: 'diamond' as const }
                  : { fill: '#2563EB', texto: '#1D4ED8', forma: 'square' as const };
            const posLbl = obtenerPosicionEtiqueta(idx);

            return (
              <g
                key={item.key}
                onMouseEnter={() => setPilarActivoKey(item.key)}
                onMouseLeave={() => setPilarActivoKey(null)}
                className="cursor-pointer"
              >
                <title>{`${item.label} (${item.pesoPct}%): ${item.Carrera}/100 vs. media ${item['Media Contextual']}/100 (${item.diff >= 0 ? `+${item.diff}` : item.diff})`}</title>

                {esActivo && (
                  <circle cx={item.pt.x} cy={item.pt.y} r={9.5} fill={estado.fill} fillOpacity={0.2} />
                )}

                {estado.forma === 'circle' && (
                  <circle
                    cx={item.pt.x}
                    cy={item.pt.y}
                    r={esActivo ? 5.8 : 4.8}
                    fill={estado.fill}
                    stroke="#FFFFFF"
                    strokeWidth={1.7}
                  />
                )}
                {estado.forma === 'diamond' && (
                  <polygon
                    points={`${item.pt.x},${item.pt.y - (esActivo ? 6.5 : 5.5)} ${item.pt.x + (esActivo ? 6.5 : 5.5)},${item.pt.y} ${item.pt.x},${item.pt.y + (esActivo ? 6.5 : 5.5)} ${item.pt.x - (esActivo ? 6.5 : 5.5)},${item.pt.y}`}
                    fill={estado.fill}
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                )}
                {estado.forma === 'square' && (
                  <rect
                    x={item.pt.x - (esActivo ? 5 : 4.2)}
                    y={item.pt.y - (esActivo ? 5 : 4.2)}
                    width={esActivo ? 10 : 8.4}
                    height={esActivo ? 10 : 8.4}
                    rx={1.5}
                    fill={estado.fill}
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                )}

                <text
                  x={posLbl.x}
                  y={posLbl.y}
                  textAnchor={posLbl.anchor}
                  fontSize="11"
                  fontWeight={esActivo ? '800' : '700'}
                  fill={esActivo ? '#0F172A' : '#334155'}
                >
                  {item.nombreCorto}
                </text>
                <text
                  x={posLbl.x}
                  y={posLbl.y + 14}
                  textAnchor={posLbl.anchor}
                  fontSize="10.5"
                  fontWeight="800"
                  fill={estado.texto}
                >
                  {item.Carrera}
                  <tspan fontWeight="600" fill="#64748B">
                    {` · med. ${item['Media Contextual']}`}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Tira compacta 2x3 de deltas (lectura tabular accesible para daltonismo) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
        {datos.map(d => {
          const esActivo = pilarActivoKey === d.key;
          const esAlto = d.diff >= 3;
          const esBajo = d.diff <= -3;
          const badgeClass = esAlto
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : esBajo
              ? 'bg-amber-50 text-amber-900 border-amber-200'
              : 'bg-blue-50 text-blue-800 border-blue-200';
          const simbolo = esAlto ? '●' : esBajo ? '◆' : '■';
          const simboloColor = esAlto ? 'text-emerald-600' : esBajo ? 'text-amber-600' : 'text-blue-600';

          return (
            <div
              key={d.key}
              onMouseEnter={() => setPilarActivoKey(d.key)}
              onMouseLeave={() => setPilarActivoKey(null)}
              title={`${d.label} (${d.pesoPct}%): ${d.Carrera}/100 frente a media ${d['Media Contextual']}/100`}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-1.5 transition-colors ${
                esActivo
                  ? 'bg-blue-50/70 border-blue-400'
                  : 'bg-white border-slate-200/80'
              }`}
            >
              <span className="inline-flex items-center gap-1 min-w-0">
                <span className={`text-[10px] leading-none shrink-0 ${simboloColor}`} aria-hidden="true">
                  {simbolo}
                </span>
                <span className="font-bold text-slate-800 truncate">{d.nombreCorto}</span>
              </span>
              <span className={`font-black px-1.5 py-0.5 rounded border text-[10.5px] shrink-0 tabular-nums ${badgeClass}`}>
                {d.diff > 0 ? `+${d.diff}` : d.diff}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-blue-600/25 border border-blue-700 inline-block" aria-hidden="true" />
            Carrera
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 border-t-2 border-dashed border-slate-700 inline-block" aria-hidden="true" />
            Media ({regionCorto})
          </span>
        </div>
        <span className="font-black text-slate-900 tabular-nums">Global: {scoreGlobal}/100</span>
      </div>
    </div>
  );
}
