"use client";

import React from 'react';
import {
  Calculator,
  SlidersHorizontal,
  TrendingUp,
  ChevronDown,
  RotateCcw
} from 'lucide-react';
import MicroAyuda from '@/components/MicroAyuda';
import { BarraComposicionInversionROI } from '@/components/charts/BarraComposicionInversionROI';
import CurvaFlujoRoi30Anios from '@/components/charts/CurvaFlujoRoi30Anios';
import {
  formatoMoneda,
  formatoMonedaCorta,
  formatoVpnCorto,
  formatearAniosROI,
  describirRecuperacionROI,
  type ContextoFichaCarrera,
  type ModoGastoOperativoROI,
  type NivelTrabajoEstudio,
  type TipoUniversidadROI
} from '@/lib/carreraDiagnostico';

type UniPreset = 'publica' | 'privada_media' | 'privada_elite';

const PRESETS_TASA_CETES = [
  { val: 2.0, label: '2.0% Conservador' },
  { val: 4.5, label: '4.5% CETES real' },
  { val: 7.0, label: '7.0% Exigente' }
] as const;

interface SimuladorRoiSectionProps {
  ctx: ContextoFichaCarrera;
  tipoUniROI: TipoUniversidadROI;
  ultimaUniBase: UniPreset;
  gavetaROIAbierta: boolean;
  onToggleGavetaPersonalizar: () => void;
  onSeleccionarTipoUni: (tipo: TipoUniversidadROI) => void;
  onResetROI: () => void;
  modoGastoOculto: ModoGastoOperativoROI;
  onChangeModoGastoOculto: (modo: ModoGastoOperativoROI) => void;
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
  zona30AniosAbierta: boolean;
  onToggleZona30Anios: () => void;
}

export default function SimuladorRoiSection(props: SimuladorRoiSectionProps) {
  const {
    ctx,
    tipoUniROI,
    ultimaUniBase,
    gavetaROIAbierta,
    onToggleGavetaPersonalizar,
    onSeleccionarTipoUni,
    onResetROI,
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
    onChangeTasaDescuentoRealPct,
    zona30AniosAbierta,
    onToggleZona30Anios
  } = props;

  const {
    escenarioArqPublica,
    escenarioArqPrivMedia,
    escenarioArqPrivElite,
    costoOcultoCalc,
    inversionDirectaBolsillo,
    costoOperativoROI,
    aniosRetornoBolsillo,
    aniosRetornoEconomicoMincer,
    semaforoROI,
    costoColegiaturaTotal,
    maxSliderColegiatura,
    pctSliderColegiatura,
    pctSliderSemestres,
    pctSliderTitulacion,
    costosRoi,
    gananciaNeta10Anios,
    gananciaNeta10AniosMincer,
    costoOportunidadNeto,
    costoOportunidadSinTrabajo,
    ahorroOportunidadTrabajo,
    analisisFinanciero30A,
    desempleoSeguro
  } = ctx;

  const pctTasaDescuento = Math.min(100, Math.max(0, ((tasaDescuentoRealPct - 2.0) / (8.0 - 2.0)) * 100));

  const hayCambiosROI =
    tipoUniROI !== 'publica' ||
    semestresROI !== semestresDefaultCarrera ||
    colegiaturaMensualROI !== costosRoi.publica.colegiatura_mensual ||
    costoTitulacionROI !== costosRoi.publica.titulacion ||
    nivelTrabajoEstudio !== 0 ||
    modoGastoOculto !== 'estandar' ||
    Math.abs(tasaDescuentoRealPct - 4.5) > 0.001;

  const cuotaBaseUni = costosRoi[ultimaUniBase].colegiatura_mensual;
  const cuotaBeca50 = Math.round((cuotaBaseUni * 0.5) / 50) * 50;

  const etiquetaUniMeta =
    tipoUniROI === 'personalizada'
      ? 'Personalizada'
      : tipoUniROI === 'publica'
        ? 'Pública'
        : tipoUniROI === 'privada_media'
          ? 'Priv. media'
          : 'Priv. élite';

  const etiquetaTrabajoMeta =
    nivelTrabajoEstudio === 0
      ? 'Sin trabajar'
      : nivelTrabajoEstudio === 0.5
        ? 'Medio tiempo'
        : 'Tiempo completo';

  const etiquetaGastoMeta =
    modoGastoOculto === 'ninguno'
      ? ' · Sin gasto operativo ($0)'
      : modoGastoOculto === 'supervivencia'
        ? ' · Gasto supervivencia'
        : '';

  const lineaMetaEscenario = `${etiquetaUniMeta} · ${semestresROI} sem (${(semestresROI / 2).toFixed(1)} años) · ${
    colegiaturaMensualROI === 0 ? '$0/mes (beca 100%)' : `${formatoMoneda(colegiaturaMensualROI)}/mes`
  } · Titulación ${formatoMoneda(costoTitulacionROI)} · ${etiquetaTrabajoMeta}${etiquetaGastoMeta}`;

  const detalleMicroAyudaGasto = costoOcultoCalc
    ? `Estimación en esta carrera: Estándar ${formatoMonedaCorta(costoOcultoCalc.estMin)}–${formatoMonedaCorta(costoOcultoCalc.estMax)} · Supervivencia ${formatoMonedaCorta(costoOcultoCalc.supMin)}–${formatoMonedaCorta(costoOcultoCalc.supMax)}.`
    : undefined;

  const tarjetasUniversidades = [
    { id: 'publica' as UniPreset, titulo: 'Univ. pública', esc: escenarioArqPublica },
    { id: 'privada_media' as UniPreset, titulo: 'Priv. media', esc: escenarioArqPrivMedia },
    { id: 'privada_elite' as UniPreset, titulo: 'Priv. élite', esc: escenarioArqPrivElite }
  ];

  const textoBolsilloHero = formatearAniosROI(aniosRetornoBolsillo, {
    corto: true,
    puedeRecuperarDespues30: analisisFinanciero30A.recuperacionBolsilloDetalle.superaHorizonte
  });
  const titleBolsilloHero = describirRecuperacionROI(analisisFinanciero30A.recuperacionBolsilloDetalle);

  const textoEconomicoHero = formatearAniosROI(aniosRetornoEconomicoMincer, {
    corto: true,
    puedeRecuperarDespues30: analisisFinanciero30A.recuperacionEconomicaDetalle.superaHorizonte
  });
  const titleEconomicoHero = describirRecuperacionROI(analisisFinanciero30A.recuperacionEconomicaDetalle);

  const textoPaybackAjustado =
    analisisFinanciero30A.paybackDescontado !== null
      ? formatearAniosROI(analisisFinanciero30A.paybackDescontado)
      : analisisFinanciero30A.bonoMensualSenior > 0
        ? '>30 años'
        : 'Sin retorno';

  const textoEquilibrioPill =
    analisisFinanciero30A.paybackDescontado !== null
      ? `+${analisisFinanciero30A.paybackDescontado.toFixed(1)}a`
      : '>30a';

  return (
    <div
      data-simulador-roi="v117-3zonas"
      className="print-avoid-break bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/90 shadow-xs space-y-5"
    >
      {/* ZONA 1: CABECERA EN 1 FILA + CINTA DE 3 UNIVERSIDADES */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Simulador de retorno (ROI)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Compara qué tipo de universidad crea o destruye valor frente a CETES con la curva salarial real.
            </p>
          </div>

          <span
            data-veredicto-roi={semaforoROI.tono}
            className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 shrink-0 ${semaforoROI.claseBadge}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${semaforoROI.colorBarra}`} aria-hidden="true" />
            <span>{semaforoROI.etiqueta}</span>
          </span>
        </div>

        <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="group" aria-label="Escenarios universitarios">
          {tarjetasUniversidades.map(({ id, titulo, esc }) => {
            const activo = tipoUniROI === id;
            const textoAnios = formatearAniosROI(esc.recuperacionBolsillo, {
              corto: true,
              puedeRecuperarDespues30: esc.recuperacionBolsilloDetalle.superaHorizonte
            });
            const tooltipAnios = describirRecuperacionROI(esc.recuperacionBolsilloDetalle);
            const vpnPositivo = esc.vpn30Anios >= 0;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={activo}
                title={tooltipAnios}
                onClick={() => onSeleccionarTipoUni(id)}
                className={`p-3 rounded-xl border text-left transition-colors active:scale-[0.99] cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-2 ${
                  activo
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-slate-900/10'
                    : 'bg-slate-50/70 text-slate-900 border-slate-200 hover:bg-white hover:border-blue-400'
                }`}
              >
                <div className="min-w-0">
                  <span className={`text-[11px] font-extrabold block ${activo ? 'text-blue-300' : 'text-slate-600'}`}>
                    {titulo}
                  </span>
                  <span
                    className={`text-base sm:text-lg font-black block mt-0.5 tabular-nums ${
                      esc.recuperacionBolsillo === null
                        ? activo
                          ? 'text-rose-300'
                          : 'text-rose-700'
                        : activo
                          ? 'text-white'
                          : 'text-slate-950'
                    }`}
                  >
                    {textoAnios}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 text-[11px] tabular-nums shrink-0 sm:shrink sm:pt-1.5 sm:border-t sm:border-current/10">
                  <span className={`font-semibold text-right sm:text-left ${activo ? 'text-slate-300' : 'text-slate-600'}`}>
                    Inv: {formatoMonedaCorta(esc.inversionDirectaBolsillo)}
                  </span>
                  <span
                    className={`font-black px-1.5 py-0.5 rounded-md border text-[10.5px] whitespace-nowrap ${
                      vpnPositivo
                        ? activo
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : activo
                          ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    VPN {formatoVpnCorto(esc.vpn30Anios)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ZONA 2: CUERPO PRINCIPAL (5/7 COLUMNAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Izquierda (5/12): Tu situación en 1 contenedor suave */}
        <div className="no-print lg:col-span-5 bg-slate-50/80 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">
              Tu situación
            </span>
            {tipoUniROI === 'personalizada' && (
              <span className="text-[10.5px] font-bold text-blue-700">
                Ajuste personalizado activo
              </span>
            )}
          </div>

          {costoOcultoCalc && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
                  <span>Gasto operativo</span>
                  <MicroAyuda
                    termino="costos_ocultos"
                    detalleExtra={detalleMicroAyudaGasto}
                    placement="bottom"
                    align="left"
                  />
                </span>
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                  {modoGastoOculto === 'ninguno'
                    ? 'Excluido ($0)'
                    : `Rango: ${formatoMonedaCorta(costoOcultoCalc.rangoMin)}–${formatoMonedaCorta(costoOcultoCalc.rangoMax)}`}
                </span>
              </div>

              <div
                className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-slate-200/90"
                role="group"
                aria-label="Modo de gasto operativo"
              >
                <button
                  type="button"
                  aria-pressed={modoGastoOculto === 'estandar'}
                  onClick={() => onChangeModoGastoOculto('estandar')}
                  className={`px-2 py-2 min-h-[38px] rounded-lg text-[11px] font-bold leading-tight transition-colors cursor-pointer tabular-nums flex flex-wrap items-center justify-center gap-x-1 ${
                    modoGastoOculto === 'estandar'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                >
                  <span>Estándar</span>
                  <span className={modoGastoOculto === 'estandar' ? 'text-slate-300' : 'text-slate-500'}>·</span>
                  <span>{formatoMonedaCorta(costoOcultoCalc.medioEstandar)}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={modoGastoOculto === 'supervivencia'}
                  onClick={() => onChangeModoGastoOculto('supervivencia')}
                  className={`px-2 py-2 min-h-[38px] rounded-lg text-[11px] font-bold leading-tight transition-colors cursor-pointer tabular-nums flex flex-wrap items-center justify-center gap-x-1 ${
                    modoGastoOculto === 'supervivencia'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                >
                  <span>Supervivencia</span>
                  <span className={modoGastoOculto === 'supervivencia' ? 'text-emerald-200' : 'text-slate-500'}>·</span>
                  <span>{formatoMonedaCorta(costoOcultoCalc.medioSupervivencia)}</span>
                </button>
              </div>

              {modoGastoOculto === 'ninguno' && (
                <p className="text-[11px] text-slate-700 font-semibold leading-snug">
                  Gasto operativo excluido ($0). Selecciona Estándar o Supervivencia para incluirlo de nuevo.
                </p>
              )}
              {modoGastoOculto === 'supervivencia' && costoOcultoCalc.ahorroPct > 0 && (
                <p className="text-[11px] text-emerald-800 font-semibold leading-snug">
                  Ahorras {costoOcultoCalc.ahorroPct}% en equipo e insumos frente al gasto estándar.
                </p>
              )}
              {modoGastoOculto !== 'ninguno' && costoOcultoCalc.esParaguas && (
                <p className="text-[11px] text-amber-800 leading-snug">
                  Categoría con varias especialidades; el cálculo toma la ruta más común dentro del rango estimado.
                </p>
              )}
            </div>
          )}

          {/* ¿Trabajas mientras estudias? Siempre visible afuera */}
          <div className="space-y-2 pt-3 border-t border-slate-200/70">
            <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
              <span>¿Trabajas mientras estudias?</span>
              <MicroAyuda termino="mincer" placement="bottom" align="left" />
            </span>

            <div
              className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-slate-200/90"
              role="group"
              aria-label="Trabajo durante los estudios"
            >
              {([
                { val: 0 as NivelTrabajoEstudio, label: 'No (0%)' },
                { val: 0.5 as NivelTrabajoEstudio, label: 'Medio tiempo' },
                { val: 1 as NivelTrabajoEstudio, label: 'Tiempo completo' }
              ]).map(op => {
                const activo = nivelTrabajoEstudio === op.val;
                return (
                  <button
                    key={op.val}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => onChangeNivelTrabajoPersonalizado(op.val)}
                    className={`px-1.5 py-2 min-h-[38px] rounded-lg text-[11px] font-bold leading-tight transition-colors cursor-pointer ${
                      activo
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                    }`}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-600 leading-snug tabular-nums">
              {nivelTrabajoEstudio === 0 ? (
                <>
                  Sin ingreso laboral durante {semestresROI} sem: dejas de percibir{' '}
                  <strong className="text-slate-800">{formatoMoneda(costoOportunidadSinTrabajo)}</strong> (base Prepa joven{' '}
                  {formatoMoneda(analisisFinanciero30A.sueldoPrepaCostoOportunidad)}/mes).
                </>
              ) : nivelTrabajoEstudio === 0.5 ? (
                <>
                  Ahorras <strong className="text-emerald-700">{formatoMoneda(ahorroOportunidadTrabajo)}</strong> en costo de
                  oportunidad frente a no trabajar (quedan {formatoMoneda(costoOportunidadNeto)}).
                </>
              ) : (
                <>
                  Ahorras <strong className="text-emerald-700">{formatoMoneda(ahorroOportunidadTrabajo)}</strong> (100% del
                  costo de oportunidad frente a no trabajar).
                </>
              )}
            </p>
          </div>

          {/* Botón secundario discreto + Restablecer justo a la izquierda */}
          <div className="pt-3 border-t border-slate-200/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={gavetaROIAbierta}
                onClick={onToggleGavetaPersonalizar}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-extrabold text-slate-800 bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Ajustar beca, duración y titulación</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform ${gavetaROIAbierta ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                disabled={!hayCambiosROI}
                onClick={onResetROI}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold transition-colors ${
                  hayCambiosROI
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-white cursor-pointer'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restablecer</span>
              </button>
            </div>

            {gavetaROIAbierta && (
              <div className="pt-3 border-t border-slate-200/70 space-y-3.5 text-[11px]">
                <div className="space-y-1.5">
                  <div className="flex justify-between font-bold text-slate-700">
                    <span>Colegiatura o cuota mensual:</span>
                    <span className="text-blue-700 font-black tabular-nums">{formatoMoneda(colegiaturaMensualROI)}/mes</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { label: 'Beca 100%', val: 0 },
                      { label: 'Beca 50%', val: cuotaBeca50 },
                      { label: 'Cuota base', val: cuotaBaseUni }
                    ]).map(chip => {
                      const chipActivo = colegiaturaMensualROI === chip.val;
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          aria-pressed={chipActivo}
                          onClick={() => onChangeColegiaturaPersonalizada(chip.val)}
                          className={`px-2 py-1 min-h-[28px] rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer tabular-nums ${
                            chipActivo
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="min-h-[28px] flex items-center">
                    <input
                      type="range"
                      aria-label="Colegiatura o cuota mensual en pesos"
                      min={0}
                      max={maxSliderColegiatura}
                      step={50}
                      value={colegiaturaMensualROI}
                      onChange={(e) => onChangeColegiaturaPersonalizada(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderColegiatura}%, #CBD5E1 ${pctSliderColegiatura}%, #CBD5E1 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-700 mb-0.5">
                    <span>Duración de la carrera:</span>
                    <span className="text-blue-700 font-black tabular-nums">
                      {semestresROI} sem ({(semestresROI / 2).toFixed(1)} años)
                    </span>
                  </div>
                  <div className="min-h-[28px] flex items-center">
                    <input
                      type="range"
                      aria-label="Duración de la carrera en semestres"
                      min={6}
                      max={14}
                      step={1}
                      value={semestresROI}
                      onChange={(e) => onChangeSemestresPersonalizados(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderSemestres}%, #CBD5E1 ${pctSliderSemestres}%, #CBD5E1 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                  <span className="text-[10.5px] text-slate-500 block">
                    Duración base: {semestresDefaultCarrera} semestres
                  </span>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-700 mb-0.5">
                    <span>Titulación y cédula:</span>
                    <span className="text-blue-700 font-black tabular-nums">{formatoMoneda(costoTitulacionROI)}</span>
                  </div>
                  <div className="min-h-[28px] flex items-center">
                    <input
                      type="range"
                      aria-label="Costo de titulación y cédula profesional"
                      min={0}
                      max={45000}
                      step={500}
                      value={costoTitulacionROI}
                      onChange={(e) => onChangeTitulacionPersonalizada(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctSliderTitulacion}%, #CBD5E1 ${pctSliderTitulacion}%, #CBD5E1 100%)`
                      }}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70 space-y-1.5">
                  <div className="flex justify-between font-bold text-slate-700">
                    <span>Gasto operativo en el cálculo:</span>
                    <span className="text-blue-700 font-black tabular-nums">
                      {modoGastoOculto === 'ninguno' ? '$0 (excluido)' : formatoMoneda(costoOperativoROI)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Incluir o excluir gasto operativo">
                    <button
                      type="button"
                      aria-pressed={modoGastoOculto === 'ninguno'}
                      onClick={() => onChangeModoGastoOculto('ninguno')}
                      className={`px-2 py-1 min-h-[28px] rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer tabular-nums ${
                        modoGastoOculto === 'ninguno'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      Excluir ($0)
                    </button>
                    <button
                      type="button"
                      aria-pressed={modoGastoOculto === 'estandar'}
                      onClick={() => onChangeModoGastoOculto('estandar')}
                      className={`px-2 py-1 min-h-[28px] rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer tabular-nums ${
                        modoGastoOculto === 'estandar'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      {costoOcultoCalc ? 'Estándar' : 'Incluir equipo'}
                    </button>
                    {costoOcultoCalc && (
                      <button
                        type="button"
                        aria-pressed={modoGastoOculto === 'supervivencia'}
                        onClick={() => onChangeModoGastoOculto('supervivencia')}
                        className={`px-2 py-1 min-h-[28px] rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer tabular-nums ${
                          modoGastoOculto === 'supervivencia'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        Supervivencia
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Derecha (7/12): Resultado en tu escenario (limpio, sin bordes excesivos) */}
        <div className="lg:col-span-7 space-y-4 lg:pl-2">
          <span className="text-[11px] font-black uppercase tracking-wide text-slate-500 block">
            Resultado en tu escenario
          </span>

          {/* 2 KPIs protagonistas lado a lado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-100">
            <div title={titleBolsilloHero}>
              <span className="text-xs font-bold text-slate-600 block">
                Recuperación directa de bolsillo
              </span>
              <span
                className={`text-2xl sm:text-3xl font-black block mt-0.5 tabular-nums ${
                  aniosRetornoBolsillo === null ? 'text-rose-700' : 'text-slate-950'
                }`}
              >
                {textoBolsilloHero}
              </span>
              <span className="text-[11px] text-slate-600 block mt-0.5 tabular-nums">
                Cartera directa: <strong className="font-bold text-slate-800">{formatoMoneda(inversionDirectaBolsillo)} MXN</strong>
              </span>
            </div>

            <div className="sm:border-l sm:border-slate-200/80 sm:pl-4" title={titleEconomicoHero}>
              <span className="text-xs font-bold text-slate-600 block">
                Recuperación económica total
              </span>
              <span
                className={`text-2xl sm:text-3xl font-black block mt-0.5 tabular-nums ${
                  aniosRetornoEconomicoMincer === null ? 'text-rose-700' : 'text-slate-950'
                }`}
              >
                {textoEconomicoHero}
              </span>
              <span className="text-[11px] text-slate-600 block mt-0.5 tabular-nums">
                {costoOportunidadNeto > 0 ? (
                  <>
                    Incluye <strong className="font-bold text-slate-800">{formatoMoneda(costoOportunidadNeto)}</strong> en tiempo de estudio
                  </>
                ) : (
                  'Sin costo de oportunidad (tiempo completo)'
                )}
              </span>
            </div>
          </div>

          {/* Línea meta limpia sin recuadro */}
          <p className="text-xs text-slate-600 font-medium leading-relaxed tabular-nums">
            {lineaMetaEscenario}
          </p>

          {/* Barra integrada de composición */}
          <BarraComposicionInversionROI
            costoColegiatura={costoColegiaturaTotal}
            costoTitulacion={costoTitulacionROI}
            costoOperativo={costoOperativoROI}
            esSupervivencia={modoGastoOculto === 'supervivencia'}
            esExcluido={modoGastoOculto === 'ninguno'}
          />

          {/* Franja de Balance a 10 años (unificada con curva real de edad) */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="text-xs font-bold text-slate-700 block">
                Balance de bolsillo a 10 años
              </span>
              <strong
                className={`text-lg font-black block mt-0.5 tabular-nums ${
                  gananciaNeta10Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {gananciaNeta10Anios >= 0 ? `+${formatoMoneda(gananciaNeta10Anios)}` : formatoMoneda(gananciaNeta10Anios)}
              </strong>
              <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug tabular-nums">
                Ingreso extra 10a ({analisisFinanciero30A.ingresoExtra10Anios >= 0 ? `+${formatoMonedaCorta(analisisFinanciero30A.ingresoExtra10Anios)}` : formatoMonedaCorta(analisisFinanciero30A.ingresoExtra10Anios)}) menos inversión directa.
              </span>
            </div>

            <div className="sm:border-l sm:border-slate-200/80 sm:pl-4">
              <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                <span>Balance económico con tiempo de estudio</span>
                <MicroAyuda termino="mincer" placement="top" />
              </span>
              <strong
                className={`text-lg font-black block mt-0.5 tabular-nums ${
                  gananciaNeta10AniosMincer >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {gananciaNeta10AniosMincer >= 0 ? `+${formatoMoneda(gananciaNeta10AniosMincer)}` : formatoMoneda(gananciaNeta10AniosMincer)}
              </strong>
              <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug">
                Suma cartera directa y sueldos de Prepa joven no percibidos en los 10 primeros años.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ZONA 3: ACORDEÓN SUMMARY-FIRST A 12 COLUMNAS (TRAYECTORIA 30 AÑOS VS. CETES) */}
      <div className="no-print pt-4 border-t border-slate-100">
        <button
          type="button"
          data-toggle-zona30a="true"
          aria-expanded={zona30AniosAbierta}
          onClick={onToggleZona30Anios}
          className="w-full px-3.5 sm:px-4 py-3 min-h-[44px] rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100/90 flex flex-wrap items-center justify-between gap-2.5 text-left transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-slate-900">
            <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Trayectoria a 30 años y valoración vs. CETES</span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 tabular-nums">
            <span
              className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${
                analisisFinanciero30A.vpn30Anios >= 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              VPN 30a {formatoVpnCorto(analisisFinanciero30A.vpn30Anios)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${
                analisisFinanciero30A.tirAnualPct !== null && analisisFinanciero30A.tirAnualPct >= tasaDescuentoRealPct
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              TIR real {analisisFinanciero30A.tirAnualPct !== null ? `${analisisFinanciero30A.tirAnualPct.toFixed(1)}%` : 'Neg.'}
            </span>
            <span className="px-2 py-0.5 rounded-md border bg-white text-slate-800 border-slate-200 text-[11px] font-extrabold">
              Equilibrio {textoEquilibrioPill}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-black text-blue-700 pl-1 whitespace-nowrap">
              <span>{zona30AniosAbierta ? 'Ocultar curva' : 'Ver curva'}</span>
              <ChevronDown
                className={`w-4 h-4 text-blue-700 shrink-0 transition-transform ${zona30AniosAbierta ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </span>
          </div>
        </button>

        {zona30AniosAbierta && (
          <div className="mt-3 p-4 sm:p-5 rounded-xl border border-slate-200/80 space-y-4 bg-slate-50/50">
            {/* Barra equilibrada de tasa real con 3 presets + slider expansivo */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 pb-3.5 border-b border-slate-200/70">
              <span className="text-xs font-extrabold text-slate-800 shrink-0">
                Tasa real anual:
              </span>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0" role="group" aria-label="Presets de tasa real anual">
                {PRESETS_TASA_CETES.map(preset => {
                  const activo = Math.abs(tasaDescuentoRealPct - preset.val) < 0.05;
                  return (
                    <button
                      key={preset.val}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => onChangeTasaDescuentoRealPct(preset.val)}
                      className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tabular-nums ${
                        activo
                          ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 flex-1 min-w-[180px]">
                <input
                  type="range"
                  aria-label="Tasa real de descuento anual"
                  min={2.0}
                  max={8.0}
                  step={0.5}
                  value={tasaDescuentoRealPct}
                  onChange={(e) => onChangeTasaDescuentoRealPct(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #2563EB 0%, #2563EB ${pctTasaDescuento}%, #CBD5E1 ${pctTasaDescuento}%, #CBD5E1 100%)`
                  }}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
                />
                <span className="text-xs font-black text-blue-700 w-11 text-right tabular-nums shrink-0">
                  {tasaDescuentoRealPct.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Tira de 3 KPIs financieros en 1 solo bloque dividido */}
            <div className="bg-white rounded-xl border border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              <div className="p-3.5 min-w-0">
                <span className="text-[11px] text-slate-600 font-bold inline-flex items-center gap-1">
                  <span>VPN a 30 años</span>
                  <MicroAyuda termino="vpn" />
                </span>
                <strong
                  className={`text-base font-black block mt-0.5 tabular-nums ${
                    analisisFinanciero30A.vpn30Anios >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {analisisFinanciero30A.vpn30Anios >= 0
                    ? `+${formatoMoneda(analisisFinanciero30A.vpn30Anios)}`
                    : formatoMoneda(analisisFinanciero30A.vpn30Anios)}
                </strong>
              </div>

              <div className="p-3.5 min-w-0">
                <span className="text-[11px] text-slate-600 font-bold inline-flex items-center gap-1">
                  <span>TIR real anual</span>
                  <MicroAyuda termino="tir" />
                </span>
                <strong
                  className={`text-base font-black block mt-0.5 tabular-nums ${
                    analisisFinanciero30A.tirAnualPct !== null && analisisFinanciero30A.tirAnualPct >= tasaDescuentoRealPct
                      ? 'text-emerald-700'
                      : analisisFinanciero30A.tirAnualPct !== null && analisisFinanciero30A.tirAnualPct >= 0
                        ? 'text-amber-700'
                        : 'text-rose-700'
                  }`}
                >
                  {analisisFinanciero30A.tirAnualPct !== null ? `${analisisFinanciero30A.tirAnualPct.toFixed(1)}%` : 'Negativa'}
                </strong>
              </div>

              <div className="p-3.5 min-w-0">
                <span className="text-[11px] text-slate-600 font-bold block">
                  Recuperación ajustada
                </span>
                <strong
                  className={`text-base font-black block mt-0.5 tabular-nums ${
                    analisisFinanciero30A.paybackDescontado === null ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {textoPaybackAjustado}
                </strong>
              </div>
            </div>

            {/* 3 etapas salariales en 3 columnas horizontales justo encima de la gráfica */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  etapa: 'Años 1–5 · Joven (22–29)',
                  sueldo: analisisFinanciero30A.sueldoCarreraJovenUsado,
                  prepa: analisisFinanciero30A.sueldoPrepaJovenUsado,
                  bono: analisisFinanciero30A.bonoMensualJoven
                },
                {
                  etapa: 'Años 6–15 · Consolidado (30–40)',
                  sueldo: analisisFinanciero30A.sueldoCarreraConsolidadoUsado,
                  prepa: analisisFinanciero30A.sueldoPrepaConsolidadoUsado,
                  bono: analisisFinanciero30A.bonoMensualConsolidado
                },
                {
                  etapa: 'Años 16–30 · Senior (41+)',
                  sueldo: analisisFinanciero30A.sueldoCarreraSeniorUsado,
                  prepa: analisisFinanciero30A.sueldoPrepaConsolidadoUsado,
                  bono: analisisFinanciero30A.bonoMensualSenior
                }
              ].map(tramo => (
                <div
                  key={tramo.etapa}
                  className="bg-white/90 px-3 py-2.5 rounded-xl border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] font-extrabold text-slate-800 block leading-snug">
                      {tramo.etapa}
                    </span>
                    <span className="text-[11px] text-slate-600 block tabular-nums">
                      {formatoMoneda(tramo.sueldo)} vs. {formatoMonedaCorta(tramo.prepa)} Prepa
                    </span>
                  </div>
                  <strong
                    className={`text-xs font-black tabular-nums shrink-0 ${
                      tramo.bono >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {tramo.bono >= 0 ? `+${formatoMoneda(tramo.bono)}` : formatoMoneda(tramo.bono)}/mes
                  </strong>
                </div>
              ))}
            </div>

            {/* Gráfica 30 años a ancho completo */}
            <CurvaFlujoRoi30Anios
              serie={analisisFinanciero30A.serieFlujoAcumulado}
              paybackDescontado={analisisFinanciero30A.paybackDescontado}
              vpn30Anios={analisisFinanciero30A.vpn30Anios}
              tasaDescuentoPct={tasaDescuentoRealPct}
            />

            <p className="text-[11px] text-slate-600 leading-snug">
              Descuenta flujos de 30 años tras el egreso ajustados por ocupación ({(100 - desempleoSeguro).toFixed(1)}%) y toma como costo de oportunidad el salario de preparatoria joven ({formatoMoneda(analisisFinanciero30A.sueldoPrepaCostoOportunidad)}/mes) durante {semestresROI} semestres.
              {!analisisFinanciero30A.usaCurvaEdadReal && ' Esta celda no tiene muestra por edad; se aplica el bono salarial consolidado en las tres etapas.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
