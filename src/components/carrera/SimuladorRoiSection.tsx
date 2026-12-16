"use client";

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Calculator,
  SlidersHorizontal,
  TrendingUp,
  ChevronDown
} from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';
import { BarraComposicionInversionROI } from '@/components/charts/BarraComposicionInversionROI';
import {
  formatoMoneda,
  formatoMonedaCorta,
  formatearAniosROI,
  type ContextoFichaCarrera,
  type NivelTrabajoEstudio,
  type TipoUniversidadROI
} from '@/lib/carreraDiagnostico';

const CurvaFlujoRoi30Anios = dynamic(
  () => import('@/components/charts/CurvaFlujoRoi30Anios'),
  {
    ssr: false,
    loading: () => <div className="h-[230px] rounded-xl bg-slate-100 animate-pulse" />
  }
);

interface SimuladorRoiSectionProps {
  ctx: ContextoFichaCarrera;
  tipoUniROI: TipoUniversidadROI;
  gavetaROIAbierta: boolean;
  onToggleGavetaPersonalizar: () => void;
  onSeleccionarTipoUni: (tipo: TipoUniversidadROI) => void;
  modoGastoOculto: 'estandar' | 'supervivencia';
  onChangeModoGastoOculto: (modo: 'estandar' | 'supervivencia') => void;
  costoTitulacionROI: number;
  colegiaturaMensualROI: number;
  semestresROI: number;
  semestresDefaultCarrera: number;
  nivelTrabajoEstudio: NivelTrabajoEstudio;
  onChangeColegiaturaPersonalizada: (val: number) => void;
  onChangeSemestresPersonalizados: (val: number) => void;
  onChangeTitulacionPersonalizada: (val: number) => void;
  onChangeNivelTrabajoPersonalizado: (val: NivelTrabajoEstudio) => void;
  tasaDescuentoRealPct: number;
  onChangeTasaDescuentoRealPct: (val: number) => void;
}

export default function SimuladorRoiSection(props: SimuladorRoiSectionProps) {
  const {
    ctx,
    tipoUniROI,
    gavetaROIAbierta,
    onToggleGavetaPersonalizar,
    onSeleccionarTipoUni,
    modoGastoOculto,
    onChangeModoGastoOculto,
    costoTitulacionROI,
    colegiaturaMensualROI,
    semestresROI,
    semestresDefaultCarrera,
    nivelTrabajoEstudio,
    onChangeColegiaturaPersonalizada,
    onChangeSemestresPersonalizados,
    onChangeTitulacionPersonalizada,
    onChangeNivelTrabajoPersonalizado,
    tasaDescuentoRealPct,
    onChangeTasaDescuentoRealPct
  } = props;

  const {
    aniosArqPublica,
    invArqPublica,
    aniosArqPrivMedia,
    invArqPrivMedia,
    aniosArqPrivElite,
    invArqPrivElite,
    costoOcultoCalc,
    costoOperativoROI,
    aniosRetornoBolsillo,
    semaforoROI,
    supuestoROICortoTexto,
    costoColegiaturaTotal,
    maxSliderColegiatura,
    pctSliderColegiatura,
    pctSliderSemestres,
    pctSliderTitulacion,
    costosRoi,
    inversionDirectaBolsillo,
    gananciaNeta10Anios,
    gananciaNeta10AniosMincer,
    aniosRetornoEconomicoMincer,
    costoOportunidadNeto,
    analisisFinanciero30A,
    sueldoParaRadar,
    sueldoPrepaParaROI,
    desempleoSeguro
  } = ctx;

  const [analisisAvanzadoAbierto, setAnalisisAvanzadoAbierto] = useState(false);

  const pctTasaDescuento = Math.min(100, Math.max(0, ((tasaDescuentoRealPct - 2.0) / (8.0 - 2.0)) * 100));

  return (
    <div className="print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Simulador de retorno (ROI)</span>
          </h2>
          <p className="text-xs text-slate-600">
            Compara de un vistazo los 3 escenarios o personaliza tu beca, duración y colegiatura.
          </p>
        </div>

        <button
          type="button"
          aria-pressed={gavetaROIAbierta || tipoUniROI === 'personalizada'}
          onClick={onToggleGavetaPersonalizar}
          className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-black border transition-colors active:scale-95 cursor-pointer shrink-0 ${
            gavetaROIAbierta || tipoUniROI === 'personalizada'
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{gavetaROIAbierta ? 'Ocultar ajuste' : 'Personalizar'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda (lg:col-span-5): Escenarios, modo de gasto y personalización */}
        <div className="lg:col-span-5 space-y-4">
          <div className="no-print grid grid-cols-3 gap-2">
            {([
              { id: 'publica' as TipoUniversidadROI, titulo: 'Univ. pública', anios: aniosArqPublica, inv: invArqPublica },
              { id: 'privada_media' as TipoUniversidadROI, titulo: 'Priv. media', anios: aniosArqPrivMedia, inv: invArqPrivMedia },
              { id: 'privada_elite' as TipoUniversidadROI, titulo: 'Priv. élite', anios: aniosArqPrivElite, inv: invArqPrivElite }
            ]).map((esc) => {
              const activo = tipoUniROI === esc.id && !gavetaROIAbierta;
              return (
                <button
                  key={esc.id}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => onSeleccionarTipoUni(esc.id)}
                  className={`p-2.5 min-h-[36px] rounded-xl border text-left transition-colors active:scale-95 cursor-pointer flex flex-col justify-between ${
                    activo
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-slate-900/15'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400'
                  }`}
                >
                  <span className={`text-[11px] font-extrabold block ${activo ? 'text-blue-300' : 'text-slate-600'}`}>
                    {esc.titulo}
                  </span>
                  <span className="text-sm font-black block mt-0.5 tabular-nums">
                    {esc.anios === null ? 'Negativo' : formatearAniosROI(esc.anios)}
                  </span>
                  <span className={`text-[11px] font-semibold block mt-0.5 truncate tabular-nums ${activo ? 'text-slate-300' : 'text-slate-600'}`}>
                    Inv: {formatoMonedaCorta(esc.inv)}
                  </span>
                </button>
              );
            })}
          </div>

          {costoOcultoCalc && (
            <div className="no-print pt-3.5 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-700 inline-flex items-center gap-1.5">
                  <span>Gasto operativo:</span>
                  <MicroAyuda termino="costos_ocultos" placement="bottom" align="left" />
                </span>
                <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200" role="group" aria-label="Modo de gasto operativo">
                  <button
                    type="button"
                    aria-pressed={modoGastoOculto === 'estandar'}
                    onClick={() => onChangeModoGastoOculto('estandar')}
                    className={`px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      modoGastoOculto === 'estandar'
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Estándar
                  </button>
                  <button
                    type="button"
                    aria-pressed={modoGastoOculto === 'supervivencia'}
                    onClick={() => onChangeModoGastoOculto('supervivencia')}
                    className={`px-2.5 py-1 min-h-[28px] rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      modoGastoOculto === 'supervivencia'
                        ? 'bg-emerald-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Modo supervivencia (-{costoOcultoCalc.ahorroPct}%)
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Estándar considera equipo nuevo y tarifas regulares. Modo supervivencia considera equipo usado o reacondicionado, software libre, préstamos escolares y compras en grupo.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>
                  Rango real: <strong className="text-slate-900 font-black tabular-nums">{formatoMoneda(costoOcultoCalc.rangoMin)}–{formatoMoneda(costoOcultoCalc.rangoMax)}</strong>
                </span>
                <span>
                  Usado en el cálculo: <strong className="text-blue-700 font-black tabular-nums">{formatoMoneda(costoOperativoROI)}</strong>
                </span>
              </div>
              {costoOcultoCalc.esParaguas && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5 leading-snug">
                  Esta categoría agrupa varias especialidades con gastos muy distintos; el cálculo usa la ruta más común. Revisa el rango completo abajo.
                </p>
              )}
            </div>
          )}

          {gavetaROIAbierta && (
            <div className="no-print pt-3.5 border-t border-slate-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div>
                  <div className="flex justify-between font-bold text-slate-700 mb-0.5">
                    <span>Colegiatura o cuota:</span>
                    <span className="text-blue-700 font-black tabular-nums">{formatoMoneda(colegiaturaMensualROI)}/mes</span>
                  </div>
                  <div className="min-h-[32px] flex items-center">
                    <input
                      type="range"
                      aria-label="Colegiatura o cuota mensual en pesos"
                      min={0}
                      max={maxSliderColegiatura}
                      step={100}
                      value={colegiaturaMensualROI}
                      onChange={(e) => onChangeColegiaturaPersonalizada(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderColegiatura}%, #E2E8F0 ${pctSliderColegiatura}%, #E2E8F0 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 block">
                    $0 = beca 100% · {formatoMoneda(costosRoi.publica.colegiatura_mensual)}/mes = pública
                  </span>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-700 mb-0.5">
                    <span>Duración de la carrera:</span>
                    <span className="text-blue-700 font-black tabular-nums">{semestresROI} sem ({(semestresROI / 2).toFixed(1)} años)</span>
                  </div>
                  <div className="min-h-[32px] flex items-center">
                    <input
                      type="range"
                      aria-label="Duración de la carrera en semestres"
                      min={6}
                      max={14}
                      step={1}
                      value={semestresROI}
                      onChange={(e) => onChangeSemestresPersonalizados(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderSemestres}%, #E2E8F0 ${pctSliderSemestres}%, #E2E8F0 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 block">
                    Base carrera: {semestresDefaultCarrera} semestres
                  </span>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-700 mb-0.5">
                    <span>Titulación y cédula:</span>
                    <span className="text-blue-700 font-black tabular-nums">{formatoMoneda(costoTitulacionROI)}</span>
                  </div>
                  <div className="min-h-[32px] flex items-center">
                    <input
                      type="range"
                      aria-label="Costo de titulación y cédula profesional"
                      min={0}
                      max={45000}
                      step={500}
                      value={costoTitulacionROI}
                      onChange={(e) => onChangeTitulacionPersonalizada(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderTitulacion}%, #E2E8F0 ${pctSliderTitulacion}%, #E2E8F0 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-700 block mb-1">¿Trabajas mientras estudias?</span>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    {([
                      { val: 0 as NivelTrabajoEstudio, label: 'No (0%)' },
                      { val: 0.5 as NivelTrabajoEstudio, label: '1/2 tpo' },
                      { val: 1 as NivelTrabajoEstudio, label: 'Tpo comp.' }
                    ]).map(op => (
                      <button
                        key={op.val}
                        type="button"
                        aria-pressed={nivelTrabajoEstudio === op.val}
                        onClick={() => onChangeNivelTrabajoPersonalizado(op.val)}
                        className={`py-1.5 min-h-[34px] rounded text-[10.5px] font-bold transition-colors cursor-pointer ${
                          nivelTrabajoEstudio === op.val ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        {op.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Columna derecha (lg:col-span-7): Resultados, composición, métricas 10 años y VPN/TIR 30 años */}
        <div className="lg:col-span-7 space-y-4 lg:border-l lg:border-slate-100 lg:pl-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-slate-600 block">
                Recuperación directa de bolsillo ({tipoUniROI === 'personalizada' ? 'Personalizada' : tipoUniROI === 'publica' ? 'Pública' : tipoUniROI === 'privada_media' ? 'Priv. media' : 'Priv. élite'})
              </span>
              <span className={`font-black text-slate-900 tabular-nums ${aniosRetornoBolsillo === null ? 'text-xl sm:text-2xl text-rose-700' : 'text-3xl'}`}>
                {formatearAniosROI(aniosRetornoBolsillo)}
              </span>
            </div>
            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border ${semaforoROI.claseBadge}`}>
              {semaforoROI.etiqueta}
            </span>
          </div>

          <p className="text-[11px] text-slate-600 font-medium bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/70">
            {supuestoROICortoTexto}
          </p>

          <BarraComposicionInversionROI
            costoColegiatura={costoColegiaturaTotal}
            costoTitulacion={costoTitulacionROI}
            costoOperativo={costoOperativoROI}
            esSupervivencia={modoGastoOculto === 'supervivencia'}
          />

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[11px] text-slate-600 block">Inversión directa de bolsillo:</span>
              <strong className="text-slate-900 font-black tabular-nums">{formatoMoneda(inversionDirectaBolsillo)} MXN</strong>
            </div>
            <div>
              <span className="text-[11px] text-slate-600 block">Ganancia neta (10 años):</span>
              <strong className={`font-black tabular-nums ${gananciaNeta10Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {gananciaNeta10Anios >= 0 ? `+${formatoMoneda(gananciaNeta10Anios)}` : formatoMoneda(gananciaNeta10Anios)}
              </strong>
            </div>
            <div className="sm:col-span-2 pt-2.5 border-t border-slate-100 space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-700 font-medium inline-flex items-center gap-1.5">
                  <span>Balance económico neto con costo de oportunidad (10 años):</span>
                  <MicroAyuda termino="mincer" placement="top" />
                </span>
                <strong className={`font-black shrink-0 tabular-nums ${gananciaNeta10AniosMincer >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {gananciaNeta10AniosMincer >= 0 ? `+${formatoMoneda(gananciaNeta10AniosMincer)}` : formatoMoneda(gananciaNeta10AniosMincer)}
                </strong>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Suma lo que pagas de estudios más el ingreso de preparatoria que dejas de percibir mientras estudias.
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">
                  Retorno con costo de oportunidad (incl. {formatoMoneda(costoOportunidadNeto)} no percibidos):
                </span>
                <strong className="text-slate-800 font-black shrink-0 tabular-nums">
                  {aniosRetornoEconomicoMincer === null ? 'Negativo' : formatearAniosROI(aniosRetornoEconomicoMincer)}
                </strong>
              </div>
            </div>
          </div>

          <div className="no-print pt-3 border-t border-slate-100">
            <button
              type="button"
              aria-expanded={analisisAvanzadoAbierto}
              onClick={() => setAnalisisAvanzadoAbierto(prev => !prev)}
              className="w-full px-3 py-2 min-h-[36px] rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-between text-xs font-black text-slate-800 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Análisis financiero avanzado (VPN y TIR a 30 años vs. CETES)
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-600 transition-transform ${analisisAvanzadoAbierto ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {analisisAvanzadoAbierto && (
              <div className="mt-2.5 px-3.5 pb-3.5 pt-3 rounded-xl border border-slate-200/80 space-y-3 text-[11px] bg-slate-50/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">
                    Tasa real de descuento (CETES / costo capital):
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="min-h-[32px] w-28 flex items-center">
                      <input
                        type="range"
                        aria-label="Tasa real de descuento anual"
                        min={2.0}
                        max={8.0}
                        step={0.5}
                        value={tasaDescuentoRealPct}
                        onChange={(e) => onChangeTasaDescuentoRealPct(Number(e.target.value))}
                        style={{
                          background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctTasaDescuento}%, #E2E8F0 ${pctTasaDescuento}%, #E2E8F0 100%)`
                        }}
                        className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                    <span className="font-black text-blue-700 w-10 text-right tabular-nums">{tasaDescuentoRealPct.toFixed(1)}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 min-w-0">
                    <span className="text-[11px] text-slate-600 font-bold inline-flex items-center gap-1">
                      <span>VPN (30 años)</span>
                      <MicroAyuda termino="vpn" />
                    </span>
                    <strong className={`text-xs font-black block mt-0.5 tabular-nums ${analisisFinanciero30A.vpn30Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {analisisFinanciero30A.vpn30Anios >= 0 ? `+${formatoMoneda(analisisFinanciero30A.vpn30Anios)}` : formatoMoneda(analisisFinanciero30A.vpn30Anios)}
                    </strong>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 min-w-0">
                    <span className="text-[11px] text-slate-600 font-bold inline-flex items-center gap-1">
                      <span>TIR real anual</span>
                      <MicroAyuda termino="tir" />
                    </span>
                    <strong className={`text-xs font-black block mt-0.5 tabular-nums ${
                      analisisFinanciero30A.tirAnualPct !== null && analisisFinanciero30A.tirAnualPct >= tasaDescuentoRealPct
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}>
                      {analisisFinanciero30A.tirAnualPct !== null ? `${analisisFinanciero30A.tirAnualPct}%` : 'Negativa'}
                    </strong>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200/80 min-w-0">
                    <span className="text-[11px] text-slate-600 font-bold block">Recuperación ajustada al tiempo</span>
                    <strong className="text-xs font-black text-slate-900 block mt-0.5 tabular-nums">
                      {analisisFinanciero30A.paybackDescontado !== null
                        ? formatearAniosROI(analisisFinanciero30A.paybackDescontado)
                        : sueldoParaRadar <= sueldoPrepaParaROI
                          ? 'Sin retorno'
                          : '> 30 años'}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      titulo: 'Años 1–5 (22–29)',
                      sueldo: analisisFinanciero30A.sueldoCarreraJovenUsado,
                      prepa: analisisFinanciero30A.sueldoPrepaJovenUsado,
                      bono: analisisFinanciero30A.bonoMensualJoven
                    },
                    {
                      titulo: 'Años 6–15 (30–40)',
                      sueldo: analisisFinanciero30A.sueldoCarreraConsolidadoUsado,
                      prepa: analisisFinanciero30A.sueldoPrepaConsolidadoUsado,
                      bono: analisisFinanciero30A.bonoMensualConsolidado
                    },
                    {
                      titulo: 'Años 16–30 (41+)',
                      sueldo: analisisFinanciero30A.sueldoCarreraSeniorUsado,
                      prepa: analisisFinanciero30A.sueldoPrepaConsolidadoUsado,
                      bono: analisisFinanciero30A.bonoMensualSenior
                    }
                  ].map(tramo => (
                    <div key={tramo.titulo} className="bg-white px-2.5 py-2 rounded-lg border border-slate-200/80 min-w-0 space-y-1">
                      <span className="text-[10.5px] font-bold text-slate-600 block">{tramo.titulo}</span>
                      <span className="text-[11px] text-slate-600 block leading-snug tabular-nums">
                        {formatoMoneda(tramo.sueldo)} vs. {formatoMonedaCorta(tramo.prepa)} Prepa
                      </span>
                      <strong className={`text-xs font-black block tabular-nums ${tramo.bono >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {tramo.bono >= 0 ? `+${formatoMoneda(tramo.bono)}` : formatoMoneda(tramo.bono)}/mes
                      </strong>
                    </div>
                  ))}
                </div>

                <CurvaFlujoRoi30Anios
                  serie={analisisFinanciero30A.serieFlujoAcumulado}
                  paybackDescontado={analisisFinanciero30A.paybackDescontado}
                  vpn30Anios={analisisFinanciero30A.vpn30Anios}
                  tasaDescuentoPct={tasaDescuentoRealPct}
                />

                <p className="text-[11px] text-slate-600 leading-snug">
                  Descuenta flujos futuros de 30 años (años 1 a 5 recién egresado 22–29, años 6 a 15 consolidado 30–40, años 16 a 30 senior 41+) ajustados por ocupación ({(100 - desempleoSeguro).toFixed(1)}%) e incluye costo de oportunidad durante {semestresROI} semestres.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
