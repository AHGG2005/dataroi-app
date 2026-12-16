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
    return `~${cada10} de cada 10 aspirantes entra`;
  }
  const cadaN = Math.max(2, Math.round(100 / Math.max(5, tasa)));
  return `~1 de cada ${cadaN} aspirantes entra`;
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

        {/* Tarjeta 1: Admisión */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-black text-slate-900">
              1. ¿Qué tan difícil es entrar? (Admisión)
            </span>
            {tieneAdmision && (
              <span className="text-[11px] font-bold text-blue-700">
                {describirAdmisionLlana(pctAdmision)}
              </span>
            )}
          </div>

          {tieneAdmision ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-2xl font-black text-slate-950 tabular-nums">
                  {pctAdmision.toFixed(1)}%
                </strong>
                <span className="text-[11px] text-slate-600 font-semibold">de solicitantes admitidos</span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-600 to-blue-600 transition-[width] duration-500"
                  style={{ width: `${Math.max(4, pctAdmision)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-600 tabular-nums">
                {embudo.nuevoIngresoAnual != null && embudo.solicitudesAnual != null
                  ? `${Math.round(embudo.nuevoIngresoAnual).toLocaleString('es-MX')} aceptados de ${Math.round(embudo.solicitudesAnual).toLocaleString('es-MX')} solicitudes al año`
                  : 'Sin registro ANUIES de solicitudes anuales'}
              </p>
            </>
          ) : (
            <p className="text-xs font-semibold text-slate-500 py-1">Sin registro ANUIES en esta región</p>
          )}
        </div>

        {/* Tarjeta 2: Titulación */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-black text-slate-900">
              2. De quienes terminan, ¿cuántos se titulan?
            </span>
          </div>

          {tieneTitulacion ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-2xl font-black text-emerald-800 tabular-nums">
                  {pctTitulacion.toFixed(1)}%
                </strong>
                <span className="text-[11px] text-slate-600 font-semibold">tasa anual de titulación</span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 transition-[width] duration-500"
                  style={{ width: `${Math.max(4, pctTitulacion)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-600 tabular-nums leading-snug">
                {embudo.tituladosAnual != null && embudo.egresadosAnual != null
                  ? `${Math.round(embudo.tituladosAnual).toLocaleString('es-MX')} titulados frente a ${Math.round(embudo.egresadosAnual).toLocaleString('es-MX')} egresados al año. `
                  : ''}
                Corte anual transversal del anuario, no seguimiento de una sola generación.
              </p>
            </>
          ) : (
            <p className="text-xs font-semibold text-slate-500 py-1">Sin registro ANUIES en esta región</p>
          )}
        </div>

        {/* Matrícula pública vs. privada (sin % redondeado dentro de la barra) */}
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
        Fuente: Anuarios Estadísticos de Educación Superior ANUIES (licenciatura).
      </p>
    </div>
  );
}
