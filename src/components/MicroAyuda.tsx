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
    texto: 'Razón porcentual entre nuevos egresados anuales (ANUIES) y plazas absorbidas por el mercado; arriba de 100% indica sobreoferta.'
  },
  pearson: {
    titulo: 'Correlación de Pearson (r)',
    texto: 'Mide de -1 a +1 la fuerza y dirección lineal con la que dos indicadores varían juntos entre carreras.'
  },
  ols: {
    titulo: 'Regresión OLS',
    texto: 'Recta de tendencia por mínimos cuadrados ordinarios que estima cuánto cambia el eje Y por cada unidad que avanza el eje X.'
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
  const entry = GLOSARIO_MICRO_AYUDA[termino];

  useEffect(() => {
    if (!abierto) return;

    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setAbierto(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setAbierto(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [abierto]);

  const btnTone =
    tone === 'dark'
      ? 'text-slate-300 bg-slate-800/90 border-slate-600 hover:text-white hover:border-blue-400'
      : 'text-slate-500 bg-white border-slate-300 hover:text-blue-600 hover:border-blue-400';

  return (
    <span ref={rootRef} className={`relative inline-flex items-center align-middle ${className}`}>
      <button
        type="button"
        aria-expanded={abierto}
        aria-label={`¿Qué significa ${entry.titulo}?`}
        title={entry.titulo}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierto((prev) => !prev);
        }}
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full border text-[10px] font-black leading-none transition-colors cursor-pointer ${btnTone}`}
      >
        <HelpCircle className="w-3 h-3" aria-hidden="true" />
      </button>

      {abierto && (
        <span
          role="dialog"
          aria-label={entry.titulo}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="fixed inset-x-4 bottom-4 z-50 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-2 sm:w-64 rounded-xl bg-slate-900 text-white p-3 shadow-2xl border border-slate-700 text-left whitespace-normal"
        >
          <span className="flex items-start justify-between gap-2 mb-1">
            <strong className="text-[11px] font-black text-blue-300 leading-tight">{entry.titulo}</strong>
            <button
              type="button"
              aria-label="Cerrar ayuda"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setAbierto(false);
              }}
              className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </span>
          <span className="block text-[11px] font-normal text-slate-200 leading-snug">
            {entry.texto}
          </span>
        </span>
      )}
    </span>
  );
}
