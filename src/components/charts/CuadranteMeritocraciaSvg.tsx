"use client";

import React from 'react';

export interface PropsCuadranteMeritocraciaSvg {
  estrato: number;
  mediaEstrato: number;
  tolEst: number;
  nepotismo: number;
  mediaNepotismo: number;
  tolNep: number;
  cuadranteNombre: string;
  cuadranteDesc: string;
  cuadranteBadgeClass: string;
  scoreMovilidad: number;
  regionCorto: string;
  nubeMovilidad?: Array<[number, number]>;
}

function percentilOrdenado(arr: number[], q: number): number {
  if (arr.length === 0) return 0;
  const idx = Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * q)));
  return arr[idx];
}

export default function CuadranteMeritocraciaSvg({
  estrato,
  mediaEstrato,
  tolEst,
  nepotismo,
  mediaNepotismo,
  tolNep,
  cuadranteNombre,
  cuadranteDesc,
  cuadranteBadgeClass,
  scoreMovilidad,
  regionCorto,
  nubeMovilidad = []
}: PropsCuadranteMeritocraciaSvg) {
  // Semi-rangos simétricos centrados exactamente en (mediaEstrato, mediaNepotismo) -> cruz 50/50
  const distsX = nubeMovilidad
    .map(([est]) => Math.abs(est - mediaEstrato))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const distsY = nubeMovilidad
    .map(([, nep]) => Math.abs(nep - mediaNepotismo))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  const p95DistX = distsX.length > 0 ? percentilOrdenado(distsX, 0.95) : 0.45;
  const p95DistY = distsY.length > 0 ? percentilOrdenado(distsY, 0.95) : 16;

  const halfX = Math.max(0.32, Math.abs(estrato - mediaEstrato), p95DistX, tolEst * 2.1) * 1.15;
  const halfY = Math.max(9.5, Math.abs(nepotismo - mediaNepotismo), p95DistY, tolNep * 2.1) * 1.15;

  const xMin = mediaEstrato - halfX;
  const xMax = mediaEstrato + halfX;
  const yMin = mediaNepotismo - halfY;
  const yMax = mediaNepotismo + halfY;

  const W = 380;
  const H = 204;
  const padL = 14;
  const padR = 14;
  const padT = 20;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (val: number) => {
    const t = Math.max(0, Math.min(1, (val - xMin) / Math.max(0.2, xMax - xMin)));
    return Number((padL + 6 + t * (plotW - 12)).toFixed(1));
  };
  const toY = (val: number) => {
    const t = Math.max(0, Math.min(1, (val - yMin) / Math.max(5, yMax - yMin)));
    return Number((padT + 6 + (1 - t) * (plotH - 12)).toFixed(1));
  };

  // Ejes exactamente centrados al 50% / 50%
  const cxMed = Number((padL + plotW / 2).toFixed(1));
  const cyMed = Number((padT + plotH / 2).toFixed(1));

  const bxLeft = Math.max(padL, toX(mediaEstrato - tolEst));
  const bxRight = Math.min(padL + plotW, toX(mediaEstrato + tolEst));
  const byTop = Math.max(padT, toY(mediaNepotismo + tolNep));
  const byBottom = Math.min(padT + plotH, toY(mediaNepotismo - tolNep));

  const pxCarrera = toX(estrato);
  const pyCarrera = toY(nepotismo);

  // Posición segura de etiqueta directa "Esta carrera" sin salirse del área de dibujo
  const etiquetaIzq = pxCarrera > padL + plotW * 0.62;
  const etiquetaAbajo = pyCarrera < padT + 30;
  const txCarrera = etiquetaIzq ? pxCarrera - 11 : pxCarrera + 11;
  const tyCarrera = etiquetaAbajo ? pyCarrera + 14 : pyCarrera - 9;

  const diffEst = Number((estrato - mediaEstrato).toFixed(2));
  const diffNep = Number((nepotismo - mediaNepotismo).toFixed(1));

  const badgeEstClass =
    Math.abs(diffEst) <= tolEst
      ? 'bg-slate-100 text-slate-700 border-slate-200'
      : diffEst < 0
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-amber-50 text-amber-900 border-amber-200';

  const badgeNepClass =
    Math.abs(diffNep) <= tolNep
      ? 'bg-slate-100 text-slate-700 border-slate-200'
      : diffNep < 0
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-amber-50 text-amber-900 border-amber-200';

  return (
    <div className="space-y-3">
      {/* Contenedor único limpio (sin triple borde) */}
      <div className="w-full max-w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Plano de movilidad social centrado en la media de ${regionCorto}: ${cuadranteNombre}, estrato ${estrato.toFixed(2)} de 4 (media ${mediaEstrato.toFixed(2)}) y ${nepotismo.toFixed(1)}% por contactos (media ${mediaNepotismo.toFixed(1)}%)`}
          className="w-full max-w-full h-auto bg-white rounded-xl border border-slate-200/90 block"
        >
          {/* 4 cuadrantes 50/50 simétricos */}
          <rect x={padL} y={cyMed} width={plotW / 2} height={plotH / 2} fill="#ECFDF5" />
          <rect x={cxMed} y={cyMed} width={plotW / 2} height={plotH / 2} fill="#EFF6FF" />
          <rect x={padL} y={padT} width={plotW / 2} height={plotH / 2} fill="#FFFBEB" />
          <rect x={cxMed} y={padT} width={plotW / 2} height={plotH / 2} fill="#FFF1F2" />

          {/* Banda sutil de empate estadístico */}
          <rect x={bxLeft} y={padT} width={Math.max(4, bxRight - bxLeft)} height={plotH} fill="#94A3B8" fillOpacity={0.18} />
          <rect x={padL} y={byTop} width={plotW} height={Math.max(4, byBottom - byTop)} fill="#94A3B8" fillOpacity={0.18} />

          {/* Ejes centrales 50/50 (media contextual) */}
          <line x1={cxMed} y1={padT} x2={cxMed} y2={padT + plotH} stroke="#334155" strokeWidth={1.2} strokeDasharray="3 3" />
          <line x1={padL} y1={cyMed} x2={padL + plotW} y2={cyMed} stroke="#334155" strokeWidth={1.2} strokeDasharray="3 3" />

          {/* Rótulos de ejes y cuadrantes */}
          <text x={padL} y={13} fontSize="9.5" fontWeight="700" fill="#475569">
            ↑ Más empleo por contactos
          </text>
          <text x={padL + plotW} y={13} fontSize="9" fontWeight="700" fill="#64748B" textAnchor="end">
            {`Media ${regionCorto}: ${mediaEstrato.toFixed(2)} · ${mediaNepotismo.toFixed(1)}%`}
          </text>

          <text x={padL + 6} y={padT + 13} fontSize="9.5" fontWeight="700" fill="#92400E">
            Red o gremio
          </text>
          <text x={padL + plotW - 6} y={padT + 13} fontSize="9.5" fontWeight="700" fill="#9F1239" textAnchor="end">
            Red y estrato alto
          </text>
          <text x={padL + plotW - 6} y={padT + plotH - 6} fontSize="9.5" fontWeight="700" fill="#1E40AF" textAnchor="end">
            Acceso competitivo
          </text>
          <text x={padL + 6} y={padT + plotH - 6} fontSize="9.5" fontWeight="700" fill="#065F46">
            ↓ Mayor movilidad por mérito
          </text>

          <text x={padL} y={H - 6} fontSize="9.5" fontWeight="700" fill="#475569">
            ← Origen más diverso
          </text>
          <text x={padL + plotW} y={H - 6} fontSize="9.5" fontWeight="700" fill="#475569" textAnchor="end">
            Más acomodado →
          </text>

          {/* Nube tenue de la cohorte activa (con clamping seguro) */}
          {nubeMovilidad.map(([estPt, nepPt], idx) => (
            <circle
              key={idx}
              cx={toX(estPt)}
              cy={toY(nepPt)}
              r={2.8}
              fill="#64748B"
              fillOpacity={0.32}
            />
          ))}

          {/* Punto destacado de esta carrera + etiqueta directa */}
          <circle cx={pxCarrera} cy={pyCarrera} r={9.5} fill="#2563EB" fillOpacity={0.22} />
          <circle cx={pxCarrera} cy={pyCarrera} r={5.2} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={2} />
          <text
            x={txCarrera}
            y={tyCarrera}
            textAnchor={etiquetaIzq ? 'end' : 'start'}
            fontSize="10"
            fontWeight="800"
            fill="#1E3A8A"
            stroke="#FFFFFF"
            strokeWidth={3}
            paintOrder="stroke"
          >
            Esta carrera
          </text>
        </svg>
      </div>

      {/* Diagnóstico + leyenda limpia (sin cifras congeladas) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${cuadranteBadgeClass}`}>
            {cuadranteNombre} ({Math.round(scoreMovilidad)}% mérito)
          </span>
        </div>
        <p className="text-xs text-slate-700 leading-snug">
          {cuadranteDesc}
        </p>
        <p className="text-[11px] text-slate-600 leading-snug flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-700" aria-hidden="true" />
            Esta carrera
          </span>
          {nubeMovilidad.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-slate-400/70" aria-hidden="true" />
              Otras licenciaturas de la cohorte
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-xs bg-slate-300" aria-hidden="true" />
            Banda gris = cerca del promedio
          </span>
        </p>
      </div>

      {/* 2 chips KPI con valores exactos de estrato y contactos (reemplazan los 2 rieles duplicados) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-600">Estrato de entrada (1–4)</span>
            <span className={`text-[10.5px] font-black px-1.5 py-0.5 rounded border tabular-nums ${badgeEstClass}`}>
              {diffEst >= 0 ? `+${diffEst.toFixed(2)}` : diffEst.toFixed(2)} vs. media
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 tabular-nums">
            <strong className="text-base font-black text-slate-950">{estrato.toFixed(2)} / 4</strong>
            <span className="text-[11px] font-semibold text-slate-600">Media: {mediaEstrato.toFixed(2)}</span>
          </div>
        </div>

        <div className="bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-600">Empleo por contactos</span>
            <span className={`text-[10.5px] font-black px-1.5 py-0.5 rounded border tabular-nums ${badgeNepClass}`}>
              {diffNep >= 0 ? `+${diffNep.toFixed(1)}%` : `${diffNep.toFixed(1)}%`} vs. media
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 tabular-nums">
            <strong className="text-base font-black text-slate-950">{nepotismo.toFixed(1)}%</strong>
            <span className="text-[11px] font-semibold text-slate-600">Media: {mediaNepotismo.toFixed(1)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
