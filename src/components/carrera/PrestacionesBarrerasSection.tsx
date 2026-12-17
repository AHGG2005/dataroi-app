"use client";

import React, { useState } from 'react';
import { Award, Scale, Home, Clock } from 'lucide-react';
import type { BenchmarkSateliteItem, RangosDinamicosSatelites } from '@/lib/dataroiServerData';
import type { ModoGeneroEstricto } from '@/components/GraficaPredictiva';
import MicroAyuda from '@/components/MicroAyuda';
import RielesBarrerasChart from '@/components/charts/RielesBarrerasChart';
import CuadranteMeritocraciaSvg from '@/components/charts/CuadranteMeritocraciaSvg';
import type { ContextoFichaCarrera, ModoReferenciaPrestaciones } from '@/lib/carreraDiagnostico';

function MarcadorMediaVectorial({
  leftPct,
  titulo,
  altura = 24,
  colorHex = '#0F172A'
}: {
  leftPct: number;
  titulo: string;
  altura?: number;
  colorHex?: string;
}) {
  return (
    <div
      title={titulo}
      className="absolute -top-2 z-10 -translate-x-1/2 pointer-events-none flex items-center justify-center"
      style={{ left: `${Math.max(0, Math.min(99, leftPct))}%` }}
    >
      <svg
        width="10"
        height={altura}
        viewBox={`0 0 10 ${altura}`}
        className="overflow-visible block"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        <polygon points="5,0 9.5,4.5 5,9 0.5,4.5" fill={colorHex} />
        <rect x="4" y="5" width="2" height={altura - 5} rx="1" fill={colorHex} />
      </svg>
    </div>
  );
}

interface PrestacionesBarrerasSectionProps {
  ctx: ContextoFichaCarrera;
  benchContextual: BenchmarkSateliteItem;
  benchNacionalFijo: BenchmarkSateliteItem;
  rangosDinamicosSatelites: RangosDinamicosSatelites;
  modoGenero: ModoGeneroEstricto;
  nubeMovilidad?: Array<[number, number]>;
}

export default function PrestacionesBarrerasSection({
  ctx,
  benchContextual,
  benchNacionalFijo,
  rangosDinamicosSatelites,
  modoGenero,
  nubeMovilidad = []
}: PrestacionesBarrerasSectionProps) {
  const {
    satPrepaActivo,
    regionCortoUI,
    etiquetaGeneroActual,
    listaPrestaciones,
    social,
    esVistaRegional,
    pPluriempleo,
    pDesarraigo,
    hrsHogarActiva,
    pHomeOffice,
    pMedioTiempo
  } = ctx;

  const [refPrestaciones, setRefPrestaciones] = useState<ModoReferenciaPrestaciones>('licenciatura');
  const comparandoContraPrepa = refPrestaciones === 'preparatoria' && Boolean(satPrepaActivo);

  const refEtiquetaGlobal = comparandoContraPrepa ? 'Prepa' : 'media';
  const colorDiamanteRef = comparandoContraPrepa ? '#B45309' : '#0F172A';

  const refHomeOffice =
    comparandoContraPrepa && satPrepaActivo
      ? satPrepaActivo.pct_home_office
      : benchContextual.pct_home_office;
  const diffHomeOfficeActivo = Number((pHomeOffice - refHomeOffice).toFixed(1));

  const refMedioTiempo =
    comparandoContraPrepa && satPrepaActivo
      ? satPrepaActivo.pct_medio_tiempo
      : benchContextual.pct_medio_tiempo;
  const diffMedioTiempoActivo = Number((pMedioTiempo - refMedioTiempo).toFixed(1));

  const colorBarraHomeOffice =
    diffHomeOfficeActivo >= 1.0
      ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
      : diffHomeOfficeActivo <= -1.0
        ? 'bg-gradient-to-r from-amber-500 to-orange-400'
        : 'bg-gradient-to-r from-blue-600 to-indigo-500';

  const badgeHomeOfficeClass =
    diffHomeOfficeActivo >= 1.0
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
      : diffHomeOfficeActivo <= -1.0
        ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
        : 'bg-slate-100 text-slate-600';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Tarjeta izquierda: Prestaciones y modalidad laboral */}
      <div
        data-col-prestaciones="left"
        className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col gap-5"
      >
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Prestaciones y modalidad laboral</span>
              </h3>

              {satPrepaActivo && (
                <div className="no-print inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    aria-pressed={!comparandoContraPrepa}
                    onClick={() => setRefPrestaciones('licenciatura')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors active:scale-95 cursor-pointer ${
                      !comparandoContraPrepa ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    vs. Media lic.
                  </button>
                  <button
                    type="button"
                    aria-pressed={comparandoContraPrepa}
                    onClick={() => setRefPrestaciones('preparatoria')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors active:scale-95 cursor-pointer ${
                      comparandoContraPrepa ? 'bg-amber-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    vs. Solo Prepa
                  </button>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-600 mb-5">
              {comparandoContraPrepa
                ? <>Contraste directo de prestaciones y modalidad frente a <strong>solo preparatoria</strong> en {regionCortoUI} ({etiquetaGeneroActual}). La marca ámbar indica la cobertura sin título universitario.</>
                : <>Medido entre trabajadores asalariados. Las barras <strong className="text-emerald-700">esmeralda</strong> superan a la media regional, las <strong className="text-blue-600">azules</strong> están en rango promedio y las <strong className="text-amber-700">ámbar</strong> presentan rezago frente a la marca negra.</>}
            </p>

            <div className="space-y-4">
              {listaPrestaciones.map((item, idx) => {
                const refVal = comparandoContraPrepa && item.prepaVal !== null ? item.prepaVal : item.mediaCtx;
                const diff = Number((item.valor - refVal).toFixed(1));

                const colorBarraPrestacion =
                  diff >= 2.0
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
                    : diff <= -2.0
                      ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                      : 'bg-gradient-to-r from-blue-600 to-indigo-500';

                const badgeDiffClass =
                  diff >= 2.0
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : diff <= -2.0
                      ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                      : 'bg-slate-100 text-slate-600';

                return (
                  <div key={idx} className="group">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1.5">
                      <span className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors inline-flex items-center gap-1.5">
                        <span>{item.nombre}</span>
                        {item.nombre.includes('(SGMM)') && <MicroAyuda termino="sgmm" />}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span className={`text-[10.5px] sm:text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${badgeDiffClass}`}>
                          {diff >= 0 ? `+${diff.toFixed(1)}%` : `${diff.toFixed(1)}%`} vs. {refEtiquetaGlobal} ({refVal.toFixed(1)}%)
                        </span>
                        <span className="text-sm font-black text-slate-900 min-w-[3rem] text-right">
                          {item.valor.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-100 h-3.5 rounded-full relative overflow-visible border border-slate-200/60">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${colorBarraPrestacion}`}
                        style={{ width: `${Math.max(2, Math.min(100, item.valor))}%` }}
                      />
                      <MarcadorMediaVectorial
                        leftPct={refVal}
                        colorHex={colorDiamanteRef}
                        titulo={
                          comparandoContraPrepa
                            ? `Solo preparatoria (${regionCortoUI}): ${refVal.toFixed(1)}%`
                            : `Promedio dinámico de licenciaturas (${regionCortoUI}): ${refVal.toFixed(1)}%`
                        }
                        altura={24}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] font-bold text-slate-500 pt-2 mt-1">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Modalidad y jornada conectadas al toggle vs. Media lic. / vs. Solo Prepa */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <span className="text-xs font-black text-slate-800 block">
              {comparandoContraPrepa
                ? 'Modalidad y jornada frente a solo preparatoria'
                : 'Modalidad y jornada frente a la media de licenciaturas'}
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                      <Home className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                      <span>Trabajo desde casa</span>
                    </span>
                    <span className="text-sm font-black text-slate-900 tabular-nums shrink-0">{pHomeOffice.toFixed(1)}%</span>
                  </div>
                  <div className="mb-1.5">
                    <span className={`inline-block text-[10.5px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap tabular-nums ${badgeHomeOfficeClass}`}>
                      {diffHomeOfficeActivo >= 0 ? `+${diffHomeOfficeActivo.toFixed(1)}%` : `${diffHomeOfficeActivo.toFixed(1)}%`} vs. {refEtiquetaGlobal} ({refHomeOffice.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full relative overflow-visible my-2 border border-slate-200/60">
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${colorBarraHomeOffice}`}
                      style={{ width: `${Math.max(2, Math.min(100, (pHomeOffice / rangosDinamicosSatelites.homeOfficeMax) * 100))}%` }}
                    />
                    <MarcadorMediaVectorial
                      leftPct={Math.min(98, (refHomeOffice / rangosDinamicosSatelites.homeOfficeMax) * 100)}
                      colorHex={colorDiamanteRef}
                      titulo={
                        comparandoContraPrepa
                          ? `Solo preparatoria (${regionCortoUI}): ${refHomeOffice.toFixed(1)}%`
                          : `Promedio dinámico de licenciaturas (${regionCortoUI}): ${refHomeOffice.toFixed(1)}%`
                      }
                      altura={20}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                    <span className={comparandoContraPrepa ? 'font-bold text-amber-800' : ''}>
                      {satPrepaActivo ? `Prepa: ${satPrepaActivo.pct_home_office.toFixed(1)}%` : '0%'}
                    </span>
                    <span className={!comparandoContraPrepa ? 'font-bold text-slate-800' : ''}>
                      Media lic.: {benchContextual.pct_home_office.toFixed(1)}%
                    </span>
                    <span>{rangosDinamicosSatelites.homeOfficeMax}%</span>
                  </div>
                </div>
                <span className="block text-[11px] text-slate-600 mt-1.5 leading-snug">
                  Observado en domicilio; no incluye esquemas híbridos corporativos.
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                      <span>Medio tiempo {'(<30 h)'}</span>
                    </span>
                    <span className="text-sm font-black text-slate-900 tabular-nums shrink-0">{pMedioTiempo.toFixed(1)}%</span>
                  </div>
                  <div className="mb-1.5">
                    <span className="inline-block text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/70 whitespace-nowrap tabular-nums">
                      {diffMedioTiempoActivo >= 0 ? `+${diffMedioTiempoActivo.toFixed(1)}%` : `${diffMedioTiempoActivo.toFixed(1)}%`} vs. {refEtiquetaGlobal} ({refMedioTiempo.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full relative overflow-visible my-2 border border-slate-200/60">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-slate-700 to-slate-500 transition-[width] duration-500"
                      style={{ width: `${Math.max(2, Math.min(100, (pMedioTiempo / rangosDinamicosSatelites.medioTiempoMax) * 100))}%` }}
                    />
                    <MarcadorMediaVectorial
                      leftPct={Math.min(98, (refMedioTiempo / rangosDinamicosSatelites.medioTiempoMax) * 100)}
                      colorHex={colorDiamanteRef}
                      titulo={
                        comparandoContraPrepa
                          ? `Solo preparatoria (${regionCortoUI}): ${refMedioTiempo.toFixed(1)}%`
                          : `Promedio dinámico de licenciaturas (${regionCortoUI}): ${refMedioTiempo.toFixed(1)}%`
                      }
                      altura={20}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                    <span className={comparandoContraPrepa ? 'font-bold text-amber-800' : ''}>
                      {satPrepaActivo ? `Prepa: ${satPrepaActivo.pct_medio_tiempo.toFixed(1)}%` : '0%'}
                    </span>
                    <span className={!comparandoContraPrepa ? 'font-bold text-slate-800' : ''}>
                      Media lic.: {benchContextual.pct_medio_tiempo.toFixed(1)}%
                    </span>
                    <span>{rangosDinamicosSatelites.medioTiempoMax}%</span>
                  </div>
                </div>
                <span className="block text-[11px] text-slate-600 mt-1.5 leading-snug">
                  Dato informativo neutro: puede reflejar flexibilidad o jornadas parciales.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="flex items-center gap-1.5 font-semibold text-slate-600">
            <svg width="10" height="14" viewBox="0 0 10 14" shapeRendering="geometricPrecision" aria-hidden="true">
              <polygon points="5,0 9,4 5,8 1,4" fill={colorDiamanteRef} />
              <rect x="4" y="4" width="2" height="10" rx="1" fill={colorDiamanteRef} />
            </svg>
            {comparandoContraPrepa
              ? `Marca ámbar con diamante = Solo preparatoria (${regionCortoUI})`
              : `Marca negra con diamante = Promedio dinámico de licenciaturas (${regionCortoUI})`}
          </span>
          <span>Fuente: Microdatos ENOE INEGI</span>
        </div>
      </div>

      {/* Tarjeta derecha: Cuadrante 50/50 + 2 chips KPI + 3 rieles independientes */}
      <div
        data-col-prestaciones="right"
        className="lg:col-span-6 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-6 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between gap-4"
      >
        <div className="space-y-4">
          <div>
            <h3 className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Apertura laboral y contactos</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Posición frente al promedio de licenciaturas en {regionCortoUI} y 3 barreras cotidianas independientes.
            </p>
          </div>

          <CuadranteMeritocraciaSvg
            estrato={social.estrato}
            mediaEstrato={benchContextual.indice_privilegio}
            tolEst={social.tolEst}
            nepotismo={social.nepotismo}
            mediaNepotismo={benchContextual.pct_nepotismo}
            tolNep={social.tolNep}
            cuadranteNombre={social.cuadrante.nombre}
            cuadranteDesc={social.cuadrante.desc}
            cuadranteBadgeClass={social.cuadrante.badge}
            scoreMovilidad={social.scoreMovilidad}
            regionCorto={regionCortoUI}
            nubeMovilidad={nubeMovilidad}
          />

          <div className="pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
              <span className="text-xs font-black text-slate-800">
                Otras barreras y cargas de rutina
              </span>
              <span className="text-[11px] text-slate-600">
                Izquierda de la marca = menor carga
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              <RielesBarrerasChart
                titulo="Segundo empleo simultáneo"
                subtitulo="Dos o más trabajos a la vez"
                ayudaTermino="pluriempleo"
                valor={pPluriempleo}
                mediaContextual={benchContextual.pct_pluriempleo}
                mediaNacional={benchNacionalFijo.pct_pluriempleo}
                esVistaRegional={esVistaRegional}
                minEscala={rangosDinamicosSatelites.pluriempleo.min}
                maxEscala={rangosDinamicosSatelites.pluriempleo.max}
                unidad="%"
              />

              <RielesBarrerasChart
                titulo="Cambio de estado para trabajar"
                subtitulo="Migración laboral fuera de tu entidad"
                ayudaTermino="desarraigo"
                valor={pDesarraigo}
                mediaContextual={benchContextual.pct_desarraigo}
                mediaNacional={benchNacionalFijo.pct_desarraigo}
                esVistaRegional={esVistaRegional}
                minEscala={rangosDinamicosSatelites.desarraigo.min}
                maxEscala={rangosDinamicosSatelites.desarraigo.max}
                unidad="%"
              />

              <RielesBarrerasChart
                titulo="Trabajo doméstico no remunerado"
                subtitulo={modoGenero === 'total' ? 'Doble jornada (estandarizado H/M)' : 'Doble jornada en el hogar'}
                valor={hrsHogarActiva}
                mediaContextual={benchContextual.hrs_hogar}
                mediaNacional={benchNacionalFijo.hrs_hogar}
                esVistaRegional={esVistaRegional}
                minEscala={rangosDinamicosSatelites.hrsHogar.min}
                maxEscala={rangosDinamicosSatelites.hrsHogar.max}
                unidad=" hrs"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
