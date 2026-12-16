// src/lib/excelReportGenerator.ts
// Score DataROI Universal + Nombres cortos de carreras + Estado Global Versus (re-exporta escritores para compatibilidad)

export {
  type EstiloCeldaExcel,
  type CeldaExcelObj,
  type ValorCeldaExcel,
  type HojaExcelConfig,
  escaparCeldaCSV,
  descargarCSVEstilizado,
  descargarLibroExcelXLSX
} from '@/lib/exportWriters';

export const NOMBRES_EJECUTIVOS_CARRERAS: Record<string, string> = {
  '011000': 'Ciencias de la Educación (Multidisciplinaria)',
  '012000': 'Formación Docente (Multidisciplinaria)',
  '012100': 'Docencia en Educación Preescolar',
  '012200': 'Docencia en Educación Primaria',
  '012300': 'Docencia en Educación Secundaria',
  '012600': 'Docencia en Asignaturas Específicas',
  '012601': 'Docencia en Cultura Física',
  '012702': 'Docencia en Educación Especial',
  '021000': 'Artes (Multidisciplinaria)',
  '021400': 'Producción y Tecnologías Audiovisuales',
  '021500': 'Diseño Gráfico y Comunicación Editorial',
  '021600': 'Diseño Industrial, de Moda e Interiores',
  '022000': 'Humanidades (Multidisciplinaria)',
  '022200': 'Idiomas Extranjeros y Traducción',
  '031000': 'Ciencias Sociales (Multidisciplinaria)',
  '041000': 'Negocios y Contabilidad (Multidisciplinaria)',
  '042000': 'Administración y Gestión (Multidisciplinaria)',
  '042200': 'Administración Turística y Restaurantera',
  '042400': 'Administración en Ingeniería y Construcción',
  '042500': 'Admin. en Educación, Salud, Deporte y Artes',
  '051000': 'Ciencias Biológicas y Ambientales (Multi.)',
  '052000': 'Ciencias Físicas, Químicas y Tierra (Multi.)',
  '061000': 'Innovación en TIC y Sistemas Digitales',
  '062000': 'Implementación de TIC (Multidisciplinaria)',
  '062300': 'Soporte y Mantenimiento en TIC',
  '071000': 'Ing. Mecánica, Eléctrica y Química (Multi.)',
  '071100': 'Ingeniería Mecánica y Metalmecánica',
  '071300': 'Ingeniería Electrónica y Automatización',
  '071500': 'Ing. Automotriz, Naval y Aeronáutica',
  '071600': 'Ingeniería y Tecnología Ambiental',
  '072000': 'Manufacturas y Procesos (Multidisciplinaria)',
  '072300': 'Industrias de Cerámica, Madera y Plástico',
  '072400': 'Ingeniería en Minería y Metalurgia',
  '073200': 'Ingeniería Civil y Construcción',
  '081000': 'Agronomía, Silvicultura y Pesca (Multi.)',
  '081100': 'Ingeniería Agronómica y Zootecnia',
  '092100': 'Enfermería y Obstetricia',
  '093100': 'Odontología y Estomatología General',
  '093207': 'Otras Especialidades en Odontología',
  '094000': 'Terapia y Rehabilitación (Multidisciplinaria)',
  '095000': 'Disciplinas Auxiliares de la Salud (Multi.)',
  '101000': 'Servicios Personales y Deportes (Multi.)'
};

export function formatearNombreCarreraEjecutivo(cve: string, nombreOficial: string): string {
  const cvePad = String(cve || '').trim().padStart(6, '0');
  return NOMBRES_EJECUTIVOS_CARRERAS[cvePad] || nombreOficial;
}

export const STORAGE_KEY_DESCUBRIDOR = 'dataroi_descubridor_state_v2';
export const EVENTO_VERSUS_SYNC = 'dataroi-versus-sync';

export function leerEstadoDescubridorGlobal(): {
  regionActiva: string;
  generoActivo: 0 | 1 | 2;
  sueldoMinimo: number;
  modoEvaluacion: 'calificacion' | 'afinidad';
  activos: string[];
  carrerasCompararCves: string[];
} {
  const fallback = {
    regionActiva: 'nacional',
    generoActivo: 0 as 0 | 1 | 2,
    sueldoMinimo: 10500,
    modoEvaluacion: 'calificacion' as 'calificacion' | 'afinidad',
    activos: [] as string[],
    carrerasCompararCves: [] as string[]
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      regionActiva: parsed.regionActiva || 'nacional',
      generoActivo: parsed.generoActivo === 1 || parsed.generoActivo === 2 ? parsed.generoActivo : 0,
      sueldoMinimo: typeof parsed.sueldoMinimo === 'number' ? parsed.sueldoMinimo : 10500,
      modoEvaluacion: parsed.modoEvaluacion === 'afinidad' ? 'afinidad' : 'calificacion',
      activos: Array.isArray(parsed.activos) ? parsed.activos.slice(0, 5) : [],
      carrerasCompararCves: Array.isArray(parsed.carrerasCompararCves)
        ? parsed.carrerasCompararCves.map((c: unknown) => String(c).padStart(6, '0')).slice(0, 3)
        : []
    };
  } catch {
    return fallback;
  }
}

export function toggleCarreraComparadorGlobal(cve: string): string[] {
  if (typeof window === 'undefined') return [];
  const cvePad = String(cve).trim().padStart(6, '0');
  try {
    const actual = leerEstadoDescubridorGlobal();
    let nuevaLista = [...actual.carrerasCompararCves];
    if (nuevaLista.includes(cvePad)) {
      nuevaLista = nuevaLista.filter(item => item !== cvePad);
    } else if (nuevaLista.length < 3) {
      nuevaLista.push(cvePad);
    }
    const nuevoEstado = { ...actual, carrerasCompararCves: nuevaLista };
    sessionStorage.setItem(STORAGE_KEY_DESCUBRIDOR, JSON.stringify(nuevoEstado));
    window.dispatchEvent(new CustomEvent(EVENTO_VERSUS_SYNC, { detail: nuevaLista }));
    return nuevaLista;
  } catch {
    return [];
  }
}

export function limpiarComparadorGlobal(): void {
  if (typeof window === 'undefined') return;
  try {
    const actual = leerEstadoDescubridorGlobal();
    const nuevoEstado = { ...actual, carrerasCompararCves: [] };
    sessionStorage.setItem(STORAGE_KEY_DESCUBRIDOR, JSON.stringify(nuevoEstado));
    window.dispatchEvent(new CustomEvent(EVENTO_VERSUS_SYNC, { detail: [] }));
  } catch {
    // Ignorar errores en modo privado
  }
}

export type ClavePilarDataROI =
  | 'retornoSalarial'
  | 'empleabilidad'
  | 'calidadOIT'
  | 'meritocracia'
  | 'blindajeFuturo'
  | 'estabilidadVida';

export const PALETA_SLOTS_VERSUS_ACCESIBLE = [
  {
    hex: '#2563EB',
    forma: 'circle' as const,
    simbolo: '●',
    btnClass: 'bg-blue-600 text-white border-blue-600 shadow-xs',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  {
    hex: '#BE185D',
    forma: 'square' as const,
    simbolo: '■',
    btnClass: 'bg-pink-700 text-white border-pink-700 shadow-xs',
    badgeClass: 'bg-pink-50 text-pink-800 border-pink-200'
  },
  {
    hex: '#C2410C',
    forma: 'diamond' as const,
    simbolo: '◆',
    btnClass: 'bg-orange-700 text-white border-orange-700 shadow-xs',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200'
  }
] as const;

export const PILARES_DATAROI_DEF: ReadonlyArray<{
  key: ClavePilarDataROI;
  label: string;
  corto: string;
  pesoPct: number;
}> = [
  { key: 'retornoSalarial', label: 'Retorno salarial', corto: 'Retorno', pesoPct: 25 },
  { key: 'empleabilidad', label: 'Empleabilidad', corto: 'Empleabilidad', pesoPct: 20 },
  { key: 'calidadOIT', label: 'Empleo estable y prestaciones', corto: 'Empleo estable', pesoPct: 20 },
  { key: 'meritocracia', label: 'Meritocracia', corto: 'Meritocracia', pesoPct: 15 },
  { key: 'blindajeFuturo', label: 'Protección ante IA y tendencia', corto: 'Protección ante IA y tendencia', pesoPct: 10 },
  { key: 'estabilidadVida', label: 'Estabilidad', corto: 'Estabilidad', pesoPct: 10 }
];

export interface ParametrosScoreDataROI {
  Prima_vs_Prepa_Pct: number;
  Desempleo_Abierto_Pct: number;
  Saturacion_ANUIES_Pct: number;
  Empleo_Calidad_OIT_Pct: number;
  Formalidad_Total_Pct: number;
  Meritocracia_Pct: number;
  Blindaje_IA_Pct: number;
  Cambio_Real_PostPandemia_Pct?: number;
  Tendencia_Codigo?: string;
  Empleo_Unico_Pct?: number;
  Arraigo_Local_Pct?: number;
}

export interface ResultadoScoreDataROI {
  score: number;
  scoreEntero: number;
  pilares: {
    retornoSalarial: number;
    empleabilidad: number;
    calidadOIT: number;
    meritocracia: number;
    blindajeFuturo: number;
    estabilidadVida: number;
  };
}

export function calcularScoreDataROIUniversal(p: ParametrosScoreDataROI): ResultadoScoreDataROI {
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  // 1. Retorno salarial (25%): Basado en prima salarial vs preparatoria
  const pRetorno = Math.round(clamp(((p.Prima_vs_Prepa_Pct - 5.0) / (95.0 - 5.0)) * 100, 15, 98));

  // 2. Empleabilidad (20%): 55% bajo desempleo + 45% baja saturación ANUIES
  const subDesemp = clamp(100 - p.Desempleo_Abierto_Pct * 7.5, 15, 98);
  const subSat = clamp(155 - p.Saturacion_ANUIES_Pct * 0.65, 10, 98);
  const pEmpleo = Math.round(subDesemp * 0.55 + subSat * 0.45);

  // 3. Empleo estable con prestaciones (20%): Contrato escrito y AFORE sobre asalariados (pos_ocu == 1)
  const pCalidad = Math.round(clamp((p.Empleo_Calidad_OIT_Pct / 85.0) * 100, 20, 98));

  // 4. Apertura y meritocracia (15%): Índice Chetty/CEEY
  const pMerito = Math.round(clamp((p.Meritocracia_Pct / 76.0) * 100, 20, 98));

  // 5. Protección ante IA y tendencia (10%): 65% menor exposición a IA + 35% tendencia salarial real
  const cambioReal =
    typeof p.Cambio_Real_PostPandemia_Pct === 'number'
      ? p.Cambio_Real_PostPandemia_Pct
      : p.Tendencia_Codigo === 'crecimiento'
        ? 9.0
        : p.Tendencia_Codigo === 'ajuste'
          ? -5.0
          : 2.0;
  const subTend = clamp(50 + cambioReal * 3.0, 20, 98);
  const pFuturo = Math.round(clamp(p.Blindaje_IA_Pct, 10, 98) * 0.65 + subTend * 0.35);

  // 6. Estabilidad de vida (10%): Empleo único + arraigo local + Formalidad oficial INEGI (emp_ppal == 2)
  const empUnico = typeof p.Empleo_Unico_Pct === 'number' ? p.Empleo_Unico_Pct : 94.0;
  const arraigo = typeof p.Arraigo_Local_Pct === 'number' ? p.Arraigo_Local_Pct : 97.0;
  const pEstabilidad = Math.round(
    clamp(empUnico * 0.35 + arraigo * 0.25 + clamp(p.Formalidad_Total_Pct * 1.15, 25, 96) * 0.40, 25, 98)
  );

  const score = Number(
    (
      pRetorno * 0.25 +
      pEmpleo * 0.20 +
      pCalidad * 0.20 +
      pMerito * 0.15 +
      pFuturo * 0.10 +
      pEstabilidad * 0.10
    ).toFixed(1)
  );

  return {
    score,
    scoreEntero: Math.round(score),
    pilares: {
      retornoSalarial: pRetorno,
      empleabilidad: pEmpleo,
      calidadOIT: pCalidad,
      meritocracia: pMerito,
      blindajeFuturo: pFuturo,
      estabilidadVida: pEstabilidad
    }
  };
}

export function obtenerSemaforoScoreDataROI(score: number) {
  const entero = Math.round(score);
  if (entero >= 70) {
    return {
      grado: 'A',
      etiqueta: 'Sobresaliente',
      colorHex: '#059669',
      trackHex: '#D1FAE5',
      fillTintHex: '#ECFDF5',
      textClass: 'text-emerald-700',
      bgBadgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      ringBgClass: 'bg-emerald-50/70 border-emerald-200',
      topBorderClass: 'border-t-emerald-500'
    };
  }
  if (entero >= 56) {
    return {
      grado: 'B',
      etiqueta: 'Viable',
      colorHex: '#D97706',
      trackHex: '#FEF3C7',
      fillTintHex: '#FFFBEB',
      textClass: 'text-amber-700',
      bgBadgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      ringBgClass: 'bg-amber-50/70 border-amber-200',
      topBorderClass: 'border-t-amber-500'
    };
  }
  return {
    grado: 'C',
    etiqueta: 'En Riesgo',
    colorHex: '#E11D48',
    trackHex: '#FFE4E6',
    fillTintHex: '#FFF1F2',
    textClass: 'text-rose-700',
    bgBadgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    ringBgClass: 'bg-rose-50/70 border-rose-200',
    topBorderClass: 'border-t-rose-500'
  };
}
