"use client";

import React, { useId, useState } from 'react';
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
  const gradId = `radar-carrera-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const W = 400;
  const H = 304;
  const cx = 200;
  const cy = 152;
  const R = 96;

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
        return { x: cx, y: 22, anchor: 'middle' as const };
      case 1:
        return { x: cx + 94, y: 97, anchor: 'start' as const };
      case 2:
        return { x: cx + 94, y: 196, anchor: 'start' as const };
      case 3:
        return { x: cx, y: 270, anchor: 'middle' as const };
      case 4:
        return { x: cx - 94, y: 196, anchor: 'end' as const };
      default:
        return { x: cx - 94, y: 97, anchor: 'end' as const };
    }
  };

  const descripcionAria = datos
    .map(d => `${d.nombreCorto}: ${d.Carrera} de 100 (promedio ${d['Media Contextual']}, diferencia ${d.diff >= 0 ? `+${d.diff}` : d.diff})`)
    .join('; ');

  return (
    <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-5 md:p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between gap-4">
      <div>
        <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2 mb-1">
          <Compass className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>Desempeño en 6 pilares (0–100)</span>
        </h2>
        <p className="text-xs text-slate-600">
          Perfil de la carrera frente al contorno punteado del promedio en {regionCorto}.
        </p>
      </div>

      <div className="w-full max-w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Radar de 6 pilares DataROI en ${regionCorto}: ${descripcionAria}. Calificación global ${scoreGlobal} de 100.`}
          className="w-full max-w-full h-auto block"
        >
          <defs>
            <radialGradient
              id={gradId}
              gradientUnits="userSpaceOnUse"
              cx={cx}
              cy={cy}
              r={R}
            >
              <stop offset="0%" stopColor="#2563EB" stopOpacity={0.05} />
              <stop offset="55%" stopColor="#2563EB" stopOpacity={0.20} />
              <stop offset="100%" stopColor="#2563EB" stopOpacity={0.44} />
            </radialGradient>
          </defs>

          {/* Base hexagonal sólida + 4 anillos de contorno concéntricos (25, 50, 75, 100) */}
          <polygon
            data-radar-base="100"
            points={construirPoligono([100, 100, 100, 100, 100, 100])}
            fill="#F8FAFC"
            stroke="none"
          />
          {ANILLOS_GUIA.map(nivel => (
            <polygon
              key={nivel}
              data-radar-ring={nivel}
              points={construirPoligono([nivel, nivel, nivel, nivel, nivel, nivel])}
              fill="none"
              stroke={nivel === 100 || nivel === 50 ? '#CBD5E1' : '#DCE4EE'}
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

          {/* Contorno punteado del promedio contextual (pizarra medio) */}
          <polygon
            points={polyMedia}
            fill="#94A3B8"
            fillOpacity={0.08}
            stroke="#64748B"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />

          {/* Polígono de la carrera con gradiente radial invertido */}
          <polygon
            points={polyCarrera}
            fill={`url(#${gradId})`}
            stroke="#1D4ED8"
            strokeWidth={2.3}
            strokeLinejoin="round"
          />

          {/* Vértices uniformes azul cobalto con halo blanco y etiquetas limpias */}
          {puntosCarrera.map((item, idx) => {
            const esActivo = pilarActivoKey === item.key;
            const posLbl = obtenerPosicionEtiqueta(idx);

            return (
              <g
                key={item.key}
                onMouseEnter={() => setPilarActivoKey(item.key)}
                onMouseLeave={() => setPilarActivoKey(null)}
                className="cursor-pointer"
              >
                <title>{`${item.label} (${item.pesoPct}%): ${item.Carrera}/100 vs. promedio ${item['Media Contextual']}/100 (${item.diff >= 0 ? `+${item.diff}` : item.diff})`}</title>

                {esActivo && (
                  <circle cx={item.pt.x} cy={item.pt.y} r={9.5} fill="#2563EB" fillOpacity={0.2} />
                )}

                <circle
                  cx={item.pt.x}
                  cy={item.pt.y}
                  r={esActivo ? 5.6 : 4.5}
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />

                <text
                  x={posLbl.x}
                  y={posLbl.y}
                  textAnchor={posLbl.anchor}
                  fontSize="10.5"
                  fontWeight={esActivo ? '800' : '700'}
                  fill={esActivo ? '#0F172A' : '#334155'}
                >
                  {item.nombreCorto}
                </text>
                <text
                  x={posLbl.x}
                  y={posLbl.y + 13.5}
                  textAnchor={posLbl.anchor}
                  fontSize="10"
                  fontWeight="800"
                  fill="#1D4ED8"
                >
                  {item.Carrera}
                  <tspan fontWeight="600" fill="#64748B">
                    {` · prom. ${item['Media Contextual']}`}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Tira compacta 2x3 de tarjetas blancas con mini-badge semántico a la derecha */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
        {datos.map(d => {
          const esActivo = pilarActivoKey === d.key;
          const esAlto = d.diff >= 3;
          const esBajo = d.diff <= -3;

          const cardClass = esActivo
            ? 'bg-blue-50/70 border-blue-400'
            : 'bg-white border-slate-200/80 hover:border-blue-300';

          const badgeClass = esAlto
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/90'
            : esBajo
              ? 'bg-amber-50 text-amber-900 border-amber-200/90'
              : 'bg-slate-100 text-slate-700 border-slate-200/90';

          return (
            <div
              key={d.key}
              onMouseEnter={() => setPilarActivoKey(d.key)}
              onMouseLeave={() => setPilarActivoKey(null)}
              title={`${d.label} (${d.pesoPct}%): ${d.Carrera}/100 frente al promedio ${d['Media Contextual']}/100`}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-1.5 transition-colors cursor-default ${cardClass}`}
            >
              <span className="font-bold text-slate-800 truncate min-w-0">{d.nombreCorto}</span>
              <span className={`px-1.5 py-0.5 rounded-md border font-black text-[10.5px] leading-none shrink-0 tabular-nums ${badgeClass}`}>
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
            <span className="w-3.5 border-t-2 border-dashed border-slate-500 inline-block" aria-hidden="true" />
            Promedio ({regionCorto})
          </span>
        </div>
        <span className="font-black text-slate-900 tabular-nums">Global: {scoreGlobal}/100</span>
      </div>
    </div>
  );
}
