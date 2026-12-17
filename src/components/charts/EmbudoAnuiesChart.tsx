"use client";

import React from 'react';
import { Layers } from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';

export interface DatosEmbudoAnuies {
  tasaAdmision: number | null;
  solicitudesAnual: number | null;
  nuevoIngresoAnual: number | null;
  lugaresOfertadosAnual?: number | null;
  tasaTitulacion: number | null;
  egresadosAnual: number | null;
  tituladosAnual: number | null;
  pctMatriculaPublica: number | null;
}

interface PropsEmbudoAnuiesChart {
  regionCorto: string;
  embudo: DatosEmbudoAnuies;
}

function describirAdmisionLlana(tasa: number): string {
  if (tasa >= 90) return 'Entran casi todos los aspirantes';
  if (tasa >= 60) {
    const cada10 = Math.max(1, Math.min(9, Math.round(tasa / 10)));
    return `~${cada10} de cada 10 entra`;
  }
  const cadaN = Math.max(2, Math.round(100 / Math.max(5, tasa)));
  return `~1 de cada ${cadaN} entra`;
}

function TiraPuntosAdmisionSvg({ pct }: { pct: number }) {
  const llenos = Math.max(0, Math.min(10, Math.round(pct / 10)));
  return (
    <svg
      viewBox="0 0 180 22"
      role="img"
      aria-label={`${llenos} de 10 aspirantes admitidos (${pct.toFixed(1)}%)`}
      className="w-full max-w-[180px] h-auto block"
    >
      {Array.from({ length: 10 }, (_, idx) => {
        const activo = idx < llenos;
        const cx = 9 + idx * 18;
        return (
          <circle
            key={idx}
            cx={cx}
            cy={11}
            r={6.5}
            fill={activo ? '#2563EB' : '#E2E8F0'}
            stroke={activo ? '#1D4ED8' : '#CBD5E1'}
            strokeWidth={1.2}
          />
        );
      })}
    </svg>
  );
}

function ArcoRadialTitulacionSvg({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
      <svg
        viewBox="0 0 56 56"
        role="img"
        aria-label={`Tasa anual de titulación: ${clamped.toFixed(1)}%`}
        className="w-14 h-14 -rotate-90 block"
      >
        <circle cx="28" cy="28" r={r} fill="#ECFDF5" stroke="#D1FAE5" strokeWidth="5.5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="#059669"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[11px] font-black text-emerald-900 tabular-nums">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

export default function EmbudoAnuiesChart({ regionCorto, embudo }: PropsEmbudoAnuiesChart) {
  const tieneAdmision = embudo.tasaAdmision != null && Number.isFinite(Number(embudo.tasaAdmision));
  const tieneTitulacion = embudo.tasaTitulacion != null && Number.isFinite(Number(embudo.tasaTitulacion));
  const tieneMatricula = embudo.pctMatriculaPublica != null && Number.isFinite(Number(embudo.pctMatriculaPublica));

  const pctAdmision = tieneAdmision ? Math.max(0, Math.min(100, Number(embudo.tasaAdmision))) : 0;
  const pctTitulacion = tieneTitulacion ? Math.max(0, Math.min(100, Number(embudo.tasaTitulacion))) : 0;
  const pctPublica = tieneMatricula ? Math.max(0, Math.min(100, Number(embudo.pctMatriculaPublica))) : 0;
  const pctPrivada = tieneMatricula ? Number((100 - pctPublica).toFixed(1)) : 0;

  return (
    <div className="lg:col-span-5 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        <div>
          <div className="flex items-start justify-between gap-2 mb-1">
            <h2 className="text-base md:text-lg font-black text-slate-900 leading-snug flex items-start gap-2 min-w-0">
              <Layers className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Acceso, titulación y tipo de universidad (ANUIES)</span>
            </h2>
            <MicroAyuda termino="anuies" className="shrink-0 mt-0.5" />
          </div>
          <p className="text-xs text-slate-600">
            Selectividad de ingreso, titulación y reparto institucional observados en <strong>{regionCorto}</strong>.
          </p>
        </div>

        {/* 2 indicadores visuales lado a lado (puntos proporcionales + arco radial) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
          {/* Admisión: tira de 10 puntos */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between gap-2.5">
            <div>
              <span className="text-xs font-black text-slate-900 block">
                1. Admisión
              </span>
              {tieneAdmision && (
                <span className="text-[11px] font-bold text-blue-700 block mt-0.5">
                  {describirAdmisionLlana(pctAdmision)}
                </span>
              )}
            </div>

            {tieneAdmision ? (
              <div className="space-y-2">
                <div className="flex items-baseline gap-1.5">
                  <strong className="text-2xl font-black text-slate-950 tabular-nums">
                    {pctAdmision.toFixed(1)}%
                  </strong>
                  <span className="text-[10.5px] text-slate-600 font-semibold">admitidos</span>
                </div>
                <TiraPuntosAdmisionSvg pct={pctAdmision} />
                <p className="text-[11px] text-slate-600 tabular-nums leading-snug">
                  {embudo.nuevoIngresoAnual != null && embudo.solicitudesAnual != null
                    ? `${Math.round(embudo.nuevoIngresoAnual).toLocaleString('es-MX')} de ${Math.round(embudo.solicitudesAnual).toLocaleString('es-MX')} solicitudes/año`
                    : 'Sin registro ANUIES de solicitudes anuales'}
                </p>
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-500 py-1">Sin registro ANUIES en esta región</p>
            )}
          </div>

          {/* Titulación: arco radial SVG */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between gap-2.5">
            <div>
              <span className="text-xs font-black text-slate-900 block">
                2. Titulación anual
              </span>
              <span className="text-[11px] font-semibold text-slate-600 block mt-0.5">
                Razón titulados / egresados
              </span>
            </div>

            {tieneTitulacion ? (
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <ArcoRadialTitulacionSvg pct={pctTitulacion} />
                  <div className="min-w-0">
                    <strong className="text-xl font-black text-emerald-800 block tabular-nums">
                      {pctTitulacion.toFixed(1)}%
                    </strong>
                    <span className="text-[10.5px] text-slate-600 font-semibold block leading-tight">
                      corte anual transversal
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 tabular-nums leading-snug">
                  {embudo.tituladosAnual != null && embudo.egresadosAnual != null
                    ? `${Math.round(embudo.tituladosAnual).toLocaleString('es-MX')} titulados vs. ${Math.round(embudo.egresadosAnual).toLocaleString('es-MX')} egresados/año.`
                    : 'Corte anual del anuario, no seguimiento de una sola generación.'}
                </p>
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-500 py-1">Sin registro ANUIES en esta región</p>
            )}
          </div>
        </div>

        {/* Matrícula pública vs. privada limpia */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900">Matrícula pública vs. privada</span>
            <strong className="text-xs font-black text-slate-950 tabular-nums">
              {tieneMatricula
                ? `${pctPublica.toFixed(1)}% pública · ${pctPrivada.toFixed(1)}% privada`
                : 'Sin registro ANUIES en esta región'}
            </strong>
          </div>

          {tieneMatricula && (
            <>
              <div
                role="img"
                aria-label={`Reparto de matrícula: ${pctPublica.toFixed(1)}% pública y ${pctPrivada.toFixed(1)}% privada`}
                className="w-full h-3.5 rounded-lg overflow-hidden flex bg-slate-100 border border-slate-200/80"
              >
                <div
                  className="h-full bg-indigo-700 border-r border-white transition-[width] duration-500"
                  style={{ width: `${pctPublica}%` }}
                />
                <div
                  className="h-full bg-slate-500 transition-[width] duration-500"
                  style={{ width: `${pctPrivada}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-800">
                  <span className="w-2.5 h-2.5 rounded-xs bg-indigo-700 inline-block" aria-hidden="true" />
                  Universidad pública
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" aria-hidden="true" />
                  Universidad privada
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-600 pt-3 border-t border-slate-100">
        Fuente: Anuarios Estadísticos de Educación Superior ANUIES (licenciatura). La tasa de titulación es un corte anual transversal, no seguimiento de una sola generación.
      </p>
    </div>
  );
}
