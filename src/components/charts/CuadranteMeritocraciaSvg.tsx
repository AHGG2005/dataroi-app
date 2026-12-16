"use client";

import React from 'react';

export interface PropsCuadranteMeritocraciaSvg {
  estrato: number;
  mediaEstrato: number;
  minEstrato: number;
  maxEstrato: number;
  tolEst: number;
  nepotismo: number;
  mediaNepotismo: number;
  minNepotismo: number;
  maxNepotismo: number;
  tolNep: number;
  cuadranteNombre: string;
  cuadranteDesc: string;
  cuadranteBadgeClass: string;
  scoreMovilidad: number;
}

export default function CuadranteMeritocraciaSvg({
  estrato,
  mediaEstrato,
  minEstrato,
  maxEstrato,
  tolEst,
  nepotismo,
  mediaNepotismo,
  minNepotismo,
  maxNepotismo,
  tolNep,
  cuadranteNombre,
  cuadranteDesc,
  cuadranteBadgeClass,
  scoreMovilidad
}: PropsCuadranteMeritocraciaSvg) {
  const xMin = Math.min(1.5, minEstrato, estrato - 0.15, mediaEstrato - tolEst - 0.1);
  const xMax = Math.max(3.6, maxEstrato, estrato + 0.15, mediaEstrato + tolEst + 0.1);
  const yMin = Math.min(10, minNepotismo, nepotismo - 3, mediaNepotismo - tolNep - 3);
  const yMax = Math.max(70, maxNepotismo, nepotismo + 3, mediaNepotismo + tolNep + 3);

  const W = 340;
  const H = 180;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (val: number) =>
    padL + Math.max(0, Math.min(1, (val - xMin) / Math.max(0.4, xMax - xMin))) * plotW;
  const toY = (val: number) =>
    padT + (1 - Math.max(0, Math.min(1, (val - yMin) / Math.max(10, yMax - yMin)))) * plotH;

  const cxMed = toX(mediaEstrato);
  const cyMed = toY(mediaNepotismo);
  const bxLeft = toX(mediaEstrato - tolEst);
  const bxRight = toX(mediaEstrato + tolEst);
  const byTop = toY(mediaNepotismo + tolNep);
  const byBottom = toY(mediaNepotismo - tolNep);

  const pxCarrera = toX(estrato);
  const pyCarrera = toY(nepotismo);

  return (
    <div className="mb-3 rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 flex flex-col gap-3">
      <div className="w-full max-w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Plano de movilidad social: ${cuadranteNombre}, estrato ${estrato.toFixed(2)} y ${nepotismo.toFixed(1)}% por contactos`}
          className="w-full max-w-full h-auto bg-white rounded-lg border border-slate-200/80"
        >
          {/* Cuadrante inferior izquierdo: Mayor movilidad */}
          <rect x={padL} y={cyMed} width={Math.max(0, cxMed - padL)} height={Math.max(0, padT + plotH - cyMed)} fill="#ECFDF5" />
          {/* Cuadrante inferior derecho: Acceso competitivo */}
          <rect x={cxMed} y={cyMed} width={Math.max(0, padL + plotW - cxMed)} height={Math.max(0, padT + plotH - cyMed)} fill="#EFF6FF" />
          {/* Cuadrante superior izquierdo: Red o gremio */}
          <rect x={padL} y={padT} width={Math.max(0, cxMed - padL)} height={Math.max(0, cyMed - padT)} fill="#FFFBEB" />
          {/* Cuadrante superior derecho: Entrada concentrada en contactos */}
          <rect x={cxMed} y={padT} width={Math.max(0, padL + plotW - cxMed)} height={Math.max(0, cyMed - padT)} fill="#FFF1F2" />

          {/* Cruz de zona gris dentro del promedio regional */}
          <rect x={bxLeft} y={padT} width={Math.max(4, bxRight - bxLeft)} height={plotH} fill="#94A3B8" fillOpacity={0.20} />
          <rect x={padL} y={byTop} width={plotW} height={Math.max(4, byBottom - byTop)} fill="#94A3B8" fillOpacity={0.20} />

          {/* Ejes centrales (media regional) */}
          <line x1={cxMed} y1={padT} x2={cxMed} y2={padT + plotH} stroke="#334155" strokeWidth={1.1} strokeDasharray="3 2" />
          <line x1={padL} y1={cyMed} x2={padL + plotW} y2={cyMed} stroke="#334155" strokeWidth={1.1} strokeDasharray="3 2" />

          {/* Rótulos horizontales legibles (>= 9.5 px) */}
          <text x={padL} y={12} fontSize="9.5" fontWeight="700" fill="#475569">
            ↑ Más contactos
          </text>

          <text x={padL + 6} y={padT + 14} fontSize="9.5" fontWeight="700" fill="#92400E">
            Red o gremio
          </text>
          <text x={padL + plotW - 6} y={padT + 14} fontSize="9.5" fontWeight="700" fill="#9F1239" textAnchor="end">
            Red y estrato alto
          </text>
          <text x={padL + plotW - 6} y={padT + plotH - 6} fontSize="9.5" fontWeight="700" fill="#1E40AF" textAnchor="end">
            Acceso competitivo
          </text>
          <text x={padL + 6} y={padT + plotH - 6} fontSize="9.5" fontWeight="700" fill="#065F46">
            ↓ Menos contactos · Mayor movilidad
          </text>

          {/* Etiquetas horizontales inferiores de estrato */}
          <text x={padL} y={H - 6} fontSize="9.5" fontWeight="700" fill="#475569">
            ← Origen más diverso
          </text>
          <text x={padL + plotW} y={H - 6} fontSize="9.5" fontWeight="700" fill="#475569" textAnchor="end">
            Más acomodado →
          </text>

          {/* Punto de la carrera */}
          <circle cx={pxCarrera} cy={pyCarrera} r={8.5} fill="#2563EB" fillOpacity={0.2} />
          <circle cx={pxCarrera} cy={pyCarrera} r={5} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.8} />
        </svg>
      </div>

      <div className="space-y-1.5 text-left">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${cuadranteBadgeClass}`}>
            {cuadranteNombre} ({Math.round(scoreMovilidad)}% mérito)
          </span>
        </div>
        <p className="text-xs text-slate-700 leading-snug">
          {cuadranteDesc}
        </p>
        <p className="text-[11px] text-slate-600 leading-snug">
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-slate-300 align-middle mr-1" aria-hidden="true" />
          Zona gris = dentro del promedio regional · Punto azul = esta carrera
        </p>
      </div>
    </div>
  );
}
