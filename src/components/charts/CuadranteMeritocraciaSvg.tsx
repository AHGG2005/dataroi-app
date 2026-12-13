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

  const W = 236;
  const H = 148;
  const padL = 22;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (val: number) =>
    padL + (Math.max(0, Math.min(1, (val - xMin) / Math.max(0.4, xMax - xMin))) * plotW);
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
    <div className="mb-3 rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 flex flex-col sm:flex-row items-center gap-3">
      <div className="w-full max-w-[236px] shrink-0">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Plano de movilidad social: ${cuadranteNombre}, estrato ${estrato.toFixed(2)} y ${nepotismo.toFixed(1)}% por contactos`}
          className="w-full h-auto bg-white rounded-lg border border-slate-200/80"
        >
          {/* Cuadrante inferior izquierdo: Ascensor meritocrático */}
          <rect x={padL} y={cyMed} width={Math.max(0, cxMed - padL)} height={Math.max(0, padT + plotH - cyMed)} fill="#ECFDF5" />
          {/* Cuadrante inferior derecho: Acceso competitivo */}
          <rect x={cxMed} y={cyMed} width={Math.max(0, padL + plotW - cxMed)} height={Math.max(0, padT + plotH - cyMed)} fill="#EFF6FF" />
          {/* Cuadrante superior izquierdo: Red gremial */}
          <rect x={padL} y={padT} width={Math.max(0, cxMed - padL)} height={Math.max(0, cyMed - padT)} fill="#FFFBEB" />
          {/* Cuadrante superior derecho: Cúpula */}
          <rect x={cxMed} y={padT} width={Math.max(0, padL + plotW - cxMed)} height={Math.max(0, cyMed - padT)} fill="#FFF1F2" />

          {/* Cruz de margen de empate estadístico */}
          <rect x={bxLeft} y={padT} width={Math.max(4, bxRight - bxLeft)} height={plotH} fill="#94A3B8" fillOpacity={0.18} />
          <rect x={padL} y={byTop} width={plotW} height={Math.max(4, byBottom - byTop)} fill="#94A3B8" fillOpacity={0.18} />

          {/* Ejes centrales (media regional) */}
          <line x1={cxMed} y1={padT} x2={cxMed} y2={padT + plotH} stroke="#334155" strokeWidth={1.1} strokeDasharray="3 2" />
          <line x1={padL} y1={cyMed} x2={padL + plotW} y2={cyMed} stroke="#334155" strokeWidth={1.1} strokeDasharray="3 2" />

          {/* Rótulos discretos en esquinas */}
          <text x={padL + 4} y={padT + 9} fontSize="7.3" fontWeight="700" fill="#92400E">
            Red gremial
          </text>
          <text x={padL + plotW - 4} y={padT + 9} fontSize="7.3" fontWeight="700" fill="#9F1239" textAnchor="end">
            Cúpula contactos
          </text>
          <text x={padL + 4} y={padT + plotH - 4} fontSize="7.3" fontWeight="700" fill="#065F46">
            Ascensor meritocrático
          </text>
          <text x={padL + plotW - 4} y={padT + plotH - 4} fontSize="7.3" fontWeight="700" fill="#1E40AF" textAnchor="end">
            Acceso competitivo
          </text>

          {/* Etiquetas de ejes */}
          <text x={padL + plotW / 2} y={H - 5} fontSize="7.5" fontWeight="700" fill="#475569" textAnchor="middle">
            Origen más diverso ← Estrato → Más acomodado
          </text>
          <text
            x={9}
            y={padT + plotH / 2}
            fontSize="7.5"
            fontWeight="700"
            fill="#475569"
            textAnchor="middle"
            transform={`rotate(-90 9 ${padT + plotH / 2})`}
          >
            Más contactos ↑
          </text>

          {/* Punto de la carrera */}
          <circle cx={pxCarrera} cy={pyCarrera} r={8} fill="#2563EB" fillOpacity={0.2} />
          <circle cx={pxCarrera} cy={pyCarrera} r={4.5} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.8} />
        </svg>
      </div>

      <div className="flex-1 min-w-0 space-y-1.5 text-left">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${cuadranteBadgeClass}`}>
            {cuadranteNombre} ({Math.round(scoreMovilidad)}% Mérito)
          </span>
        </div>
        <p className="text-xs text-slate-700 leading-snug">
          {cuadranteDesc}
        </p>
        <p className="text-[11px] text-slate-600 leading-snug">
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-slate-300 align-middle mr-1" aria-hidden="true" />
          Franja sombreada = Margen de empate estadístico · Punto azul = Esta carrera
        </p>
      </div>
    </div>
  );
}
