"use client";

import React, { useRef, useState } from 'react';
import { Wallet, Cpu, Info } from 'lucide-react';
import type { CostoOcultoCarreraRow } from '@/lib/dataroiEngine';
import MicroAyuda from '@/components/MicroAyuda';
import {
  formatoMonedaCorta,
  splitListaPipe,
  splitParrafos,
  type ContextoFichaCarrera,
  type TabCostosOcultos
} from '@/lib/carreraDiagnostico';

interface CostosOcultosIaSectionProps {
  ctx: ContextoFichaCarrera;
  costoOculto: CostoOcultoCarreraRow | null;
  modoGastoOculto: 'estandar' | 'supervivencia';
  semestresDefaultCarrera: number;
}

export default function CostosOcultosIaSection({
  ctx,
  costoOculto,
  modoGastoOculto,
  semestresDefaultCarrera
}: CostosOcultosIaSectionProps) {
  const { costoOcultoCalc, riesgoIA } = ctx;
  const [tabCostosOcultos, setTabCostosOcultos] = useState<TabCostosOcultos>('necesitar');
  const tabCostosRefs = useRef<Record<TabCostosOcultos, HTMLButtonElement | null>>({
    necesitar: null,
    reparto: null
  });

  const clsBadgeIA =
    riesgoIA <= 40
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : riesgoIA <= 60
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';
  const etiquetaIA =
    costoOculto?.categoria_riesgo_ia ||
    (riesgoIA <= 20 ? 'Bajo riesgo' : riesgoIA <= 45 ? 'Riesgo moderado' : riesgoIA <= 60 ? 'Riesgo elevado' : 'Alto riesgo');
  const parrafosIA = splitParrafos(
    costoOculto?.justificacion_ia_mx ||
      'Evaluación de exposición tecnológica calibrada para el mercado laboral mexicano.'
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
      <div className="lg:col-span-8 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
        {costoOculto && costoOcultoCalc ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span>Gastos reales durante la carrera en México (2026)</span>
                  </h2>
                  <MicroAyuda termino="costos_ocultos" />
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Estudio empírico de equipo, software, materiales, uniformes y prácticas fuera de la colegiatura.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${
                  costoOculto.indice_carga_oculta >= 75
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : costoOculto.indice_carga_oculta >= 45
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}>
                  Carga de gastos {costoOculto.indice_carga_oculta}/100 · {costoOculto.categoria_carga}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-600 block">Inversión inicial</span>
                <strong className="text-sm font-black text-slate-900 mt-0.5 block">
                  {formatoMonedaCorta(costoOculto.inversion_inicial_min_mxn)}–{formatoMonedaCorta(costoOculto.inversion_inicial_max_mxn)}
                </strong>
                <span className="text-[10.5px] text-slate-500">Equipo base</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-600 block">Gasto semestral</span>
                <strong className="text-sm font-black text-slate-900 mt-0.5 block">
                  {formatoMonedaCorta(costoOculto.gasto_semestral_min_mxn)}–{formatoMonedaCorta(costoOculto.gasto_semestral_max_mxn)}
                </strong>
                <span className="text-[10.5px] text-slate-500">Por semestre</span>
              </div>
              <div className={`p-3 rounded-xl border shadow-2xs ${modoGastoOculto === 'estandar' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-900 border-slate-200/80'}`}>
                <span className={`text-[11px] font-bold block ${modoGastoOculto === 'estandar' ? 'text-blue-300' : 'text-slate-600'}`}>
                  Total estándar
                </span>
                <strong className="text-sm font-black mt-0.5 block">
                  {formatoMonedaCorta(costoOcultoCalc.estMin)}–{formatoMonedaCorta(costoOcultoCalc.estMax)}
                </strong>
                <span className={`text-[10.5px] ${modoGastoOculto === 'estandar' ? 'text-slate-300' : 'text-slate-500'}`}>
                  Carrera completa
                </span>
              </div>
              <div className={`p-3 rounded-xl border shadow-2xs ${modoGastoOculto === 'supervivencia' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-emerald-50/70 text-emerald-950 border-emerald-200'}`}>
                <span className={`text-[11px] font-bold block ${modoGastoOculto === 'supervivencia' ? 'text-emerald-200' : 'text-emerald-800'}`}>
                  Modo Supervivencia (-{costoOcultoCalc.ahorroPct}%)
                </span>
                <strong className="text-sm font-black mt-0.5 block">
                  {formatoMonedaCorta(costoOcultoCalc.supMin)}–{formatoMonedaCorta(costoOcultoCalc.supMax)}
                </strong>
                <span className={`text-[10.5px] ${modoGastoOculto === 'supervivencia' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                  Con ahorro MX
                </span>
              </div>
            </div>

            <div className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                <span className="font-bold">Comparativa rápida del gasto acumulado (Estándar vs. Supervivencia)</span>
                <span className="font-black text-emerald-700">Ahorro estimado: {costoOcultoCalc.ahorroPct}%</span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-24 text-[10.5px] font-bold text-slate-600 shrink-0">Estándar</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-800 rounded-full" style={{ width: '100%' }} />
                  </div>
                  <span className="font-bold text-slate-800 shrink-0">{formatoMonedaCorta(Math.round((costoOcultoCalc.estMin + costoOcultoCalc.estMax) / 2))} prom.</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24 text-[10.5px] font-bold text-emerald-700 shrink-0">Supervivencia</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.max(12, Math.min(100, 100 - costoOcultoCalc.ahorroPct))}%` }}
                    />
                  </div>
                  <span className="font-bold text-emerald-700 shrink-0">{formatoMonedaCorta(Math.round((costoOcultoCalc.supMin + costoOcultoCalc.supMax) / 2))} prom.</span>
                </div>
              </div>
            </div>

            <div className="no-print grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 w-full sm:w-fit" role="tablist" aria-label="Desglose de costos ocultos">
              {([
                { id: 'necesitar' as TabCostosOcultos, label: 'Qué vas a necesitar' },
                { id: 'reparto' as TabCostosOcultos, label: 'Cómo se reparte el gasto' }
              ]).map((tab, tabIdx, tabArr) => (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabCostosRefs.current[tab.id] = el;
                  }}
                  id={`tab-costos-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={tabCostosOcultos === tab.id}
                  aria-controls={`panel-costos-${tab.id}`}
                  tabIndex={tabCostosOcultos === tab.id ? 0 : -1}
                  onClick={() => setTabCostosOcultos(tab.id)}
                  onKeyDown={(e) => {
                    let nextIdx: number | null = null;
                    if (e.key === 'ArrowRight') nextIdx = (tabIdx + 1) % tabArr.length;
                    else if (e.key === 'ArrowLeft') nextIdx = (tabIdx - 1 + tabArr.length) % tabArr.length;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = tabArr.length - 1;
                    if (nextIdx !== null) {
                      e.preventDefault();
                      const nextId = tabArr[nextIdx].id;
                      setTabCostosOcultos(nextId);
                      tabCostosRefs.current[nextId]?.focus();
                    }
                  }}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    tabCostosOcultos === tab.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <div
                id="panel-costos-necesitar"
                role="tabpanel"
                aria-labelledby="tab-costos-necesitar"
                className={tabCostosOcultos === 'necesitar' ? 'block' : 'hidden print-show-all'}
              >
                <h3 className="hidden print:block font-black text-slate-900 text-xs mb-1.5">Qué vas a necesitar</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {([
                    { titulo: 'Tecnología y software', items: splitListaPipe(costoOculto.req_tecnologia_software), fallback: 'Sin requerimientos especializados.', colorTitulo: 'text-blue-800' },
                    { titulo: 'Materiales e instrumental', items: splitListaPipe(costoOculto.req_materiales_instrumental), fallback: 'Bibliografía y materiales estándar.', colorTitulo: 'text-slate-800' },
                    { titulo: 'Uniformes y bioseguridad', items: splitListaPipe(costoOculto.req_uniformes_epp_bioseguridad), fallback: 'No requiere equipo de protección específico.', colorTitulo: 'text-slate-800' },
                    { titulo: 'Prácticas y salidas de campo', items: splitListaPipe(costoOculto.req_practicas_salidas_otros), fallback: 'Sin gastos extraordinarios de campo.', colorTitulo: 'text-slate-800' }
                  ]).map(bloque => {
                    const esNoAplica = bloque.items.length === 1 && /^No requiere\b/i.test(bloque.items[0]);
                    return (
                      <div key={bloque.titulo} className="bg-white p-3 rounded-xl border border-slate-200/80">
                        <span className={`text-[11px] font-black uppercase tracking-wider block mb-1.5 ${bloque.colorTitulo}`}>
                          {bloque.titulo}
                        </span>
                        {bloque.items.length === 0 ? (
                          <p className="text-slate-500 leading-snug">{bloque.fallback}</p>
                        ) : esNoAplica ? (
                          <p className="text-slate-500 leading-snug">{bloque.items[0]}</p>
                        ) : (
                          <ul className="list-disc pl-4 space-y-1.5 text-slate-700 leading-snug">
                            {bloque.items.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div
                id="panel-costos-reparto"
                role="tabpanel"
                aria-labelledby="tab-costos-reparto"
                className={tabCostosOcultos === 'reparto' ? 'block' : 'hidden print-show-all'}
              >
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2">
                    Cómo se reparte el gasto
                  </h3>
                  <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                    {splitParrafos(costoOculto.explicacion_extendida).map((parrafo, idx) => (
                      <p key={idx}>{parrafo}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100 flex items-start gap-1.5 text-[11px] text-slate-600 leading-snug">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-slate-700">Nota de transparencia:</strong> Estimación de precios y tarifas vigentes en México (2026) aparte de los microdatos oficiales ENOE (INEGI) y ANUIES. Excluye colegiatura, renta, transporte diario y útiles escolares comunes (libretas o plumas), y el equipamiento exacto cambia según cada universidad y sede de prácticas.
                {(costoOcultoCalc.esParaguas || costoOculto.total_estandar_max_mxn > costoOculto.inversion_inicial_max_mxn + costoOculto.gasto_semestral_max_mxn * (semestresDefaultCarrera + 2)) && (
                  <> El rango máximo incluye pagos fuertes realizados en bloque hacia el cierre (como horas de vuelo, internado o exámenes de ingreso a especialidad).</>
                )}
              </span>
            </div>
          </>
        ) : (
          <div className="text-xs text-slate-600 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <strong className="text-slate-800 block mb-1">Sin desglose detallado de costos ocultos</strong>
            <p>No hay desglose detallado de costos ocultos registrado para esta carrera.</p>
          </div>
        )}
      </div>

      <div className="lg:col-span-4 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-start gap-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <Cpu className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Riesgo frente a IA en México</span>
              </h2>
              <MicroAyuda termino="iriam" />
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Evaluado con 7 factores del mercado laboral mexicano.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
          <div>
            <span className="text-[11px] font-bold text-slate-600 block">Nivel de exposición</span>
            <strong className="text-2xl font-black text-slate-950">{riesgoIA}/100</strong>
            <span className="text-[10.5px] font-semibold text-slate-600 block">A mayor puntaje, mayor riesgo</span>
          </div>
          <span className={`inline-block text-[11px] font-black px-2.5 py-1 rounded-lg border ${clsBadgeIA}`}>
            {etiquetaIA}
          </span>
        </div>

        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${
              riesgoIA <= 40
                ? 'bg-emerald-600'
                : riesgoIA <= 60
                  ? 'bg-amber-600'
                  : 'bg-rose-600'
            }`}
            style={{ width: `${Math.max(6, Math.min(100, riesgoIA))}%` }}
          />
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 text-xs text-slate-700 leading-relaxed space-y-2.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 block">
            Por qué tiene esta calificación en México
          </span>
          {parrafosIA.map((parrafo, idx) => (
            <p key={idx}>{parrafo}</p>
          ))}
        </div>

        <p className="text-[11px] text-slate-600 pt-2.5 border-t border-slate-100 leading-snug">
          <strong>7 factores evaluados en México:</strong> cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía. Evaluación normativa y tecnológica actualizada a diciembre de 2026 (independiente del corte numérico ENOE).
        </p>
      </div>
    </div>
  );
}
