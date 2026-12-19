"use client";

import React, { useMemo, useState } from 'react';
import { Cpu } from 'lucide-react';
import {
  FECHA_REVISION_IA,
  type CostoOcultoCarreraRow
} from '@/lib/dataroiEngine';
import {
  calcularPosicionesBeeswarm,
  normalizarTipoExposicionIA,
  type RiesgoIaDistribucionItem,
  type RiesgoIaNacionalStats
} from '@/lib/riesgoIaBeeswarm';
import MicroAyuda from '@/components/MicroAyuda';
import {
  describirTipoExposicionIA,
  splitParrafos,
  type ContextoFichaCarrera
} from '@/lib/carreraDiagnostico';

interface RiesgoIaSectionProps {
  cve_carrera: string;
  ctx: ContextoFichaCarrera;
  costoOculto: CostoOcultoCarreraRow | null;
  riesgoIaNacionalStats?: RiesgoIaNacionalStats;
}

const TICKS_EJE = [0, 20, 40, 60, 80, 100] as const;

function truncarPorPalabra(texto: string, maxLen: number): string {
  const limpio = String(texto || '').trim();
  if (limpio.length <= maxLen) return limpio;
  const palabras = limpio.split(/\s+/);
  let acc = '';
  for (const pal of palabras) {
    const sig = acc ? `${acc} ${pal}` : pal;
    if (sig.length > maxLen - 1) break;
    acc = sig;
  }
  if (!acc) return `${palabras[0].slice(0, maxLen - 1)}…`;
  acc = acc.replace(/\s+(?:y|e|o|u|de|del|la|las|el|los|en|con|para|por|a)$/i, '');
  acc = acc.replace(/[,;:\-–]+$/, '').trim();
  return `${acc}…`;
}

function colorNeutroRegimen(tipo: RiesgoIaDistribucionItem['tipo']): {
  fill: string;
  stroke: string;
} {
  if (tipo === 'resiliente') {
    return { fill: '#6EE7B7', stroke: '#059669' };
  }
  if (tipo === 'automatizacion') {
    return { fill: '#FDA4AF', stroke: '#E11D48' };
  }
  return { fill: '#CBD5E1', stroke: '#64748B' };
}

function BeeswarmRiesgoIaSvg({
  variant,
  items,
  cveActiva,
  nombreActivo,
  riesgoActivo,
  colorActivoHex,
  mediaNacional,
  conteoRegimenes
}: {
  variant: 'desktop' | 'mobile';
  items: RiesgoIaDistribucionItem[];
  cveActiva: string;
  nombreActivo: string;
  riesgoActivo: number;
  colorActivoHex: string;
  mediaNacional: number;
  conteoRegimenes: { presencial: number; asistida: number; automatizacion: number };
}) {
  const [hoverCve, setHoverCve] = useState<string | null>(null);

  const esMovil = variant === 'mobile';
  const W = esMovil ? 320 : 1120;
  const H = esMovil ? 166 : 162;
  const plotLeft = esMovil ? 14 : 28;
  const plotRight = W - plotLeft;
  const plotW = plotRight - plotLeft;

  const toX = (val: number) =>
    plotLeft + (Math.max(0, Math.min(100, val)) / 100) * plotW;

  const posiciones = useMemo(
    () =>
      calcularPosicionesBeeswarm(items, cveActiva, {
        plotLeft,
        plotRight,
        centerY: 84,
        minY: 50,
        maxY: 118,
        radius: esMovil ? 3.4 : 4.3,
        activeRadius: esMovil ? 5.6 : 6.6,
        gap: esMovil ? 1.1 : 1.6
      }),
    [items, cveActiva, plotLeft, plotRight, esMovil]
  );

  const puntoActivo =
    posiciones.find(p => p.cve === cveActiva) || {
      cve: cveActiva,
      nombre: nombreActivo,
      riesgo: riesgoActivo,
      tipo: normalizarTipoExposicionIA(null, riesgoActivo),
      cx: toX(riesgoActivo),
      cy: 84,
      r: esMovil ? 5.6 : 6.6,
      esActiva: true
    };

  const puntosNoActivos = posiciones.filter(p => p.cve !== cveActiva);
  const puntoHover =
    hoverCve && hoverCve !== cveActiva
      ? posiciones.find(p => p.cve === hoverCve) || null
      : null;

  const mediaClamped = Math.max(0, Math.min(100, mediaNacional));
  const mediaEntero = Math.round(mediaClamped);
  const avgX = toX(mediaClamped);

  const xSplit1 = toX(20.5);
  const xSplit2 = toX(60.5);

  // Carril superior exclusivo para el pill activo (y = 22..44)
  const labelActivo = `${truncarPorPalabra(nombreActivo, esMovil ? 19 : 30)} · ${riesgoActivo}/100`;
  const charWActivo = esMovil ? 5.15 : 5.95;
  const pillH = esMovil ? 19 : 21;
  const pillW = Math.min(W - 8, Math.max(esMovil ? 88 : 112, Math.round(labelActivo.length * charWActivo + 18)));
  const pillX = Math.max(4, Math.min(W - pillW - 4, puntoActivo.cx - pillW / 2));
  const pillY = 23;
  const pillCx = pillX + pillW / 2;
  const leaderAnchorX = Math.max(pillX + 10, Math.min(pillX + pillW - 10, puntoActivo.cx));

  // Carril inferior exclusivo para Prom. nacional (y = 140..158)
  const textoPromedio = `Prom. nacional (${mediaEntero})`;
  const charWProm = esMovil ? 4.95 : 5.45;
  const avgLabelW = Math.round(textoPromedio.length * charWProm + 10);
  const avgLabelCx = Math.max(avgLabelW / 2 + 4, Math.min(W - avgLabelW / 2 - 4, avgX));

  const formatCarreras = (n: number) => (n === 1 ? '1 carrera' : `${n} carreras`);

  // Tooltip de hover/foco (otros puntos)
  const tooltipHover = (() => {
    if (!puntoHover) return null;
    const texto = `${truncarPorPalabra(puntoHover.nombre, esMovil ? 22 : 36)} · ${puntoHover.riesgo}/100`;
    const ttH = 21;
    const ttW = Math.min(W - 8, Math.max(96, Math.round(texto.length * (esMovil ? 5.0 : 5.7) + 16)));
    const ttX = Math.max(4, Math.min(W - ttW - 4, puntoHover.cx - ttW / 2));
    const preferTop = puntoHover.cy > 88;
    const ttY = preferTop
      ? Math.max(4, puntoHover.cy - puntoHover.r - ttH - 6)
      : Math.min(H - ttH - 4, puntoHover.cy + puntoHover.r + 6);
    return { texto, ttX, ttY, ttW, ttH, ttCx: ttX + ttW / 2 };
  })();

  const tituloZona1 = esMovil
    ? `Campo (${conteoRegimenes.presencial})`
    : `Presencial o de campo · ${formatCarreras(conteoRegimenes.presencial)}`;
  const tituloZona2 = esMovil
    ? `Asistida (${conteoRegimenes.asistida})`
    : `Asistida por IA · ${formatCarreras(conteoRegimenes.asistida)}`;
  const tituloZona3 = esMovil
    ? `Alta auto. (${conteoRegimenes.automatizacion})`
    : `Alta automatización · ${formatCarreras(conteoRegimenes.automatizacion)}`;

  return (
    <svg
      data-beeswarm-variant={variant}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Distribución nacional de riesgo frente a IA entre ${items.length} carreras certificadas. ${nombreActivo} tiene ${riesgoActivo} de 100. Promedio nacional ${mediaEntero} de 100.`}
      className="w-full h-auto block select-none overflow-visible"
    >
      {/* 3 bandas sutiles de régimen real (0–20, 21–60, 61–100) */}
      <rect x={plotLeft} y={20} width={xSplit1 - plotLeft} height={102} rx={4} fill="#ECFDF5" fillOpacity={0.62} />
      <rect x={xSplit1} y={20} width={xSplit2 - xSplit1} height={102} fill="#FFFBEB" fillOpacity={0.55} />
      <rect x={xSplit2} y={20} width={plotRight - xSplit2} height={102} rx={4} fill="#FFF1F2" fillOpacity={0.60} />

      <line x1={xSplit1} y1={20} x2={xSplit1} y2={122} stroke="#A7F3D0" strokeWidth={1} />
      <line x1={xSplit2} y1={20} x2={xSplit2} y2={122} stroke="#FECDD3" strokeWidth={1} />

      {/* Encabezados discretos de los 3 regímenes */}
      <text
        x={(plotLeft + xSplit1) / 2}
        y={14}
        textAnchor="middle"
        fontSize={esMovil ? 8.3 : 10}
        fontWeight="700"
        fill="#047857"
      >
        {tituloZona1}
      </text>
      <text
        x={(xSplit1 + xSplit2) / 2}
        y={14}
        textAnchor="middle"
        fontSize={esMovil ? 8.3 : 10}
        fontWeight="700"
        fill="#92400E"
      >
        {tituloZona2}
      </text>
      <text
        x={(xSplit2 + plotRight) / 2}
        y={14}
        textAnchor="middle"
        fontSize={esMovil ? 8.3 : 10}
        fontWeight="700"
        fill="#9F1239"
      >
        {tituloZona3}
      </text>

      {/* Línea guía vertical punteada del promedio nacional (etiqueta abajo) */}
      <line
        x1={avgX}
        y1={20}
        x2={avgX}
        y2={140}
        stroke="#475569"
        strokeWidth={1.3}
        strokeDasharray="3.5 3"
        pointerEvents="none"
      />

      {/* Eje base horizontal y marcas 0..100 */}
      <line x1={plotLeft} y1={122} x2={plotRight} y2={122} stroke="#CBD5E1" strokeWidth={1.1} />
      {TICKS_EJE.map(t => {
        const tx = toX(t);
        return (
          <g key={t} pointerEvents="none">
            <line x1={tx} y1={122} x2={tx} y2={126} stroke="#94A3B8" strokeWidth={1} />
            <text
              x={tx}
              y={135}
              textAnchor={t === 0 ? 'start' : t === 100 ? 'end' : 'middle'}
              fontSize={esMovil ? 8.5 : 10}
              fontWeight="700"
              fill="#64748B"
            >
              {t}
            </text>
          </g>
        );
      })}

      {/* Carril inferior exclusivo: etiqueta Prom. nacional */}
      <g data-beeswarm-avg-label="true" pointerEvents="none">
        <rect
          x={avgLabelCx - avgLabelW / 2}
          y={141}
          width={avgLabelW}
          height={17}
          rx={5}
          fill="#FFFFFF"
          fillOpacity={0.95}
          stroke="#CBD5E1"
          strokeWidth={0.9}
        />
        <text
          x={avgLabelCx}
          y={152.5}
          textAnchor="middle"
          fontSize={esMovil ? 8.5 : 10}
          fontWeight="800"
          fill="#334155"
        >
          {textoPromedio}
        </text>
      </g>

      {/* Puntos neutros de las demás carreras certificadas */}
      {puntosNoActivos.map(pt => {
        const colores = colorNeutroRegimen(pt.tipo);
        const esHover = hoverCve === pt.cve;
        return (
          <g
            key={pt.cve}
            data-beeswarm-dot={pt.cve}
            role="button"
            tabIndex={0}
            aria-label={`${pt.nombre}: ${pt.riesgo} de 100`}
            onMouseEnter={() => setHoverCve(pt.cve)}
            onMouseLeave={() => setHoverCve(prev => (prev === pt.cve ? null : prev))}
            onFocus={() => setHoverCve(pt.cve)}
            onBlur={() => setHoverCve(prev => (prev === pt.cve ? null : prev))}
            onClick={() => setHoverCve(prev => (prev === pt.cve ? null : pt.cve))}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                setHoverCve(null);
                (e.currentTarget as unknown as SVGGElement).blur?.();
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            {esHover && (
              <circle cx={pt.cx} cy={pt.cy} r={pt.r + 3.2} fill={colores.stroke} fillOpacity={0.22} />
            )}
            <circle
              cx={pt.cx}
              cy={pt.cy}
              r={esHover ? pt.r + 1.0 : pt.r}
              fill={esHover ? colores.stroke : colores.fill}
              fillOpacity={esHover ? 0.95 : 0.72}
              stroke={esHover ? '#0F172A' : colores.stroke}
              strokeWidth={esHover ? 1.4 : 0.9}
            />
          </g>
        );
      })}

      {/* Línea guía corta + callout pill superior de la carrera activa */}
      <line
        x1={leaderAnchorX}
        y1={pillY + pillH}
        x2={puntoActivo.cx}
        y2={puntoActivo.cy - puntoActivo.r - 2.5}
        stroke={colorActivoHex}
        strokeWidth={1.6}
        strokeLinecap="round"
        pointerEvents="none"
      />
      <g data-beeswarm-active-pill={cveActiva} pointerEvents="none">
        <rect
          x={pillX}
          y={pillY}
          width={pillW}
          height={pillH}
          rx={pillH / 2}
          fill="#FFFFFF"
          stroke={colorActivoHex}
          strokeWidth={1.6}
        />
        <text
          x={pillCx}
          y={pillY + (esMovil ? 13 : 14)}
          textAnchor="middle"
          fontSize={esMovil ? 8.8 : 10.4}
          fontWeight="800"
          fill="#0F172A"
        >
          {labelActivo}
        </text>
      </g>

      {/* Carrera activa resaltada encima del enjambre */}
      <g data-beeswarm-active-dot={cveActiva}>
        <title>{`${nombreActivo} · ${riesgoActivo}/100`}</title>
        <circle
          cx={puntoActivo.cx}
          cy={puntoActivo.cy}
          r={puntoActivo.r + 3.8}
          fill={colorActivoHex}
          fillOpacity={0.2}
          pointerEvents="none"
        />
        <circle
          cx={puntoActivo.cx}
          cy={puntoActivo.cy}
          r={puntoActivo.r}
          fill={colorActivoHex}
          stroke="#FFFFFF"
          strokeWidth={2.2}
        />
      </g>

      {/* Tooltip superior al hacer hover/foco sobre cualquier otra carrera */}
      {tooltipHover && (
        <g data-beeswarm-tooltip="true" pointerEvents="none">
          <rect
            x={tooltipHover.ttX}
            y={tooltipHover.ttY}
            width={tooltipHover.ttW}
            height={tooltipHover.ttH}
            rx={6}
            fill="#0F172A"
            fillOpacity={0.96}
          />
          <text
            x={tooltipHover.ttCx}
            y={tooltipHover.ttY + 14}
            textAnchor="middle"
            fontSize={esMovil ? 8.6 : 10}
            fontWeight="700"
            fill="#FFFFFF"
          >
            {tooltipHover.texto}
          </text>
        </g>
      )}
    </svg>
  );
}

export default function RiesgoIaSection({
  cve_carrera,
  ctx,
  costoOculto,
  riesgoIaNacionalStats
}: RiesgoIaSectionProps) {
  const { riesgoIA, riesgoIAClasif, tipoExposicionIA } = ctx;
  const riesgoEntero = Math.max(0, Math.min(100, Math.round(riesgoIA)));

  const mediaNacional = riesgoIaNacionalStats?.mediaNacional ?? 40;
  const mediaNacionalEntero = Math.round(mediaNacional);
  const diffProm = riesgoEntero - mediaNacionalEntero;
  const posicionExposicion = riesgoIaNacionalStats?.posicionExposicion ?? null;
  const totalCertificadas = riesgoIaNacionalStats?.totalCertificadas ?? 0;
  const percentilExposicion = riesgoIaNacionalStats?.percentilExposicion ?? null;
  const mediaAreaCMPE = riesgoIaNacionalStats?.mediaAreaCMPE ?? null;
  const mediaAreaEntero = mediaAreaCMPE !== null ? Math.round(mediaAreaCMPE) : null;
  const totalAreaCMPE = riesgoIaNacionalStats?.totalAreaCMPE ?? 0;

  const distribucionCarreras: RiesgoIaDistribucionItem[] =
    riesgoIaNacionalStats?.distribucionCarreras && riesgoIaNacionalStats.distribucionCarreras.length > 0
      ? riesgoIaNacionalStats.distribucionCarreras
      : [
          {
            cve: cve_carrera,
            nombre: ctx.nombreEjecutivoCarrera,
            riesgo: riesgoEntero,
            tipo: normalizarTipoExposicionIA(tipoExposicionIA, riesgoEntero)
          }
        ];

  const conteoRegimenes = riesgoIaNacionalStats?.conteoRegimenes ?? {
    presencial: distribucionCarreras.filter(d => d.tipo === 'resiliente').length,
    asistida: distribucionCarreras.filter(d => d.tipo === 'aumentacion').length,
    automatizacion: distribucionCarreras.filter(d => d.tipo === 'automatizacion').length
  };

  const tipoNormalizado = normalizarTipoExposicionIA(tipoExposicionIA, riesgoEntero);
  const conteoRegimenActivo =
    tipoNormalizado === 'resiliente'
      ? conteoRegimenes.presencial
      : tipoNormalizado === 'automatizacion'
        ? conteoRegimenes.automatizacion
        : conteoRegimenes.asistida;

  const dinamicaIA = describirTipoExposicionIA(tipoNormalizado);
  const parrafosIA = splitParrafos(
    costoOculto?.justificacion_ia_mx ||
      'Evaluación de exposición tecnológica calibrada para el mercado laboral mexicano.'
  );

  const senalesEnoe = [
    {
      label: 'Pymes y micro',
      valor: `${(ctx.pPyme + ctx.pMicro).toFixed(1)}%`,
      detalle: 'Peso en negocios chicos y cuenta propia'
    },
    {
      label: 'Formalidad INEGI',
      valor: `${ctx.tasaFormalidadPct.toFixed(1)}%`,
      detalle: 'Criterio oficial del instituto'
    },
    {
      label: 'Sindicalización',
      valor: `${ctx.pSindicato.toFixed(1)}%`,
      detalle: 'Entre trabajadores asalariados'
    },
    {
      label: 'Trabajo desde casa',
      valor: `${ctx.pHomeOffice.toFixed(1)}%`,
      detalle: 'Labor en domicilio registrada en ENOE'
    }
  ];

  const textoDiffProm =
    diffProm > 0
      ? `+${diffProm} pts vs. prom.`
      : diffProm < 0
        ? `${diffProm} pts vs. prom.`
        : 'En el prom.';

  const colorDiffProm =
    diffProm > 0
      ? 'text-amber-800'
      : diffProm < 0
        ? 'text-emerald-800'
        : 'text-slate-600';

  return (
    <section
      id="riesgo-ia-mexico"
      aria-labelledby="titulo-riesgo-ia-mexico"
      className="scroll-mt-32 print-avoid-break bg-gradient-to-b from-white via-white to-slate-50/70 rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs mt-6 space-y-5"
    >
      {/* 1. Cabecera ejecutiva (12 cols) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              id="titulo-riesgo-ia-mexico"
              className="text-base md:text-lg font-black text-slate-900 flex items-center gap-2"
            >
              <Cpu className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Riesgo frente a IA en México</span>
            </h2>
            <MicroAyuda termino="iriam" />
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Escala de 0 a 100 calibrada al mercado laboral mexicano. A mayor puntaje, mayor exposición a automatización.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 lg:justify-end tabular-nums shrink-0">
          <div className="flex items-baseline leading-none">
            <span className="text-3xl font-black text-slate-950 tracking-tight">{riesgoEntero}</span>
            <span className="text-sm font-bold text-slate-500 ml-0.5">/100</span>
          </div>

          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-black leading-tight ${riesgoIAClasif.badgeLightClass}`}
          >
            {riesgoIAClasif.etiqueta}
          </span>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
            {posicionExposicion !== null && totalCertificadas > 0 && (
              <span
                title={
                  percentilExposicion !== null
                    ? `Ordenado de mayor a menor exposición entre carreras certificadas (percentil ${percentilExposicion})`
                    : undefined
                }
                className="font-extrabold text-slate-800 whitespace-nowrap"
              >
                {`${posicionExposicion}.ª más expuesta de ${totalCertificadas}`}
              </span>
            )}
            <span className={`font-bold whitespace-nowrap ${colorDiffProm}`}>
              {textoDiffProm}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Franja visual a ancho completo (12 cols): Beeswarm 0–100 */}
      <div className="rounded-2xl border border-slate-200/80 bg-white px-2.5 sm:px-4 py-3">
        <div className="hidden sm:block">
          <BeeswarmRiesgoIaSvg
            variant="desktop"
            items={distribucionCarreras}
            cveActiva={cve_carrera}
            nombreActivo={ctx.nombreEjecutivoCarrera}
            riesgoActivo={riesgoEntero}
            colorActivoHex={riesgoIAClasif.colorHex}
            mediaNacional={mediaNacional}
            conteoRegimenes={conteoRegimenes}
          />
        </div>
        <div className="sm:hidden">
          <BeeswarmRiesgoIaSvg
            variant="mobile"
            items={distribucionCarreras}
            cveActiva={cve_carrera}
            nombreActivo={ctx.nombreEjecutivoCarrera}
            riesgoActivo={riesgoEntero}
            colorActivoHex={riesgoIAClasif.colorHex}
            mediaNacional={mediaNacional}
            conteoRegimenes={conteoRegimenes}
          />
        </div>
      </div>

      {/* 3. Cuerpo equilibrado (7 / 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-3">
          <h3 className="text-sm font-black text-slate-900 tracking-tight">
            Análisis en el mercado laboral mexicano
          </h3>
          <div className="space-y-3 text-[13.5px] sm:text-sm text-slate-700 leading-[1.7] max-w-[70ch]">
            {parrafosIA.map((parrafo, idx) => (
              <p key={idx}>{parrafo}</p>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-5 min-w-0 bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 space-y-3.5">
          <h3 className="text-sm font-black text-slate-900 tracking-tight">
            Contexto estructural en México
          </h3>

          {/* Bloque 1: Dinámica del puesto */}
          <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600">Dinámica del puesto</span>
              <span className="font-black text-slate-900">{dinamicaIA.etiqueta}</span>
            </div>
            <p className="text-[11.5px] text-slate-600 leading-snug">
              {dinamicaIA.detalle}
            </p>
            {totalCertificadas > 0 && (
              <p className="text-[11px] font-bold text-slate-500 pt-1 tabular-nums">
                {`${conteoRegimenActivo} de ${totalCertificadas} carreras en este régimen`}
              </p>
            )}
          </div>

          {/* Bloque 2: Comparativa de exposición (3 mini-KPIs) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 tabular-nums">
            <div className="rounded-xl bg-white border border-slate-200/80 px-1.5 sm:px-2.5 py-2 text-center min-w-0">
              <span className="block text-[9.5px] sm:text-[10.5px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                Esta carrera
              </span>
              <strong className="block text-lg font-black text-slate-950 leading-tight mt-0.5">
                {riesgoEntero}
              </strong>
              <span className="block text-[10px] font-semibold text-slate-500">/100</span>
            </div>

            <div
              title={
                ctx.campoAmplioCMPE
                  ? `${ctx.campoAmplioCMPE}${totalAreaCMPE > 0 ? ` (${totalAreaCMPE} carreras)` : ''}`
                  : undefined
              }
              className="rounded-xl bg-white border border-slate-200/80 px-1.5 sm:px-2.5 py-2 text-center min-w-0"
            >
              <span className="block text-[9.5px] sm:text-[10.5px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                Prom. área
              </span>
              <strong className="block text-lg font-black text-slate-900 leading-tight mt-0.5">
                {mediaAreaEntero !== null ? mediaAreaEntero : '—'}
              </strong>
              <span className="block text-[9px] sm:text-[10px] font-semibold text-slate-500 leading-tight truncate">
                {ctx.campoAmplioCMPECorto || 'Misma área'}
              </span>
            </div>

            <div className="rounded-xl bg-white border border-slate-200/80 px-1.5 sm:px-2.5 py-2 text-center min-w-0">
              <span className="block text-[9.5px] sm:text-[10.5px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                Prom. nacional
              </span>
              <strong className="block text-lg font-black text-slate-900 leading-tight mt-0.5">
                {mediaNacionalEntero}
              </strong>
              <span className="block text-[10px] font-semibold text-slate-500">/100</span>
            </div>
          </div>

          {/* Bloque 3: Señales ENOE vinculadas a los 7 factores */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-extrabold text-slate-700">
              Señales ENOE vinculadas a los 7 factores
            </span>
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              {senalesEnoe.map(item => (
                <div
                  key={item.label}
                  title={item.detalle}
                  className="rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 min-w-0"
                >
                  <span className="block text-[10.5px] font-semibold text-slate-600 truncate">
                    {item.label}
                  </span>
                  <strong className="block text-sm font-black text-slate-900 leading-tight mt-0.5">
                    {item.valor}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* 4. Pie discreto (12 cols) */}
      <p className="pt-3.5 border-t border-slate-100 text-[11px] text-slate-600 leading-relaxed">
        <strong className="text-slate-700">Factores evaluados en México (7):</strong> cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía. Revisión normativa y tecnológica actualizada a {FECHA_REVISION_IA} (independiente del corte numérico ENOE).
      </p>
    </section>
  );
}
