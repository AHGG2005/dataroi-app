"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Scale,
  Share2,
  Download,
  Printer,
  Check,
  FileSpreadsheet,
  ChevronDown
} from 'lucide-react';

interface BarraAccionesReporteProps {
  vinoDeDescubridor: boolean;
  urlRetornoDescubridor: string;
  estaEnVersus: boolean;
  topeVersus: boolean;
  idxVersusActual: number;
  slotVersusEstilo: { hex: string; simbolo: string; btnClass: string } | null;
  enlaceCopiado: boolean;
  onToggleComparar: () => void;
  onCompartir: () => void;
  onExportarExcel: () => void;
  onExportarCSV: () => void;
  onExportarPDF: () => void;
}

export default function BarraAccionesReporte({
  vinoDeDescubridor,
  urlRetornoDescubridor,
  estaEnVersus,
  topeVersus,
  idxVersusActual,
  slotVersusEstilo,
  enlaceCopiado,
  onToggleComparar,
  onCompartir,
  onExportarExcel,
  onExportarCSV,
  onExportarPDF
}: BarraAccionesReporteProps) {
  const [menuExportarAbierto, setMenuExportarAbierto] = useState(false);
  const menuExportarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideExport = (e: MouseEvent) => {
      if (menuExportarRef.current && !menuExportarRef.current.contains(e.target as Node)) {
        setMenuExportarAbierto(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideExport);
    return () => document.removeEventListener('mousedown', handleOutsideExport);
  }, []);

  return (
    <nav aria-label="Acciones del reporte de carrera" className="no-print flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Link
          href={vinoDeDescubridor ? urlRetornoDescubridor : '/'}
          className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs md:text-sm font-black text-slate-700 hover:text-slate-900 shadow-2xs active:scale-95 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5 text-blue-600" aria-hidden="true" />
          {vinoDeDescubridor ? 'Volver a mi ranking' : 'Volver al catálogo nacional'}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={estaEnVersus}
          disabled={topeVersus}
          onClick={onToggleComparar}
          title={
            topeVersus
              ? 'Mesa Versus llena (3/3). Quita una carrera desde Versus para agregar esta.'
              : estaEnVersus
                ? 'Quitar esta carrera de la mesa Versus'
                : 'Agregar esta carrera a la mesa Versus'
          }
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition-colors active:scale-95 ${
            estaEnVersus && slotVersusEstilo
              ? `${slotVersusEstilo.btnClass} cursor-pointer`
              : topeVersus
                ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-800 border-slate-200 hover:border-blue-500 hover:text-blue-600 shadow-2xs cursor-pointer'
          }`}
        >
          {estaEnVersus ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{slotVersusEstilo?.simbolo} En Versus #{idxVersusActual + 1}</span>
            </>
          ) : topeVersus ? (
            <>
              <Scale className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Versus lleno (3/3)</span>
            </>
          ) : (
            <>
              <Scale className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>+ Comparar carrera</span>
            </>
          )}
        </button>

        <button
          onClick={onCompartir}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
        >
          {enlaceCopiado ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Share2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />}
          {enlaceCopiado ? 'Enlace copiado' : 'Compartir vista'}
        </button>

        <div ref={menuExportarRef} className="relative sm:hidden">
          <button
            type="button"
            aria-expanded={menuExportarAbierto}
            onClick={() => setMenuExportarAbierto(prev => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-black shadow-2xs active:scale-95 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exportar
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          {menuExportarAbierto && (
            <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl py-1 z-50">
              <button
                type="button"
                onClick={() => { setMenuExportarAbierto(false); onExportarExcel(); }}
                className="w-full text-left px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                Excel (4 hojas)
              </button>
              <button
                type="button"
                onClick={() => { setMenuExportarAbierto(false); onExportarCSV(); }}
                className="w-full text-left px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => { setMenuExportarAbierto(false); onExportarPDF(); }}
                className="w-full text-left px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Descargar PDF
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onExportarExcel}
          title="Descargar libro de Excel (.xlsx) con 4 hojas"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white shadow-2xs active:scale-95 transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
          Excel (4 hojas)
        </button>

        <button
          onClick={onExportarCSV}
          title="Descargar tabla de benchmarking en formato CSV limpio (RFC 4180)"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          CSV
        </button>

        <button
          onClick={onExportarPDF}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-slate-700 shadow-2xs active:scale-95 transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          Descargar PDF
        </button>
      </div>
    </nav>
  );
}
