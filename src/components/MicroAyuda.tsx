"use client";

import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export const GLOSARIO_MICRO_AYUDA = {
  capex: {
    titulo: 'CapEx (Equipamiento)',
    texto: 'Gasto único estimado en herramientas técnicas propias de la carrera (cómputo, instrumental, software o licencias).'
  },
  pea: {
    titulo: 'PEA Activa',
    texto: 'Población Económicamente Activa de la carrera: profesionistas que trabajan o buscan empleo activamente en la ENOE.'
  },
  saturacion: {
    titulo: 'Saturación ANUIES',
    texto: 'Compara cuántos nuevos egresados salen cada año (ANUIES) frente a los puestos disponibles; arriba de 100% hay más egresados que vacantes.'
  },
  pearson: {
    titulo: 'Correlación de Pearson (r)',
    texto: 'Mide de -1 a +1 la fuerza y dirección lineal con la que dos indicadores varían juntos entre promedios de carreras.'
  },
  ols: {
    titulo: 'Regresión OLS',
    texto: 'Recta de tendencia lineal que estima cuánto cambia el eje Y en promedio por cada paso del eje X.'
  },
  r2: {
    titulo: 'Coeficiente R² (%)',
    texto: 'Porcentaje de la variación observada entre carreras en el eje Y que se relaciona linealmente con la variable del eje X.'
  },
  mincer: {
    titulo: 'Costo de Oportunidad (Mincer)',
    texto: 'Incluye no solo colegiaturas y materiales, sino también el ingreso de preparatoria que dejas de ganar mientras estudias.'
  },
  empleo_estable: {
    titulo: 'Empleo Estable con Prestaciones',
    texto: 'Porcentaje de profesionistas con contrato escrito, fondo de retiro AFORE y un solo empleo principal sin pluriempleo forzado.'
  },
  formalidad: {
    titulo: 'Formalidad Oficial INEGI (100 - TIL1)',
    texto: 'Tasa oficial de formalidad laboral basada en el INEGI (emp_ppal == 2): incluye subordinados con prestaciones y profesionistas independientes registrados, complementada aparte por la cobertura contractual 45/30/25.'
  },
  canasta_basica: {
    titulo: 'Canastas Básicas Urbanas (INEGI)',
    texto: 'Equivalente mensual de Líneas de Pobreza por Ingresos del INEGI (canasta alimentaria más no alimentaria urbana vigente en el corte): mide cuántas canastas cubre un salario.'
  },
  costos_ocultos: {
    titulo: 'Costos Ocultos Operativos (2026)',
    texto: 'Gastos extra fuera de colegiatura y titulación (equipo, software, instrumental, uniformes, prácticas y gastos trampa), contrastando escenario Estándar frente a Modo Supervivencia.'
  },
  iriam: {
    titulo: 'Riesgo IA en México (Modelo IRIAM)',
    texto: 'Índice propio calibrado sobre 6 vectores de México: Reserva de Ley/Cédula y NOM-241, informalidad frente a sindicalismo, infraestructura regional, fiscalización SAT CFDI 4.0 vs. efectivo, costo de tokens vs. salario junior y tejido MIPYME.'
  },
  inpc: {
    titulo: 'INPC (Pesos Constantes)',
    texto: 'Índice Nacional de Precios al Consumidor: descuenta la inflación para comparar sueldos de años pasados con el mismo poder de compra actual.'
  },
  sgmm: {
    titulo: 'Seguro Médico Privado (SGMM)',
    texto: 'Seguro de Gastos Médicos Mayores otorgado como prestación adicional por el empleador (porcentaje sobre ocupados).'
  },
  desarraigo: {
    titulo: 'Migración Forzada (Desarraigo)',
    texto: 'Porcentaje de egresados que viven o trabajan en un estado distinto al de su lugar de origen o formación.'
  },
  pluriempleo: {
    titulo: 'Pluriempleo (2+ trabajos)',
    texto: 'Porcentaje de ocupados que necesitan mantener dos o más trabajos al mismo tiempo para completar su ingreso.'
  },
  anuies: {
    titulo: 'Anuario Estadístico ANUIES',
    texto: 'Registro oficial de matrícula y egresados universitarios en México usado junto con la ENOE del INEGI para medir saturación.'
  }
} as const;

export type TerminoMicroAyuda = keyof typeof GLOSARIO_MICRO_AYUDA;

export default function MicroAyuda({
  termino,
  className = '',
  tone = 'light'
}: {
  termino: TerminoMicroAyuda;
  className?: string;
  tone?: 'light' | 'dark';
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
    <span ref={rootRef} className={`relative inline-flex items-center align-middle ${className}`}>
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
        <span
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={entry.titulo}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="fixed inset-x-4 bottom-4 z-50 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-2 sm:w-68 rounded-xl bg-slate-900 text-white p-3.5 shadow-2xl border border-slate-700 text-left whitespace-normal"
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
        </span>
      )}
    </span>
  );
}
