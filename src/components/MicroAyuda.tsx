"use client";

import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { ANIO_ESTUDIO_COSTOS } from '@/lib/dataroiEngine';

export const GLOSARIO_MICRO_AYUDA = {
  capex: {
    titulo: 'Equipo y materiales',
    texto: 'Gasto único estimado en herramientas técnicas propias de la carrera (cómputo, instrumental, software o licencias).'
  },
  pea: {
    titulo: 'Personas en el mercado laboral',
    texto: 'Profesionistas de esta carrera que ya tienen trabajo o están buscando uno, según la encuesta de empleo del INEGI.'
  },
  saturacion: {
    titulo: 'Saturación ANUIES',
    texto: 'Compara cuántos nuevos egresados salen cada año (ANUIES) frente a los puestos disponibles. Arriba de 100% hay más egresados que vacantes.'
  },
  pearson: {
    titulo: 'Correlación lineal (r de Pearson)',
    texto: 'Mide la relación lineal entre dos variables en una escala de -1 a +1. Cerca de +1 suben juntas, cerca de -1 van en sentidos opuestos y cerca de 0 no hay relación lineal. El porcentaje entre paréntesis (R²) indica qué parte de la variación entre carreras coincide con la línea de tendencia.'
  },
  ols: {
    titulo: 'Tendencia promedio (regresión lineal)',
    texto: 'Línea que resume cuánto sube o baja el indicador vertical en promedio por cada cambio en el indicador horizontal.'
  },
  pareto: {
    titulo: 'Frontera eficiente (Pareto)',
    texto: 'Reúne las carreras que ninguna otra supera al mismo tiempo en ambos ejes. Para mejorar una métrica sobre esta línea hay que ceder en la otra.'
  },
  r2: {
    titulo: 'Qué tanto explica la tendencia (R²)',
    texto: 'Porcentaje de las diferencias entre carreras que coincide con la línea de tendencia. Entre más alto, más consistente es el patrón.'
  },
  mincer: {
    titulo: 'Costo de oportunidad',
    texto: 'Incluye colegiaturas, gastos operativos e ingresos de preparatoria que dejas de percibir mientras cursas la licenciatura.'
  },
  vpn: {
    titulo: 'Valor presente neto (VPN a 30 años)',
    texto: 'Suma hoy cuánto dinero extra te deja la carrera en 30 años de trabajo frente a solo estudiar preparatoria, ya descontando colegiaturas, gastos y el valor del dinero en el tiempo.'
  },
  tir: {
    titulo: 'Rendimiento anual de estudiar (TIR)',
    texto: 'Ganancia anual aproximada de tu inversión universitaria medida como porcentaje. Si supera la tasa de referencia (como CETES), financieramente conviene.'
  },
  empleo_estable: {
    titulo: 'Empleo estable (entre asalariados)',
    texto: 'Porcentaje entre trabajadores asalariados que cuentan con contrato escrito, fondo de retiro AFORE y un solo empleo principal sin pluriempleo forzado.'
  },
  mediana_cuartiles: {
    titulo: 'Mediana (P50) y rango medio (P25–P75)',
    texto: 'La mediana es el sueldo justo a la mitad de quienes trabajan en esta carrera. Suele ser menor que el promedio cuando unos pocos ingresos muy altos, como en Derecho o Medicina, jalan el promedio hacia arriba. El rango P25–P75 muestra lo que gana la mitad central.'
  },
  formalidad: {
    titulo: 'Formalidad oficial INEGI',
    texto: 'Porcentaje de profesionistas en empleo formal según el INEGI: incluye a quienes tienen prestaciones de ley y a quienes trabajan por su cuenta registrados ante el fisco.'
  },
  informalidad: {
    titulo: 'Informalidad laboral INEGI',
    texto: 'Porcentaje de personas ocupadas que ejercen sin seguridad social ni registro fiscal formal en su actividad principal.'
  },
  canasta_basica: {
    titulo: 'Canastas básicas urbanas (INEGI)',
    texto: 'Equivalente mensual de Líneas de Pobreza por Ingresos del INEGI (canasta alimentaria más no alimentaria urbana vigente en el corte): mide cuántas canastas cubre un salario.'
  },
  costos_ocultos: {
    titulo: `Gastos reales durante la carrera (${ANIO_ESTUDIO_COSTOS})`,
    texto: 'Gastos reales fuera de colegiatura y titulación (equipo, software, instrumental, uniformes y prácticas). Estándar considera equipo nuevo y compras regulares. Modo supervivencia reduce el gasto con equipo usado o reacondicionado, software libre, préstamos escolares y compras en grupo.'
  },
  iriam: {
    titulo: 'Riesgo frente a IA en México',
    texto: 'Índice de 0 a 100 (a mayor número, mayor exposición a automatización) evaluado con 7 factores de México: cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía.'
  },
  inpc: {
    titulo: 'INPC (pesos constantes)',
    texto: 'Índice Nacional de Precios al Consumidor: descuenta la inflación para comparar sueldos de años pasados con el mismo poder de compra actual.'
  },
  sgmm: {
    titulo: 'Seguro médico privado (SGMM)',
    texto: 'Seguro de Gastos Médicos Mayores otorgado como prestación adicional por el empleador (porcentaje sobre trabajadores asalariados).'
  },
  desarraigo: {
    titulo: 'Migración laboral fuera del estado',
    texto: 'Porcentaje de egresados que viven o trabajan en un estado distinto al de su lugar de origen o formación.'
  },
  pluriempleo: {
    titulo: 'Pluriempleo (2+ trabajos)',
    texto: 'Porcentaje de ocupados que necesitan mantener dos o más trabajos al mismo tiempo para completar su ingreso.'
  },
  anuies: {
    titulo: 'Anuario estadístico ANUIES',
    texto: 'Registro oficial de matrícula y egresados universitarios en México usado junto con la ENOE del INEGI para medir saturación.'
  }
} as const;

export type TerminoMicroAyuda = keyof typeof GLOSARIO_MICRO_AYUDA;

export default function MicroAyuda({
  termino,
  detalleExtra,
  className = '',
  tone = 'light',
  placement = 'bottom',
  align = 'center'
}: {
  termino: TerminoMicroAyuda;
  detalleExtra?: string;
  className?: string;
  tone?: 'light' | 'dark';
  placement?: 'bottom' | 'top';
  align?: 'center' | 'left' | 'right';
}) {
  const [abierto, setAbierto] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLSpanElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const entry = GLOSARIO_MICRO_AYUDA[termino];

  const cerrarYDevolverFoco = () => {
    setAbierto(false);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!abierto) return;

    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setAbierto(false);
      }
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cerrarYDevolverFoco();
        return;
      }

      if (ev.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length <= 1) {
          ev.preventDefault();
          (focusables[0] || closeBtnRef.current)?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto]);

  const visualChipTone =
    tone === 'dark'
      ? 'text-slate-200 bg-slate-800/95 border-slate-500 group-hover:text-white group-hover:border-blue-400'
      : 'text-slate-600 bg-white border-slate-300 group-hover:text-blue-700 group-hover:border-blue-500';

  return (
    <span ref={rootRef} className={`no-print relative inline-flex items-center align-middle ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={abierto}
        aria-label={`¿Qué significa ${entry.titulo}?`}
        title={entry.titulo}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (abierto) {
            cerrarYDevolverFoco();
          } else {
            setAbierto(true);
          }
        }}
        className="group inline-flex items-center justify-center min-w-[28px] min-h-[28px] p-1.5 -m-1.5 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
      >
        <span
          className={`inline-flex items-center justify-center w-4 h-4 rounded-full border text-[11px] font-black leading-none transition-colors ${visualChipTone}`}
        >
          <HelpCircle className="w-3 h-3" aria-hidden="true" />
        </span>
      </button>

      {abierto && (
        <>
          <span
            aria-hidden="true"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              cerrarYDevolverFoco();
            }}
            className="fixed inset-0 bg-slate-950/35 z-[65] sm:hidden"
          />
          <span
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={entry.titulo}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className={`fixed inset-x-4 top-1/2 -translate-y-1/2 z-[70] sm:absolute sm:inset-x-auto sm:translate-y-0 ${
              placement === 'top'
                ? 'sm:bottom-full sm:mb-2 sm:top-auto sm:mt-0'
                : 'sm:bottom-auto sm:top-full sm:mt-2'
            } ${
              align === 'left'
                ? 'sm:left-0 sm:translate-x-0'
                : align === 'right'
                  ? 'sm:right-0 sm:left-auto sm:translate-x-0'
                  : 'sm:left-1/2 sm:-translate-x-1/2'
            } sm:w-72 rounded-xl bg-slate-900 text-white p-3.5 shadow-2xl border border-slate-700 text-left whitespace-normal`}
          >
            <span className="flex items-start justify-between gap-2 mb-1.5">
              <strong className="text-xs font-black text-blue-300 leading-tight">{entry.titulo}</strong>
              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Cerrar ayuda"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  cerrarYDevolverFoco();
                }}
                className="inline-flex items-center justify-center min-w-[28px] min-h-[28px] -m-1 p-1 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </span>
            <span className="block text-[11.5px] font-normal text-slate-100 leading-snug">
              {entry.texto}
            </span>
            {detalleExtra && (
              <span className="block mt-2 pt-2 border-t border-slate-700/80 text-[11px] font-semibold text-blue-200 leading-snug tabular-nums">
                {detalleExtra}
              </span>
            )}
          </span>
        </>
      )}
    </span>
  );
}
