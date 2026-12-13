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

export default function EmbudoAnuiesChart({ regionCorto, embudo }: PropsEmbudoAnuiesChart) {
  const tieneSolicitudes = embudo.solicitudesAnual != null && embudo.solicitudesAnual > 0;
  const tieneIngreso = embudo.nuevoIngresoAnual != null && embudo.nuevoIngresoAnual > 0;
  const tieneEgresados = embudo.egresadosAnual != null && embudo.egresadosAnual > 0;
  const tieneTitulados = embudo.tituladosAnual != null && embudo.tituladosAnual > 0;
  const tieneMatricula = embudo.pctMatriculaPublica != null && Number.isFinite(Number(embudo.pctMatriculaPublica));

  const volumenes = [
    tieneSolicitudes ? Number(embudo.solicitudesAnual) : 0,
    tieneIngreso ? Number(embudo.nuevoIngresoAnual) : 0,
    tieneEgresados ? Number(embudo.egresadosAnual) : 0,
    tieneTitulados ? Number(embudo.tituladosAnual) : 0
  ];
  const maxVolumen = Math.max(1, ...volumenes);

  const peldanos = [
    {
      id: 'solicitudes',
      etiqueta: 'Solicitudes anuales',
      valor: embudo.solicitudesAnual,
      nota: 'Demanda de aspirantes',
      barClass: 'bg-gradient-to-r from-sky-700 to-blue-600'
    },
    {
      id: 'ingreso',
      etiqueta: 'Nuevo ingreso',
      valor: embudo.nuevoIngresoAnual,
      nota:
        embudo.tasaAdmision != null
          ? `${embudo.tasaAdmision.toFixed(1)}% admitidos`
          : 'Sin tasa directa',
      barClass: 'bg-gradient-to-r from-blue-700 to-indigo-600'
    },
    {
      id: 'egresados',
      etiqueta: 'Egresados al año',
      valor: embudo.egresadosAnual,
      nota: 'Corte anual transversal',
      barClass: 'bg-gradient-to-r from-teal-700 to-emerald-600'
    },
    {
      id: 'titulados',
      etiqueta: 'Titulados al año',
      valor: embudo.tituladosAnual,
      nota:
        embudo.tasaTitulacion != null
          ? `${embudo.tasaTitulacion.toFixed(1)}% respecto a egresados`
          : 'Sin tasa directa',
      barClass: 'bg-gradient-to-r from-emerald-800 to-emerald-600'
    }
  ];

  const hayAlgoEmbudo = tieneSolicitudes || tieneIngreso || tieneEgresados || tieneTitulados;
  const pctPublica = tieneMatricula ? Math.max(0, Math.min(100, Number(embudo.pctMatriculaPublica))) : 0;
  const pctPrivada = tieneMatricula ? Number((100 - pctPublica).toFixed(1)) : 0;

  return (
    <div className="lg:col-span-5 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-2 mb-1">
          <h2 className="text-base md:text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Embudo Universitario ANUIES</span>
            <MicroAyuda termino="anuies" />
          </h2>
        </div>
        <p className="text-xs text-slate-600 mb-4">
          Selectividad de ingreso, titulación y reparto institucional observados en <strong>{regionCorto}</strong>.
        </p>

        {hayAlgoEmbudo ? (
          <div className="space-y-2.5 bg-white p-3.5 rounded-xl border border-slate-200/80">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
              <span>Flujo anual de matrícula (4 peldaños)</span>
              <span className="text-slate-700">Cortes anuales</span>
            </div>

            {peldanos.map((p) => {
              const disp = p.valor != null && Number(p.valor) > 0;
              const anchoPct = disp ? Math.max(10, Math.min(100, (Number(p.valor) / maxVolumen) * 100)) : 0;
              return (
                <div key={p.id} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5 text-xs">
                    <span className="font-bold text-slate-900">{p.etiqueta}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-600">{p.nota}</span>
                      <strong className="font-black text-slate-950 tabular-nums">
                        {disp ? Math.round(Number(p.valor)).toLocaleString('es-MX') : 'Sin registro'}
                      </strong>
                    </div>
                  </div>
                  <div className="w-full h-4 bg-slate-100 rounded-lg overflow-hidden border border-slate-200/70 flex items-center justify-center px-0.5">
                    {disp ? (
                      <div
                        className={`h-2.5 rounded-md transition-all duration-500 ${p.barClass}`}
                        style={{ width: `${anchoPct}%` }}
                      />
                    ) : (
                      <span className="text-[10.5px] font-semibold text-slate-500">Sin dato ANUIES</span>
                    )}
                  </div>
                </div>
              );
            })}

            <p className="text-[11px] text-slate-600 pt-1.5 leading-snug">
              Cada barra refleja totales anuales reportados por universidades en el anuario ANUIES, no el seguimiento de una misma generación.
            </p>
          </div>
        ) : (
          <div className="bg-white p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs font-semibold text-slate-600">
            Sin registro ANUIES en esta región
          </div>
        )}

        <div className="mt-3.5 bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900">Matrícula pública vs. privada</span>
            <strong className="text-xs font-black text-slate-950">
              {tieneMatricula
                ? `${pctPublica.toFixed(1)}% Pública · ${pctPrivada.toFixed(1)}% Privada`
                : 'Sin registro ANUIES en esta región'}
            </strong>
          </div>

          {tieneMatricula && (
            <>
              <div
                role="img"
                aria-label={`Reparto de matrícula: ${pctPublica.toFixed(1)}% pública y ${pctPrivada.toFixed(1)}% privada`}
                className="w-full h-4 rounded-lg overflow-hidden flex bg-slate-100 border border-slate-200/80"
              >
                <div
                  className="h-full bg-indigo-700 border-r border-white transition-all duration-500 flex items-center justify-center text-[10px] font-black text-white"
                  style={{ width: `${pctPublica}%` }}
                >
                  {pctPublica >= 20 ? `${Math.round(pctPublica)}%` : ''}
                </div>
                <div
                  className="h-full bg-slate-500 transition-all duration-500 flex items-center justify-center text-[10px] font-black text-white"
                  style={{ width: `${pctPrivada}%` }}
                >
                  {pctPrivada >= 20 ? `${Math.round(pctPrivada)}%` : ''}
                </div>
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
