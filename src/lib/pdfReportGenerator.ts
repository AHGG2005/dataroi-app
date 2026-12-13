// src/lib/pdfReportGenerator.ts
// Motor Vectorial Nativo PDF 1.4 de Alta Fidelidad (100% Dinámico · Score DataROI Entero 0-100, Curvas de Bézier, Opacidad /ExtGState, Mosaico Bento y Rieles Divergentes)

import { PILARES_DATAROI_DEF, type ClavePilarDataROI } from '@/lib/excelReportGenerator';

const CP1252_EXTRA_MAP: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f
};

function sanitizePdfText(str: string): string {
  return String(str || '')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/[^\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '');
}

function encodeWinAnsiLiteral(str: string): string {
  const clean = sanitizePdfText(str);
  let out = '(';
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    let byte = 32;
    if (code >= 0x20 && code <= 0x7e) {
      byte = code;
    } else if (code >= 0xa0 && code <= 0xff) {
      byte = code;
    } else if (CP1252_EXTRA_MAP[code] !== undefined) {
      byte = CP1252_EXTRA_MAP[code];
    }
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      out += '\\' + String.fromCharCode(byte);
    } else if (byte < 0x20 || byte > 0x7e) {
      out += '\\' + byte.toString(8).padStart(3, '0');
    } else {
      out += String.fromCharCode(byte);
    }
  }
  out += ')';
  return out;
}

function splitParrafosPdf(text: string): string[] {
  return String(text || '')
    .split(/\r?\n\s*\r?\n/)
    .map(p => p.trim())
    .filter(Boolean);
}

function splitListaPipePdf(text: string): string[] {
  return String(text || '')
    .split('|')
    .map(i => i.trim())
    .filter(Boolean);
}

function fmtMoneyShortPdf(v: number): string {
  const abs = Math.abs(v || 0);
  if (abs >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (abs >= 1000) return `$${(v / 1000).toFixed(1)}k`;
  return `$${Math.round(v || 0)}`;
}

function wrapTextByChars(text: string, maxCharsPerLine: number): string[] {
  const words = sanitizePdfText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxCharsPerLine) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

type RGB = [number, number, number];

class VectorPageCanvas {
  public ops: string[] = [];
  public readonly W = 841.89; // A4 Landscape width (pt)
  public readonly H = 595.28; // A4 Landscape height (pt)

  private toPdfY(topY: number, h = 0): number {
    return Number((this.H - topY - h).toFixed(2));
  }

  public rect(x: number, topY: number, w: number, h: number, fill?: RGB, stroke?: RGB, lineWidth = 0.8) {
    const py = this.toPdfY(topY, h);
    this.ops.push('q');
    if (fill) {
      this.ops.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
    }
    if (stroke) {
      this.ops.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
      this.ops.push(`${lineWidth.toFixed(2)} w`);
    }
    const mode = fill && stroke ? 'B' : fill ? 'f' : 'S';
    this.ops.push(`${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${mode}`);
    this.ops.push('Q');
  }

  public roundedRect(
    x: number,
    topY: number,
    w: number,
    h: number,
    r = 6,
    fill?: RGB,
    stroke?: RGB,
    lineWidth = 0.8
  ) {
    if (w <= 0 || h <= 0) return;
    const py = this.toPdfY(topY, h);
    const radius = Math.min(r, w / 2, h / 2);
    const k = 0.55228475 * radius;
    const x0 = x;
    const y0 = py;
    const x1 = x + w;
    const y1 = py + h;

    this.ops.push('q');
    if (fill) {
      this.ops.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
    }
    if (stroke) {
      this.ops.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
      this.ops.push(`${lineWidth.toFixed(2)} w`);
    }
    const mode = fill && stroke ? 'B' : fill ? 'f' : 'S';
    this.ops.push(
      `${(x0 + radius).toFixed(2)} ${y0.toFixed(2)} m`,
      `${(x1 - radius).toFixed(2)} ${y0.toFixed(2)} l`,
      `${(x1 - radius + k).toFixed(2)} ${y0.toFixed(2)} ${x1.toFixed(2)} ${(y0 + radius - k).toFixed(2)} ${x1.toFixed(2)} ${(y0 + radius).toFixed(2)} c`,
      `${x1.toFixed(2)} ${(y1 - radius).toFixed(2)} l`,
      `${x1.toFixed(2)} ${(y1 - radius + k).toFixed(2)} ${(x1 - radius + k).toFixed(2)} ${y1.toFixed(2)} ${(x1 - radius).toFixed(2)} ${y1.toFixed(2)} c`,
      `${(x0 + radius).toFixed(2)} ${y1.toFixed(2)} l`,
      `${(x0 + radius - k).toFixed(2)} ${y1.toFixed(2)} ${x0.toFixed(2)} ${(y1 - radius + k).toFixed(2)} ${x0.toFixed(2)} ${(y1 - radius).toFixed(2)} c`,
      `${x0.toFixed(2)} ${(y0 + radius).toFixed(2)} l`,
      `${x0.toFixed(2)} ${(y0 + radius - k).toFixed(2)} ${(x0 + radius - k).toFixed(2)} ${y0.toFixed(2)} ${(x0 + radius).toFixed(2)} ${y0.toFixed(2)} c`,
      `h ${mode}`
    );
    this.ops.push('Q');
  }

  public circle(cx: number, topCy: number, r: number, fill?: RGB, stroke?: RGB, lineWidth = 1.2) {
    const cy = this.toPdfY(topCy);
    const k = 0.55228475 * r;
    this.ops.push('q');
    if (fill) {
      this.ops.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
    }
    if (stroke) {
      this.ops.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
      this.ops.push(`${lineWidth.toFixed(2)} w`);
    }
    const mode = fill && stroke ? 'B' : fill ? 'f' : 'S';
    this.ops.push(
      `${cx.toFixed(2)} ${(cy + r).toFixed(2)} m`,
      `${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c`,
      `${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c`,
      `${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c`,
      `${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c`,
      `h ${mode}`
    );
    this.ops.push('Q');
  }

  public line(x1: number, topY1: number, x2: number, topY2: number, stroke: RGB, lineWidth = 1.0, dashed = false) {
    const py1 = this.toPdfY(topY1);
    const py2 = this.toPdfY(topY2);
    this.ops.push('q');
    this.ops.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
    this.ops.push(`${lineWidth.toFixed(2)} w`);
    if (dashed) {
      this.ops.push('[3 2] 0 d');
    }
    this.ops.push(`${x1.toFixed(2)} ${py1.toFixed(2)} m ${x2.toFixed(2)} ${py2.toFixed(2)} l S`);
    this.ops.push('Q');
  }

  public polygon(
    points: { x: number; y: number }[],
    stroke?: RGB,
    lineWidth = 1.2,
    dashed = false,
    fill?: RGB,
    alphaState: 'GS_Alpha15' | 'GS_Alpha25' | null = null
  ) {
    if (points.length < 2) return;
    const p0 = points[0];

    if (fill) {
      this.ops.push('q');
      if (alphaState) {
        this.ops.push(`/${alphaState} gs`);
      }
      this.ops.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
      this.ops.push(`${p0.x.toFixed(2)} ${this.toPdfY(p0.y).toFixed(2)} m`);
      for (let i = 1; i < points.length; i++) {
        const p = points[i];
        this.ops.push(`${p.x.toFixed(2)} ${this.toPdfY(p.y).toFixed(2)} l`);
      }
      this.ops.push('h f');
      this.ops.push('Q');
    }

    if (stroke) {
      this.ops.push('q');
      this.ops.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG`);
      this.ops.push(`${lineWidth.toFixed(2)} w`);
      if (dashed) {
        this.ops.push('[3 2] 0 d');
      }
      this.ops.push(`${p0.x.toFixed(2)} ${this.toPdfY(p0.y).toFixed(2)} m`);
      for (let i = 1; i < points.length; i++) {
        const p = points[i];
        this.ops.push(`${p.x.toFixed(2)} ${this.toPdfY(p.y).toFixed(2)} l`);
      }
      this.ops.push('h S');
      this.ops.push('Q');
    }
  }

  public text(
    str: string,
    x: number,
    topY: number,
    size = 9,
    bold = false,
    color: RGB = [0.06, 0.09, 0.16],
    align: 'left' | 'center' | 'right' = 'left'
  ) {
    const clean = sanitizePdfText(str);
    if (!clean) return;
    const approxWidth = clean.length * size * (bold ? 0.52 : 0.48);
    let drawX = x;
    if (align === 'center') drawX = x - approxWidth / 2;
    if (align === 'right') drawX = x - approxWidth;
    const py = this.toPdfY(topY, size * 0.78);
    const fontKey = bold ? '/F2' : '/F1';
    this.ops.push('q');
    this.ops.push(
      `BT ${fontKey} ${size.toFixed(1)} Tf ${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg ${drawX.toFixed(2)} ${py.toFixed(2)} Td ${encodeWinAnsiLiteral(clean)} Tj ET`
    );
    this.ops.push('Q');
  }

  public getStream(): string {
    return this.ops.join('\n');
  }
}

function buildPdfBytes(pages: VectorPageCanvas[]): Uint8Array {
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const pageObjIds: number[] = [];
  const fontRegularId = 3;
  const fontBoldId = 4;
  const gsAlpha15Id = 5;
  const gsAlpha25Id = 6;
  const gsAlpha100Id = 7;

  let nextId = 8;
  const pageObjects: string[] = [];

  for (const p of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageObjIds.push(pageId);
    const stream = p.getStream();
    pageObjects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.W.toFixed(2)} ${p.H.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> /ExtGState << /GS_Alpha15 ${gsAlpha15Id} 0 R /GS_Alpha25 ${gsAlpha25Id} 0 R /GS_Alpha100 ${gsAlpha100Id} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    pageObjects.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const kidsStr = pageObjIds.map(id => `${id} 0 R`).join(' ');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${kidsStr}] /Count ${pages.length} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`);
  objects.push(`5 0 obj\n<< /Type /ExtGState /ca 0.14 /CA 1.0 >>\nendobj\n`);
  objects.push(`6 0 obj\n<< /Type /ExtGState /ca 0.25 /CA 1.0 >>\nendobj\n`);
  objects.push(`7 0 obj\n<< /Type /ExtGState /ca 1.0 /CA 1.0 >>\nendobj\n`);
  objects.push(...pageObjects);

  let pdfContent = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(pdfContent.length);
    pdfContent += obj;
  }

  const xrefPos = pdfContent.length;
  pdfContent += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdfContent += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdfContent += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdfContent.length);
  for (let i = 0; i < pdfContent.length; i++) {
    bytes[i] = pdfContent.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function triggerDownloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const C_BG: RGB = [0.973, 0.980, 0.988];
const C_WHITE: RGB = [1, 1, 1];
const C_DARK: RGB = [0.059, 0.090, 0.165];
const C_SLATE: RGB = [0.392, 0.455, 0.545];
const C_SLATE_LIGHT: RGB = [0.945, 0.961, 0.976];
const C_BORDER: RGB = [0.855, 0.882, 0.918];
const C_BLUE: RGB = [0.145, 0.388, 0.922];
const C_BLUE_SOFT: RGB = [0.376, 0.647, 0.980];
const C_BLUE_LIGHT: RGB = [0.937, 0.965, 1.0];
const C_SKY: RGB = [0.220, 0.741, 0.973];
const C_EMERALD: RGB = [0.020, 0.588, 0.412];
const C_EMERALD_LIGHT: RGB = [0.925, 0.992, 0.961];
const C_AMBER: RGB = [0.851, 0.467, 0.024];
const C_AMBER_LIGHT: RGB = [1.0, 0.984, 0.922];
const C_ROSE: RGB = [0.882, 0.114, 0.282];
const C_PURPLE: RGB = [0.576, 0.200, 0.918];
const C_ORANGE: RGB = [0.918, 0.345, 0.047];

const fmtMoney = (v: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v || 0);

export interface ReporteCarreraPDFPayload {
  cve_carrera: string;
  nombre_carrera: string;
  regionNombre: string;
  regionCorto: string;
  perfilEtiqueta: string;
  nEncuestados: number;
  capexEtiqueta: string;
  riesgoIA: number;
  scoreDataROI?: number;
  etiquetaScoreDataROI?: string;
  lugarScoreRegion?: string;
  rangoAniosTexto?: string;
  etiquetaPesosBase?: string;
  esCorteParcial?: boolean;
  ultimoAnio?: number;
  etiquetaCorteParcial?: string;
  sueldoActivo: number;
  sueldoPrepa: number;
  premioVsPrepaPct: number;
  bonoAnual: number;
  tasaEmpleoCalidadPct: number;
  diffCalidadVsMediaLic: number;
  calidadOitPrepa?: number | null;
  diffCalidadVsPrepa?: number | null;
  informalidadPrepa?: number | null;
  desempleoPrepa?: number | null;
  saturacionPct: number;
  diagSatTexto: string;
  peaTotal: number;
  tasaDesempleo: number;
  desempleadosCount: number;
  ocupadosCount: number;
  tasaFormalidadPct: number;
  tasaFormalidadContractualPct?: number | null;
  tasaInformalidadPct: number;
  countFormalidadTotal?: number;
  countInformal: number;
  sueldoP50Mediana?: number | null;
  sueldoP25Mensual?: number | null;
  sueldoP75Mensual?: number | null;
  canastasBasicas?: number | null;
  sueldoJoven22_29?: number | null;
  tasaAdmisionAnuies?: number | null;
  tasaTitulacionAnuies?: number | null;
  costosOcultosTexto?: string | null;
  tipoExposicionIA?: string | null;
  costosOcultosDetalle?: {
    indiceCarga: number;
    categoriaCarga: string;
    invInicialMin: number;
    invInicialMax: number;
    gastoSemMin: number;
    gastoSemMax: number;
    totalEstMin: number;
    totalEstMax: number;
    totalSupMin: number;
    totalSupMax: number;
    ahorroPct: number;
    esParaguas?: boolean;
    reqTecnologia: string;
    reqMateriales: string;
    reqUniformes: string;
    reqPracticas: string;
    explicacionExtendida: string;
    categoriaRiesgoIA: string;
    tipoExposicionIA: string;
    justificacionIAMx: string;
  } | null;
  inversionTotalROI: number;
  aniosRetornoTexto: string;
  semaforoROI: string;
  gananciaNeta10Anios: number;
  supuestoROICorto?: string;
  topPros: string[];
  topContras: string[];
  serieAnual: { anio: number; sueldoLic: number | null; sueldoPrepa: number | null }[];
  tendenciaEtiqueta: string;
  datosRadar: { nombreCorto: string; Carrera: number; 'Media Contextual': number; diff: number }[];
  comparativaRegional: {
    nombreCorto: string;
    sueldoCarrera: number;
    sueldoPrepa: number;
    premioPct: number;
    formalidadPct: number;
    formalidadPrepaPct: number;
    diffFormalidadPts: number;
    celdaDisponible: boolean;
  }[];
  empleadores: { name: string; value: number }[];
  prestaciones: { nombre: string; valor: number; mediaCtx: number; prepaVal?: number | null }[];
  barreras: {
    cuadranteNombre: string;
    scoreMovilidad: number;
    estrato: number;
    mediaEstrato: number;
    nepotismo: number;
    mediaNepotismo: number;
    pluriempleo: number;
    mediaPluriempleo: number;
    desarraigo: number;
    mediaDesarraigo: number;
    hrsHogar: number;
    mediaHrsHogar: number;
    homeOffice: number;
    mediaHomeOffice: number;
    medioTiempo: number;
    mediaMedioTiempo: number;
  };
  rangosRieles?: {
    estrato: [number, number];
    nepotismo: [number, number];
    pluriempleo: [number, number];
    desarraigo: [number, number];
    hrsHogar: [number, number];
  };
  nombreArchivo: string;
}

function construirPaginasReporteCarreraPDF(d: ReporteCarreraPDFPayload): VectorPageCanvas[] {
  const p1 = new VectorPageCanvas();
  const p2 = new VectorPageCanvas();
  const paginas: VectorPageCanvas[] = [p1, p2];

  p1.rect(0, 0, p1.W, p1.H, C_BG);

  p1.roundedRect(24, 16, 794, 52, 10, C_DARK);
  p1.text('DATAROI MÉXICO · REPORTE DE CARRERA UNIVERSITARIA (INEGI + ANUIES)', 38, 25, 8.2, true, [0.58, 0.77, 0.99]);
  p1.text(d.nombre_carrera, 38, 39, 13.5, true, C_WHITE);
  const etiquetaScoreLimpia = String(d.etiquetaScoreDataROI || 'Auditada').replace(/—/g, '·');
  const scoreTxtHeader = d.scoreDataROI != null
    ? `  |  Calificación DataROI: ${Math.round(d.scoreDataROI)}/100 (${etiquetaScoreLimpia}${d.lugarScoreRegion ? ` · ${d.lugarScoreRegion}` : ''})`
    : '';
  const iaExpPdf = d.tipoExposicionIA
    ? ` · ${
        d.tipoExposicionIA === 'resiliente'
          ? 'Bajo riesgo'
          : d.tipoExposicionIA === 'automatizacion'
            ? 'Automatizable'
            : 'Asistida por IA'
      }`
    : '';
  p1.text(
    `Región: ${d.regionNombre}  |  Perfil: ${d.perfilEtiqueta}  |  Muestra: ${d.nEncuestados} enc.  |  Exposición IA: ${d.riesgoIA}/100 (${100 - d.riesgoIA}% protegido${iaExpPdf})${scoreTxtHeader}`,
    38,
    54,
    7.7,
    false,
    [0.82, 0.86, 0.92]
  );

  const kpiW = 192;
  const kpiGap = 8.6;
  p1.roundedRect(24, 76, kpiW, 68, 8, C_WHITE, C_BORDER);
  p1.text('SALARIO MENSUAL CONSOLIDADO', 34, 84, 7.3, true, C_SLATE);
  p1.text(`${fmtMoney(d.sueldoActivo)} / mes`, 34, 98, 15, true, C_DARK);
  p1.text(`Prima vs. Prepa (${fmtMoney(d.sueldoPrepa)}): ${d.premioVsPrepaPct >= 0 ? `+${d.premioVsPrepaPct}%` : `${d.premioVsPrepaPct}%`}`, 34, 119, 7.8, true, d.premioVsPrepaPct >= 0 ? C_EMERALD : C_ROSE);
  const kpi1Sub = [
    d.sueldoP50Mediana != null ? `Mediana: $${(d.sueldoP50Mediana / 1000).toFixed(1)}k` : null,
    d.canastasBasicas != null ? `${d.canastasBasicas} Canastas` : `Bono ${d.bonoAnual >= 0 ? '+' : ''}${fmtMoney(d.bonoAnual)}/a`,
    d.sueldoJoven22_29 != null ? `Joven: $${(d.sueldoJoven22_29 / 1000).toFixed(1)}k` : null
  ].filter(Boolean).join(' | ');
  p1.text(kpi1Sub, 34, 131, 6.7, false, C_SLATE);

  const xK2 = 24 + (kpiW + kpiGap);
  p1.roundedRect(xK2, 76, kpiW, 68, 8, C_WHITE, C_BORDER);
  p1.text('EMPLEO ESTABLE CON PRESTACIONES', xK2 + 10, 84, 7.3, true, C_SLATE);
  p1.text(`${Math.round(d.tasaEmpleoCalidadPct)}%`, xK2 + 10, 98, 15, true, C_BLUE);
  if (d.calidadOitPrepa != null && d.diffCalidadVsPrepa != null) {
    p1.text(
      `vs. Prepa (${Math.round(d.calidadOitPrepa)}%): ${d.diffCalidadVsPrepa >= 0 ? `+${d.diffCalidadVsPrepa}` : d.diffCalidadVsPrepa} pts`,
      xK2 + 10,
      119,
      7.9,
      true,
      d.diffCalidadVsPrepa >= 0 ? C_EMERALD : C_ROSE
    );
    p1.text(
      `vs. Media Lic.: ${d.diffCalidadVsMediaLic >= 0 ? `+${d.diffCalidadVsMediaLic}` : d.diffCalidadVsMediaLic} pts · En asalariados`,
      xK2 + 10,
      131,
      7.0,
      false,
      C_SLATE
    );
  } else {
    p1.text(
      `Diferencial vs. Media Lic.: ${d.diffCalidadVsMediaLic >= 0 ? `+${d.diffCalidadVsMediaLic}` : d.diffCalidadVsMediaLic} pts`,
      xK2 + 10,
      119,
      8,
      true,
      d.diffCalidadVsMediaLic >= 0 ? C_EMERALD : C_AMBER
    );
    p1.text('Medido entre trabajadores asalariados', xK2 + 10, 131, 7.2, false, C_SLATE);
  }

  const xK3 = 24 + (kpiW + kpiGap) * 2;
  p1.roundedRect(xK3, 76, kpiW, 68, 8, C_WHITE, C_BORDER);
  p1.text('ÍNDICE DE SATURACIÓN ANUIES', xK3 + 10, 84, 7.3, true, C_SLATE);
  p1.text(`${d.saturacionPct.toFixed(0)}%`, xK3 + 10, 98, 15, true, C_DARK);
  p1.text(d.diagSatTexto, xK3 + 10, 119, 8, true, d.saturacionPct <= 110 ? C_EMERALD : C_ROSE);
  p1.text(`En el mercado laboral: ${d.peaTotal.toLocaleString('es-MX')} (Desemp: ${d.tasaDesempleo.toFixed(1)}%)`, xK3 + 10, 131, 7.2, false, C_SLATE);

  const xK4 = 24 + (kpiW + kpiGap) * 3;
  p1.roundedRect(xK4, 76, kpiW, 68, 8, C_WHITE, C_BORDER);
  p1.text('TIEMPO DE RECUPERACIÓN (ROI)', xK4 + 10, 84, 7.3, true, C_SLATE);
  p1.text(d.aniosRetornoTexto, xK4 + 10, 98, 15, true, C_DARK);
  p1.text(d.semaforoROI, xK4 + 10, 119, 8, true, d.gananciaNeta10Anios >= 0 ? C_EMERALD : C_ROSE);
  p1.text(
    d.supuestoROICorto || `Inv. Bolsillo: ${fmtMoney(d.inversionTotalROI)} | Neto 10a: ${fmtMoney(d.gananciaNeta10Anios)}`,
    xK4 + 10,
    131,
    6.9,
    false,
    C_SLATE
  );

  p1.roundedRect(24, 152, 794, 134, 10, C_WHITE, C_BORDER);
  p1.text(`DIAGNÓSTICO EJECUTIVO EN ${d.regionCorto.toUpperCase()} (6 HALLAZGOS CLAVE AUDITADOS)`, 36, 161, 9.2, true, C_DARK);

  p1.roundedRect(36, 176, 380, 100, 8, C_EMERALD_LIGHT, C_EMERALD, 0.8);
  p1.text('FORTALEZAS COMPROBADAS DEL PERFIL', 46, 184, 8.2, true, C_EMERALD);
  let yPro = 198;
  d.topPros.slice(0, 3).forEach((pro, i) => {
    const lines = wrapTextByChars(`${i + 1}. ${pro}`, 66);
    lines.forEach(ln => {
      p1.text(ln, 46, yPro, 7.7, false, C_DARK);
      yPro += 10.2;
    });
    yPro += 2.5;
  });

  p1.roundedRect(426, 176, 380, 100, 8, C_AMBER_LIGHT, C_AMBER, 0.8);
  p1.text('RIESGOS A CONSIDERAR', 436, 184, 8.2, true, C_AMBER);
  let yCon = 198;
  d.topContras.slice(0, 3).forEach((con, i) => {
    const lines = wrapTextByChars(`${i + 1}. ${con}`, 66);
    lines.forEach(ln => {
      p1.text(ln, 436, yCon, 7.7, false, C_DARK);
      yCon += 10.2;
    });
    yCon += 2.5;
  });

  const aniosSeriePdf = d.serieAnual.map(s => s.anio).filter(a => Number.isFinite(a) && a > 0);
  const rangoPdf =
    d.rangoAniosTexto ||
    (aniosSeriePdf.length >= 2
      ? `${Math.min(...aniosSeriePdf)}–${Math.max(...aniosSeriePdf)}`
      : aniosSeriePdf.length === 1
        ? String(aniosSeriePdf[0])
        : 'Serie Histórica');
  const pesosBasePdf = d.etiquetaPesosBase || 'Pesos constantes deflactados con INPC';

  p1.roundedRect(24, 294, 470, 278, 10, C_WHITE, C_BORDER);
  p1.text(`EVOLUCIÓN SALARIAL REAL VS. SOLO PREPARATORIA (${rangoPdf})`, 36, 304, 9.2, true, C_DARK);
  p1.text(`Tendencia Real: ${d.tendenciaEtiqueta} (${pesosBasePdf})`, 36, 317, 7.5, false, C_SLATE);

  const gridLeft = 64;
  const gridRight = 476;
  const plotLeft = 86;
  const plotRight = 462;
  const chartTop = 342;
  const chartBottom = 528;
  const plotW = plotRight - plotLeft;
  const chartH = chartBottom - chartTop;

  const valsCurva = d.serieAnual.flatMap(s => [s.sueldoLic || 0, s.sueldoPrepa || 0]);
  const maxCurva = Math.max(25000, Math.ceil((Math.max(...valsCurva, 0) + 2000) / 5000) * 5000);

  const ultimoAnioSeriePdf = d.ultimoAnio ?? (aniosSeriePdf.length > 0 ? Math.max(...aniosSeriePdf) : undefined);
  const esParcialPdf = Boolean(d.esCorteParcial && ultimoAnioSeriePdf != null && d.serieAnual.length >= 2);

  const ptsLic: { x: number; y: number; val: number; anio: number }[] = [];
  const ptsPrepa: { x: number; y: number; val: number; anio: number }[] = [];

  d.serieAnual.forEach((item, idx) => {
    const xPt = plotLeft + (idx / Math.max(1, d.serieAnual.length - 1)) * plotW;
    const etiquetaTick = esParcialPdf && item.anio === ultimoAnioSeriePdf ? `${item.anio}*` : String(item.anio);
    p1.text(etiquetaTick, xPt, chartBottom + 8, 7.5, true, C_SLATE, 'center');
    if (item.sueldoLic && item.sueldoLic > 0) {
      const yPt = chartBottom - (item.sueldoLic / maxCurva) * chartH;
      ptsLic.push({ x: xPt, y: yPt, val: item.sueldoLic, anio: item.anio });
    }
    if (item.sueldoPrepa && item.sueldoPrepa > 0) {
      const yPt = chartBottom - (item.sueldoPrepa / maxCurva) * chartH;
      ptsPrepa.push({ x: xPt, y: yPt, val: item.sueldoPrepa, anio: item.anio });
    }
  });

  if (esParcialPdf && d.serieAnual.length >= 2) {
    const xParcialLeft = plotLeft + ((d.serieAnual.length - 2) / Math.max(1, d.serieAnual.length - 1)) * plotW;
    p1.rect(xParcialLeft, chartTop, plotRight - xParcialLeft + 10, chartH, C_SLATE_LIGHT, C_BORDER, 0.5);
    const parcialNota = d.etiquetaCorteParcial ? `${ultimoAnioSeriePdf}* (${d.etiquetaCorteParcial} · Parcial)` : `${ultimoAnioSeriePdf}* (Parcial)`;
    p1.text(parcialNota, (xParcialLeft + plotRight) / 2, chartTop + 4, 6.1, true, C_SLATE, 'center');
  }

  for (let v = 0; v <= maxCurva; v += 5000) {
    const yTick = chartBottom - (v / maxCurva) * chartH;
    p1.line(gridLeft, yTick, gridRight, yTick, C_BORDER, 0.5, true);
    p1.text(`$${Math.round(v / 1000)}k`, gridLeft - 6, yTick - 3, 7.2, false, C_SLATE, 'right');
  }

  // Banda diferencial real rangoPrima entre Licenciatura y Solo preparatoria
  for (let i = 1; i < ptsLic.length; i++) {
    const licA = ptsLic[i - 1];
    const licB = ptsLic[i];
    const prepaA = ptsPrepa.find(pp => pp.anio === licA.anio);
    const prepaB = ptsPrepa.find(pp => pp.anio === licB.anio);
    if (prepaA && prepaB) {
      const esPrima = (licA.val + licB.val) >= (prepaA.val + prepaB.val);
      p1.polygon(
        [
          { x: licA.x, y: licA.y },
          { x: licB.x, y: licB.y },
          { x: prepaB.x, y: prepaB.y },
          { x: prepaA.x, y: prepaA.y }
        ],
        undefined,
        0,
        false,
        esPrima ? C_BLUE : C_ROSE,
        'GS_Alpha15'
      );
    }
  }
  p1.ops.push('/GS_Alpha100 gs');

  for (let i = 1; i < ptsPrepa.length; i++) {
    p1.line(ptsPrepa[i - 1].x, ptsPrepa[i - 1].y, ptsPrepa[i].x, ptsPrepa[i].y, C_AMBER, 1.8, true);
  }
  ptsPrepa.forEach(pt => {
    p1.circle(pt.x, pt.y, 2.3, C_AMBER_LIGHT, C_AMBER, 1.2);
  });

  for (let i = 1; i < ptsLic.length; i++) {
    const esUltimoSegmentoParcial = esParcialPdf && i === ptsLic.length - 1;
    p1.line(ptsLic[i - 1].x, ptsLic[i - 1].y, ptsLic[i].x, ptsLic[i].y, C_BLUE, 2.6, esUltimoSegmentoParcial);
  }
  ptsLic.forEach(pt => {
    p1.circle(pt.x, pt.y, 3.2, C_WHITE, C_BLUE, 1.8);
    p1.text(fmtMoney(pt.val), pt.x, pt.y - 12, 6.8, true, C_BLUE, 'center');
  });

  p1.roundedRect(120, 549, 10, 4, 1.5, C_BLUE);
  p1.text('Salario Licenciatura (Observado INEGI)', 134, 546, 7.4, true, C_BLUE);
  p1.roundedRect(310, 549, 10, 4, 1.5, C_AMBER);
  p1.text('Solo preparatoria (Región)', 324, 546, 7.4, true, C_AMBER);

  p1.roundedRect(504, 294, 314, 278, 10, C_WHITE, C_BORDER);
  p1.text('DESEMPEÑO EN 6 PILARES VS. MEDIA', 516, 304, 9.5, true, C_DARK);
  p1.text('Círculo = Esta Carrera  |  Marca negra = Media Contextual', 516, 317, 7.4, false, C_SLATE);

  const lLeft = 524;
  const lRight = 800;
  const lWidth = lRight - lLeft;
  let yPilar = 338;

  d.datosRadar.slice(0, 6).forEach(item => {
    const valCar = Math.max(0, Math.min(100, Math.round(Number(item.Carrera ?? 0))));
    const valMed = Math.max(0, Math.min(100, Math.round(Number(item['Media Contextual'] ?? 0))));
    const diff = valCar - valMed;
    const stemCol: RGB = diff >= 3 ? C_EMERALD : diff <= -3 ? C_AMBER : C_BLUE;

    p1.text(item.nombreCorto, lLeft, yPilar, 7.6, true, C_DARK);
    const diffStr = `${diff > 0 ? `+${diff}` : diff} vs. Media (${valMed})`;
    p1.text(diffStr, lRight - 36, yPilar + 0.3, 6.8, true, diff >= 3 ? C_EMERALD : diff <= -3 ? C_AMBER : C_SLATE, 'right');
    p1.text(`${valCar}/100`, lRight, yPilar - 0.2, 7.8, true, C_DARK, 'right');

    const tY = yPilar + 12.5;
    p1.roundedRect(lLeft, tY, lWidth, 5.5, 2.75, C_SLATE_LIGHT, C_BORDER, 0.4);
    [25, 50, 75].forEach(tick => {
      const xTick = lLeft + (lWidth * tick) / 100;
      p1.line(xTick, tY, xTick, tY + 5.5, C_BORDER, 0.6);
    });

    const xMed = lLeft + (lWidth * valMed) / 100;
    const xCar = lLeft + (lWidth * valCar) / 100;
    const sLeft = Math.min(xMed, xCar);
    const sWidth = Math.max(2, Math.abs(xCar - xMed));
    p1.roundedRect(sLeft, tY + 0.5, sWidth, 4.5, 2.2, stemCol);
    p1.rect(xMed - 1.1, tY - 3, 2.2, 11.5, C_DARK);
    p1.circle(xCar, tY + 2.75, 4.4, stemCol, C_WHITE, 1.4);

    yPilar += 36;
  });

  [0, 25, 50, 75, 100].forEach((tick, i) => {
    const xTick = lLeft + (lWidth * tick) / 100;
    const al = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
    p1.text(String(tick), xTick, 554, 6.8, false, C_SLATE, al);
  });

  p2.rect(0, 0, p2.W, p2.H, C_BG);

  p2.roundedRect(24, 16, 794, 40, 9, C_DARK);
  p2.text(`${d.nombre_carrera} · Radiografía Regional, Empleadores, Prestaciones y Barreras`, 36, 25, 11, true, C_WHITE);
  p2.text(`Región Activa: ${d.regionNombre} (${d.perfilEtiqueta})`, 36, 40, 8, false, [0.75, 0.82, 0.92]);

  p2.roundedRect(24, 64, 400, 226, 10, C_WHITE, C_BORDER);
  p2.text('COMPARATIVA POR MACRO-REGIÓN (SALARIO Y FORMALIDAD INEGI)', 36, 74, 8.9, true, C_DARK);
  p2.text('Termómetros de Salario (izq.) y Formalidad Oficial INEGI (der.) con marca negra de Prepa.', 36, 86, 7.0, false, C_SLATE);

  const maxSueldoReg = Math.max(
    22000,
    ...d.comparativaRegional.map(r => Math.max(r.sueldoCarrera || 0, r.sueldoPrepa || 0) * 1.15)
  );

  const cardW = 72;
  d.comparativaRegional.slice(0, 5).forEach((item, idx) => {
    const cxR = 34 + idx * 76;
    const esAct = item.nombreCorto === d.regionCorto;
    p2.roundedRect(cxR, 99, cardW, 182, 8, esAct ? C_BLUE_LIGHT : C_BG, esAct ? C_BLUE : C_BORDER, esAct ? 1.3 : 0.7);

    if (!item.celdaDisponible) {
      p2.text('Sin muestra', cxR + cardW / 2, 168, 7.5, true, C_SLATE, 'center');
      p2.text(item.nombreCorto, cxR + cardW / 2, 260, 7.8, true, C_SLATE, 'center');
    } else {
      p2.text(fmtMoney(item.sueldoCarrera), cxR + cardW / 2, 105, 8.2, true, C_DARK, 'center');
      p2.text(`${Math.round(item.premioPct) >= 0 ? `+${Math.round(item.premioPct)}%` : `${Math.round(item.premioPct)}%`} vs Prepa`, cxR + cardW / 2, 115, 6.4, true, item.premioPct >= 0 ? C_EMERALD : C_AMBER, 'center');
      p2.text(`${Math.round(item.formalidadPct)}% formal (${item.diffFormalidadPts >= 0 ? `+${Math.round(item.diffFormalidadPts)}` : Math.round(item.diffFormalidadPts)} pts)`, cxR + cardW / 2, 124, 6.2, true, C_BLUE, 'center');

      const trackTop = 136;
      const trackH = 104;
      const trackBottom = trackTop + trackH;

      const xT1 = cxR + 10;
      const wT = 22;
      p2.roundedRect(xT1, trackTop, wT, trackH, 4, C_WHITE, C_BORDER, 0.5);
      const hSal = Math.max(8, Math.min(trackH - 4, (item.sueldoCarrera / maxSueldoReg) * trackH));
      p2.roundedRect(xT1 + 2, trackBottom - hSal, wT - 4, hSal, 3, esAct ? C_BLUE : C_BLUE_SOFT);
      const yPrepaSal = trackBottom - Math.max(6, Math.min(trackH - 4, (item.sueldoPrepa / maxSueldoReg) * trackH));
      p2.rect(xT1 - 1, yPrepaSal - 1, wT + 2, 2.2, C_DARK);

      const xT2 = cxR + 40;
      p2.roundedRect(xT2, trackTop, wT, trackH, 4, C_WHITE, C_BORDER, 0.5);
      const hForm = Math.max(8, Math.min(trackH - 4, (item.formalidadPct / 100) * trackH));
      p2.roundedRect(xT2 + 2, trackBottom - hForm, wT - 4, hForm, 3, C_SKY);
      const yPrepaForm = trackBottom - Math.max(6, Math.min(trackH - 4, (item.formalidadPrepaPct / 100) * trackH));
      p2.rect(xT2 - 1, yPrepaForm - 1, wT + 2, 2.2, C_DARK);

      p2.text('$', xT1 + wT / 2, trackBottom + 2, 6.2, true, C_BLUE, 'center');
      p2.text('F%', xT2 + wT / 2, trackBottom + 2, 6.2, true, C_DARK, 'center');

      p2.text(item.nombreCorto, cxR + cardW / 2, 251, 7.8, true, esAct ? C_BLUE : C_DARK, 'center');
      p2.text(`Prepa: $${(item.sueldoPrepa / 1000).toFixed(1)}k | ${Math.round(item.formalidadPrepaPct)}%`, cxR + cardW / 2, 262, 6.1, false, C_SLATE, 'center');
    }
  });

  p2.roundedRect(434, 64, 384, 226, 10, C_WHITE, C_BORDER);
  p2.text(`CALIDAD DE OCUPACIÓN (${d.ocupadosCount.toLocaleString('es-MX')} OCUPADOS)`, 446, 73, 9.0, true, C_DARK);
  p2.text(`Desempleo: ${d.tasaDesempleo.toFixed(1)}% (${d.desempleadosCount.toLocaleString('es-MX')})`, 806, 73, 7.3, true, C_SLATE, 'right');

  const xBarOIT = 446;
  const wBarOIT = 360;
  p2.roundedRect(xBarOIT, 85, wBarOIT, 10, 4, C_SLATE_LIGHT, C_BORDER, 0.5);
  const wForm = (wBarOIT * d.tasaFormalidadPct) / 100;
  const wInf = Math.max(0, wBarOIT - wForm);

  p2.roundedRect(xBarOIT + 1, 86, Math.max(4, wForm - 2), 8, 3.5, C_SKY);
  if (wInf > 2) {
    p2.roundedRect(xBarOIT + wForm, 86, Math.max(4, wInf - 1), 8, 3.5, [0.58, 0.64, 0.72]);
  }

  const countFormalPdf = d.countFormalidadTotal ?? Math.round(d.ocupadosCount * (d.tasaFormalidadPct / 100));
  const countInfPdf = Math.max(0, d.ocupadosCount - countFormalPdf);
  const miniW = 116;
  [
    { label: 'Formalidad INEGI', pct: `${d.tasaFormalidadPct}%`, sub: `${countFormalPdf.toLocaleString('es-MX')} ocup.`, col: C_SKY, colorVal: C_DARK },
    { label: 'Informalidad laboral', pct: `${d.tasaInformalidadPct}%`, sub: `${countInfPdf.toLocaleString('es-MX')} ocup.`, col: C_SLATE, colorVal: C_DARK },
    { label: 'Empleo Estable', pct: `${d.tasaEmpleoCalidadPct}%`, sub: 'Entre asalariados', col: C_BLUE, colorVal: C_BLUE }
  ].forEach((m, idx) => {
    const mx = 446 + idx * 122;
    p2.roundedRect(mx, 98, miniW, 27, 5, C_BG, C_BORDER, 0.5);
    p2.circle(mx + 8, 104.5, 2.3, m.col);
    p2.text(m.label, mx + 14, 101, 6.5, true, C_DARK);
    p2.text(m.pct, mx + 8, 111.5, 8.8, true, m.colorVal);
    p2.text(m.sub, mx + 110, 113.5, 6.0, false, C_SLATE, 'right');
  });

  const tieneContrastePrepaPdf = d.calidadOitPrepa != null || d.desempleoPrepa != null;
  if (tieneContrastePrepaPdf) {
    const partesPrepa: string[] = [];
    if (d.calidadOitPrepa != null) {
      partesPrepa.push(`Estable ${d.calidadOitPrepa}%->${d.tasaEmpleoCalidadPct}%`);
    }
    if (d.informalidadPrepa != null) {
      partesPrepa.push(`Informal ${d.informalidadPrepa}%->${d.tasaInformalidadPct}%`);
    }
    if (d.desempleoPrepa != null) {
      partesPrepa.push(`Desemp ${d.desempleoPrepa}%->${d.tasaDesempleo.toFixed(1)}%`);
    }
    p2.roundedRect(446, 128, 360, 15, 4, C_AMBER_LIGHT, C_AMBER, 0.5);
    p2.text(`Salto vs. Solo Prepa: ${partesPrepa.join('  |  ')}`, 454, 132.5, 6.6, true, C_DARK);
  }

  p2.text('DISTRIBUCIÓN DE EMPLEADORES (100% OCUPADOS)', 446, tieneContrastePrepaPdf ? 148 : 138, 8.2, true, C_DARK);

  const empPalette: RGB[] = [
    [0.114, 0.306, 0.847],
    [0.059, 0.463, 0.431],
    [0.706, 0.325, 0.035],
    [0.278, 0.333, 0.412],
    [0.580, 0.639, 0.722]
  ];
  const listaEmp = d.empleadores.slice(0, 5);
  const yBarEmp = tieneContrastePrepaPdf ? 160 : 150;
  const xBarEmp = 446;
  const wBarEmp = 360;
  p2.roundedRect(xBarEmp, yBarEmp, wBarEmp, 9, 3.5, C_SLATE_LIGHT, C_BORDER, 0.4);
  const sumEmpPct = Math.max(1, listaEmp.reduce((a, b) => a + Math.max(0, b.value), 0));
  let curEmpX = xBarEmp;
  listaEmp.forEach((emp, i) => {
    const segW = (wBarEmp * Math.max(0, emp.value)) / sumEmpPct;
    if (segW > 0.5) {
      p2.rect(curEmpX, yBarEmp + 0.5, segW, 8, empPalette[i] || empPalette[4]);
      curEmpX += segW;
    }
  });

  const yEmpListStart = yBarEmp + 14;
  const empRowH = 21;
  listaEmp.forEach((emp, i) => {
    const ry = yEmpListStart + i * empRowH;
    p2.roundedRect(446, ry, 360, 18.5, 3.5, i % 2 === 0 ? C_BG : C_WHITE, C_BORDER, 0.45);
    p2.roundedRect(452, ry + 5.5, 7, 7, 1.5, empPalette[i] || empPalette[4]);
    p2.text(emp.name, 464, ry + 5.5, 7.0, true, C_DARK);
    const personas = Math.round(d.ocupadosCount * (emp.value / 100));
    p2.text(`${emp.value.toFixed(1)}%`, 738, ry + 5.4, 7.4, true, i === 0 ? C_BLUE : C_DARK, 'right');
    p2.text(`${personas.toLocaleString('es-MX')} ocup.`, 801, ry + 5.6, 6.7, false, C_SLATE, 'right');
  });

  const tienePrepaPrest = d.prestaciones.some(item => item.prepaVal != null);
  p2.roundedRect(24, 298, 400, 274, 10, C_WHITE, C_BORDER);
  p2.text(`ESCALERA DE PRESTACIONES EN ${d.regionCorto.toUpperCase()}`, 36, 308, 9.2, true, C_DARK);
  p2.text(
    tienePrepaPrest
      ? 'Esmeralda = Supera referencia  |  Ámbar = Rezago  |  Marca negra = Media Lic.  |  Marca ámbar = Solo Prepa'
      : 'Esmeralda = Supera media  |  Azul = En rango  |  Ámbar = Rezago  |  Marca negra = Media Lic.',
    36,
    320,
    6.7,
    false,
    C_SLATE
  );

  let yPr = 338;
  d.prestaciones.forEach(item => {
    const diff = Number((item.valor - item.mediaCtx).toFixed(1));
    p2.text(item.nombre, 36, yPr, 7.8, true, C_DARK);
    const textoDerecha =
      item.prepaVal != null
        ? `${item.valor.toFixed(1)}% (Lic: ${item.mediaCtx}% | Prepa: ${item.prepaVal.toFixed(1)}%)`
        : `${item.valor.toFixed(1)}% (${diff >= 0 ? `+${diff}%` : `${diff}%`} vs. Media ${item.mediaCtx}%)`;
    p2.text(
      textoDerecha,
      412,
      yPr,
      7.1,
      true,
      diff >= 2.0 ? C_EMERALD : diff <= -2.0 ? C_AMBER : C_SLATE,
      'right'
    );

    const bx = 36;
    const bw = 376;
    p2.roundedRect(bx, yPr + 11, bw, 7.5, 3.5, C_SLATE_LIGHT, C_BORDER, 0.4);
    const wVal = (bw * Math.max(2, Math.min(100, item.valor))) / 100;
    const colBarraPrest = diff >= 2.0 ? C_EMERALD : diff <= -2.0 ? C_AMBER : C_BLUE;
    p2.roundedRect(bx, yPr + 11, wVal, 7.5, 3.5, colBarraPrest);

    if (item.prepaVal != null) {
      const xPrepa = bx + (bw * Math.min(99, item.prepaVal)) / 100;
      p2.roundedRect(xPrepa - 1.1, yPr + 8.5, 2.2, 12.5, 1, C_AMBER);
    }

    const xMedia = bx + (bw * Math.min(99, item.mediaCtx)) / 100;
    p2.roundedRect(xMedia - 1.2, yPr + 8.5, 2.4, 12.5, 1, C_DARK);
    yPr += 36.5;
  });

  p2.roundedRect(434, 298, 384, 274, 10, C_WHITE, C_BORDER);
  p2.text('APERTURA LABORAL Y CONTACTOS', 446, 308, 9.2, true, C_DARK);
  p2.text(
    `Clasificación: ${d.barreras.cuadranteNombre} (${Math.round(d.barreras.scoreMovilidad)}% Mérito) · Izquierda de marca = menor carga`,
    446,
    320,
    7.0,
    true,
    C_BLUE
  );

  const rEst = d.rangosRieles?.estrato ?? [1.8, 3.6];
  const rNep = d.rangosRieles?.nepotismo ?? [10, 75];
  const rPlur = d.rangosRieles?.pluriempleo ?? [0, 28];
  const rDesa = d.rangosRieles?.desarraigo ?? [0, 20];
  const rHogar = d.rangosRieles?.hrsHogar ?? [0, 35];

  const rielesConfig = [
    {
      label: 'Índice de Privilegio (Estrato 1-4)',
      val: d.barreras.estrato,
      media: d.barreras.mediaEstrato,
      minEscala: rEst[0],
      maxEscala: rEst[1],
      esEstrato: true,
      valTxt: `${d.barreras.estrato.toFixed(2)} / 4`,
      mediaTxt: `${d.barreras.mediaEstrato.toFixed(2)}`,
      diff: Number((d.barreras.estrato - d.barreras.mediaEstrato).toFixed(2)),
      suf: ' pts'
    },
    {
      label: 'Redes Familiares (Nepotismo)',
      val: d.barreras.nepotismo,
      media: d.barreras.mediaNepotismo,
      minEscala: rNep[0],
      maxEscala: rNep[1],
      esEstrato: false,
      valTxt: `${d.barreras.nepotismo.toFixed(1)}%`,
      mediaTxt: `${d.barreras.mediaNepotismo.toFixed(1)}%`,
      diff: Number((d.barreras.nepotismo - d.barreras.mediaNepotismo).toFixed(1)),
      suf: '%'
    },
    {
      label: 'Pluriempleo (2+ empleos)',
      val: d.barreras.pluriempleo,
      media: d.barreras.mediaPluriempleo,
      minEscala: rPlur[0],
      maxEscala: rPlur[1],
      esEstrato: false,
      valTxt: `${d.barreras.pluriempleo.toFixed(1)}%`,
      mediaTxt: `${d.barreras.mediaPluriempleo.toFixed(1)}%`,
      diff: Number((d.barreras.pluriempleo - d.barreras.mediaPluriempleo).toFixed(1)),
      suf: '%'
    },
    {
      label: 'Migración Forzada (Desarraigo)',
      val: d.barreras.desarraigo,
      media: d.barreras.mediaDesarraigo,
      minEscala: rDesa[0],
      maxEscala: rDesa[1],
      esEstrato: false,
      valTxt: `${d.barreras.desarraigo.toFixed(1)}%`,
      mediaTxt: `${d.barreras.mediaDesarraigo.toFixed(1)}%`,
      diff: Number((d.barreras.desarraigo - d.barreras.mediaDesarraigo).toFixed(1)),
      suf: '%'
    },
    {
      label: 'Trabajo Doméstico (Doble Jornada)',
      val: d.barreras.hrsHogar,
      media: d.barreras.mediaHrsHogar,
      minEscala: rHogar[0],
      maxEscala: rHogar[1],
      esEstrato: false,
      valTxt: `${d.barreras.hrsHogar.toFixed(1)} hrs`,
      mediaTxt: `${d.barreras.mediaHrsHogar.toFixed(1)} hrs`,
      diff: Number((d.barreras.hrsHogar - d.barreras.mediaHrsHogar).toFixed(1)),
      suf: ' hrs'
    }
  ];

  let yBar = 336;
  const rxLeft = 446;
  const rxW = 360;

  rielesConfig.forEach(b => {
    p2.text(b.label, rxLeft, yBar, 7.6, true, C_DARK);
    const diffStr = `${b.diff > 0 ? `+${b.diff}` : b.diff}${b.suf} vs. Media (${b.mediaTxt})`;
    p2.text(diffStr, 742, yBar, 7.0, true, b.diff <= 0 ? C_EMERALD : C_AMBER, 'right');
    p2.text(b.valTxt, 806, yBar, 8.0, true, C_DARK, 'right');

    const trackY = yBar + 11;
    p2.roundedRect(rxLeft, trackY, rxW, 5, 2.5, C_SLATE_LIGHT, C_BORDER, 0.4);

    // Misma escala lineal real asimétrica de la web
    const minRealBase = b.esEstrato ? Math.min(1, b.minEscala) : Math.min(0, b.minEscala);
    const minRiel = Math.min(minRealBase, b.val, b.media);
    const maxRiel = Math.max(b.maxEscala, b.val, b.media);
    const spanRiel = Math.max(maxRiel - minRiel, b.esEstrato ? 0.5 : 5);
    const posMedia = Math.max(0.02, Math.min(0.98, (b.media - minRiel) / spanRiel));
    const posNodo = Math.max(0.02, Math.min(0.98, (b.val - minRiel) / spanRiel));

    const mediaX = rxLeft + posMedia * rxW;
    const nodeX = rxLeft + posNodo * rxW;
    const stemLeft = Math.min(mediaX, nodeX);
    const stemW = Math.max(2, Math.abs(nodeX - mediaX));
    const colRiel = b.diff <= 0 ? C_EMERALD : C_AMBER;

    p2.roundedRect(stemLeft, trackY + 0.5, stemW, 4, 2, colRiel);
    p2.rect(mediaX - 1, trackY - 2.5, 2, 10, C_DARK);
    p2.circle(nodeX, trackY + 2.5, 4.2, colRiel, C_WHITE, 1.3);

    yBar += 34;
  });

  const maxEscalaHO = Math.max(
    20,
    Math.ceil((Math.max(d.barreras.homeOffice, d.barreras.mediaHomeOffice) * 1.15) / 5) * 5
  );
  const maxEscalaMT = Math.max(
    46,
    Math.ceil((Math.max(d.barreras.medioTiempo, d.barreras.mediaMedioTiempo) * 1.15) / 5) * 5
  );

  const modW = 175;
  p2.roundedRect(446, 514, modW, 46, 7, C_BG, C_BORDER, 0.6);
  p2.text('TRABAJO DESDE CASA (ENOE)', 454, 521, 6.8, true, C_BLUE);
  p2.text(`${d.barreras.homeOffice.toFixed(1)}%`, 613, 520, 8.5, true, C_DARK, 'right');
  p2.roundedRect(454, 533, 159, 6, 3, C_WHITE, C_BORDER, 0.4);
  p2.roundedRect(454, 533, (159 * Math.min(maxEscalaHO, d.barreras.homeOffice)) / maxEscalaHO, 6, 3, C_BLUE);
  p2.rect(454 + (159 * Math.min(maxEscalaHO, d.barreras.mediaHomeOffice)) / maxEscalaHO - 1, 531.5, 2, 9, C_DARK);
  p2.text(`Marca negra (Media): ${d.barreras.mediaHomeOffice}%`, 454, 545, 6.3, false, C_SLATE);

  p2.roundedRect(631, 514, modW, 46, 7, C_BG, C_BORDER, 0.6);
  p2.text('MEDIO TIEMPO (<30H SEMANALES)', 639, 521, 6.8, true, C_SLATE);
  p2.text(`${d.barreras.medioTiempo.toFixed(1)}%`, 798, 520, 8.5, true, C_DARK, 'right');
  p2.roundedRect(639, 533, 159, 6, 3, C_WHITE, C_BORDER, 0.4);
  p2.roundedRect(639, 533, (159 * Math.min(maxEscalaMT, d.barreras.medioTiempo)) / maxEscalaMT, 6, 3, C_SLATE);
  p2.rect(639 + (159 * Math.min(maxEscalaMT, d.barreras.mediaMedioTiempo)) / maxEscalaMT - 1, 531.5, 2, 9, C_DARK);
  p2.text(`Marca negra (Media): ${d.barreras.mediaMedioTiempo}%`, 639, 545, 6.3, false, C_SLATE);

  const pieV11Partes: string[] = [
    `Formalidad Oficial INEGI: ${d.tasaFormalidadPct}%`,
    `ANUIES Admisión/Titulación: ${d.tasaAdmisionAnuies != null ? `${d.tasaAdmisionAnuies}%` : 'Sin registro'} / ${d.tasaTitulacionAnuies != null ? `${d.tasaTitulacionAnuies}%` : 'Sin registro'}`,
    d.costosOcultosTexto
      ? (d.costosOcultosTexto.startsWith('Carga Oculta:') ? d.costosOcultosTexto : `Carga Oculta: ${d.costosOcultosTexto}`)
      : ''
  ].filter(Boolean);
  if (pieV11Partes.length > 0) {
    p2.text(pieV11Partes.join('  |  '), 24, 579, 6.7, true, C_SLATE);
  }

  // PÁGINA 3: RADIOGRAFÍA DE COSTOS OCULTOS (2026) Y RIESGO FRENTE A IA EN MÉXICO
  if (d.costosOcultosDetalle) {
    const det = d.costosOcultosDetalle;
    const p3 = new VectorPageCanvas();
    paginas.push(p3);
    p3.rect(0, 0, p3.W, p3.H, C_BG);

    p3.roundedRect(24, 16, 794, 40, 9, C_DARK);
    p3.text(`${d.nombre_carrera} · Costos Ocultos en México (2026) y Riesgo frente a IA`, 36, 25, 10.6, true, C_WHITE);
    p3.text(`Región Activa: ${d.regionNombre} (${d.perfilEtiqueta})`, 36, 40, 8, false, [0.75, 0.82, 0.92]);

    const Y_MAX_P3 = 546;

    // Columna Izquierda (Costos Ocultos)
    p3.roundedRect(24, 64, 486, 492, 10, C_WHITE, C_BORDER);
    p3.text('RADIOGRAFÍA DE COSTOS OCULTOS EN MÉXICO (2026)', 36, 74, 8.9, true, C_DARK);
    p3.text('Equipo, software, materiales, uniformes y prácticas fuera de la colegiatura.', 36, 86, 6.9, false, C_SLATE);

    const badgeCargaCol: RGB = det.indiceCarga >= 75 ? C_ROSE : det.indiceCarga >= 45 ? C_AMBER : C_EMERALD;
    const badgeCargaBg: RGB = det.indiceCarga >= 75 ? [1.0, 0.945, 0.949] : det.indiceCarga >= 45 ? C_AMBER_LIGHT : C_EMERALD_LIGHT;
    const cargaTxt = `Carga Oculta ${det.indiceCarga}/100 · ${det.categoriaCarga}`;
    p3.roundedRect(354, 72, 144, 18, 4.5, badgeCargaBg, badgeCargaCol, 0.6);
    p3.text(cargaTxt, 426, 77.5, 6.9, true, badgeCargaCol, 'center');

    const kBoxes = [
      {
        titulo: 'Inversión Inicial',
        valor: `${fmtMoneyShortPdf(det.invInicialMin)}-${fmtMoneyShortPdf(det.invInicialMax)}`,
        sub: 'Equipo base',
        fill: C_BG,
        stroke: C_BORDER,
        titleCol: C_SLATE,
        valCol: C_DARK
      },
      {
        titulo: 'Gasto Semestral',
        valor: `${fmtMoneyShortPdf(det.gastoSemMin)}-${fmtMoneyShortPdf(det.gastoSemMax)}`,
        sub: 'Por semestre',
        fill: C_BG,
        stroke: C_BORDER,
        titleCol: C_SLATE,
        valCol: C_DARK
      },
      {
        titulo: 'Total Estándar',
        valor: `${fmtMoneyShortPdf(det.totalEstMin)}-${fmtMoneyShortPdf(det.totalEstMax)}`,
        sub: 'Carrera completa',
        fill: C_DARK,
        stroke: C_DARK,
        titleCol: C_BLUE_SOFT,
        valCol: C_WHITE
      },
      {
        titulo: `Supervivencia (-${det.ahorroPct}%)`,
        valor: `${fmtMoneyShortPdf(det.totalSupMin)}-${fmtMoneyShortPdf(det.totalSupMax)}`,
        sub: 'Con ahorro MX',
        fill: C_EMERALD_LIGHT,
        stroke: C_EMERALD,
        titleCol: C_EMERALD,
        valCol: C_DARK
      }
    ];
    kBoxes.forEach((kb, idx) => {
      const bx = 36 + idx * 117.5;
      p3.roundedRect(bx, 100, 111.5, 40, 6, kb.fill, kb.stroke, 0.6);
      p3.text(kb.titulo, bx + 7, 105.5, 6.4, true, kb.titleCol);
      p3.text(kb.valor, bx + 7, 116.5, 8.6, true, kb.valCol);
      p3.text(kb.sub, bx + 7, 129.5, 6.1, false, kb.fill === C_DARK ? [0.80, 0.85, 0.92] : C_SLATE);
    });

    p3.text('QUÉ VAS A NECESITAR', 36, 148, 7.6, true, C_DARK);

    const reqCajas = [
      {
        titulo: 'TECNOLOGÍA Y SOFTWARE',
        items: splitListaPipePdf(det.reqTecnologia),
        fallback: 'Sin requerimientos especializados.',
        colTit: C_BLUE
      },
      {
        titulo: 'MATERIALES E INSTRUMENTAL',
        items: splitListaPipePdf(det.reqMateriales),
        fallback: 'Bibliografía y materiales estándar.',
        colTit: C_DARK
      },
      {
        titulo: 'UNIFORMES Y BIOSEGURIDAD',
        items: splitListaPipePdf(det.reqUniformes),
        fallback: 'No requiere equipo de protección específico.',
        colTit: C_DARK
      },
      {
        titulo: 'PRÁCTICAS Y SALIDAS DE CAMPO',
        items: splitListaPipePdf(det.reqPracticas),
        fallback: 'Sin gastos extraordinarios de campo.',
        colTit: C_DARK
      }
    ].map(c => {
      const esNoAplica = c.items.length === 0 || (c.items.length === 1 && /^No requiere\b/i.test(c.items[0]));
      const lista = c.items.length > 0 ? c.items : [c.fallback];
      const wrappedItems = lista.map(it => wrapTextByChars(it, esNoAplica ? 64 : 60));
      const totalLines = wrappedItems.reduce((acc, lines) => acc + lines.length, 0);
      const h = 21 + totalLines * 8.1 + Math.max(0, wrappedItems.length - 1) * 1.8 + 4;
      return { ...c, esNoAplica, wrappedItems, h };
    });

    let yReqRow = 159;
    for (let r = 0; r < 2; r++) {
      const cIzq = reqCajas[r * 2];
      const cDer = reqCajas[r * 2 + 1];
      const rowH = Math.max(cIzq.h, cDer.h);
      [
        { caja: cIzq, x: 36 },
        { caja: cDer, x: 270 }
      ].forEach(({ caja, x }) => {
        p3.roundedRect(x, yReqRow, 228, rowH, 5.5, C_BG, C_BORDER, 0.5);
        p3.text(caja.titulo, x + 7, yReqRow + 5.5, 6.4, true, caja.colTit);
        let yIt = yReqRow + 17;
        caja.wrappedItems.forEach(lines => {
          if (!caja.esNoAplica) {
            p3.circle(x + 9.5, yIt + 2.8, 1.3, C_BLUE);
          }
          const textX = caja.esNoAplica ? x + 7 : x + 14;
          const textCol = caja.esNoAplica ? C_SLATE : C_DARK;
          lines.forEach(ln => {
            p3.text(ln, textX, yIt, 6.5, false, textCol);
            yIt += 8.1;
          });
          yIt += 1.8;
        });
      });
      yReqRow += rowH + 5;
    }

    const yReparto = yReqRow + 4;
    p3.roundedRect(36, yReparto, 462, Math.max(40, Y_MAX_P3 - yReparto), 6, C_BG, C_BORDER, 0.5);
    p3.text('CÓMO SE REPARTE EL GASTO', 44, yReparto + 6, 7.2, true, C_DARK);

    const parrafosReparto = splitParrafosPdf(det.explicacionExtendida);
    let yTxtRep = yReparto + 18;
    const overflowReparto: string[] = [];

    parrafosReparto.forEach(par => {
      const lines = wrapTextByChars(par, 128);
      if (overflowReparto.length > 0) {
        overflowReparto.push(par);
        return;
      }
      for (let i = 0; i < lines.length; i++) {
        if (yTxtRep + 8.6 <= Y_MAX_P3 - 4) {
          p3.text(lines[i], 44, yTxtRep, 6.7, false, C_DARK);
          yTxtRep += 8.6;
        } else {
          overflowReparto.push(lines.slice(i).join(' '));
          break;
        }
      }
      yTxtRep += 5.0;
    });

    // Columna Derecha (Riesgo frente a IA en México)
    p3.roundedRect(520, 64, 298, 492, 10, C_WHITE, C_BORDER);
    p3.text('RIESGO FRENTE A IA EN MÉXICO', 532, 74, 8.9, true, C_DARK);
    p3.text('Evaluado con 7 factores del mercado laboral mexicano.', 532, 86, 6.9, false, C_SLATE);

    const colIA: RGB = d.riesgoIA <= 40 ? C_EMERALD : d.riesgoIA <= 60 ? C_AMBER : C_ROSE;
    const bgIA: RGB = d.riesgoIA <= 40 ? C_EMERALD_LIGHT : d.riesgoIA <= 60 ? C_AMBER_LIGHT : [1.0, 0.945, 0.949];
    p3.roundedRect(532, 100, 274, 38, 6, C_BG, C_BORDER, 0.6);
    p3.text('Nivel de exposición', 540, 105, 6.5, true, C_SLATE);
    p3.text(`${d.riesgoIA}/100`, 540, 114.5, 13.5, true, C_DARK);
    p3.text('A mayor puntaje, mayor riesgo', 592, 119.5, 6.3, false, C_SLATE);

    const etiqIA = det.categoriaRiesgoIA || (d.riesgoIA <= 20 ? 'Bajo Riesgo' : d.riesgoIA <= 60 ? 'Riesgo Moderado' : 'Alto Riesgo');
    p3.roundedRect(698, 107, 100, 18, 4.5, bgIA, colIA, 0.6);
    p3.text(etiqIA, 748, 112.5, 6.8, true, colIA, 'center');

    p3.roundedRect(532, 143, 274, 6, 3, C_SLATE_LIGHT, C_BORDER, 0.4);
    p3.roundedRect(532, 143, Math.max(12, (274 * Math.min(100, d.riesgoIA)) / 100), 6, 3, colIA);

    p3.text('POR QUÉ TIENE ESTA CALIFICACIÓN EN MÉXICO', 532, 157, 7.2, true, C_DARK);
    const parrafosIA = splitParrafosPdf(det.justificacionIAMx || 'Evaluación calibrada para el mercado mexicano.');
    let yIA = 169;
    const overflowIA: string[] = [];
    const maxYIA = Y_MAX_P3 - 48;

    parrafosIA.forEach(par => {
      const lines = wrapTextByChars(par, 77);
      for (let i = 0; i < lines.length; i++) {
        if (yIA + 8.6 <= maxYIA) {
          p3.text(lines[i], 532, yIA, 6.85, false, C_DARK);
          yIA += 8.6;
        } else {
          overflowIA.push(lines.slice(i).join(' '));
          break;
        }
      }
      yIA += 4.5;
    });

    const yFootIA = Math.min(maxYIA + 3, yIA + 1);
    p3.line(532, yFootIA, 806, yFootIA, C_BORDER, 0.5);
    const footLinesIA = wrapTextByChars(
      '7 factores evaluados en México: cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía. Evaluación normativa y tecnológica actualizada a diciembre de 2026 (independiente del corte numérico ENOE).',
      78
    );
    footLinesIA.forEach((ln, li) => {
      p3.text(ln, 532, yFootIA + 5 + li * 7.8, 6.2, false, C_SLATE);
    });

    const notaTransparenciaLines = wrapTextByChars(
      'Nota de transparencia: Estimación de precios y tarifas vigentes en México (2026) aparte de los microdatos oficiales ENOE (INEGI) y ANUIES. Excluye colegiatura, renta, transporte diario y útiles escolares comunes (libretas o plumas), y el equipamiento exacto cambia según cada universidad y sede de prácticas.',
      215
    );
    notaTransparenciaLines.slice(0, 2).forEach((ln, li) => {
      p3.text(ln, 24, 564 + li * 8.2, 6.3, false, C_SLATE);
    });

    if (overflowReparto.length > 0 || overflowIA.length > 0) {
      const p4 = new VectorPageCanvas();
      paginas.push(p4);
      p4.rect(0, 0, p4.W, p4.H, C_BG);
      p4.roundedRect(24, 16, 794, 40, 9, C_DARK);
      p4.text(`${d.nombre_carrera} (CVE: ${d.cve_carrera}) · Continuación de Costos Ocultos y Riesgo frente a IA`, 36, 25, 10.6, true, C_WHITE);
      p4.text(`Región Activa: ${d.regionNombre} (${d.perfilEtiqueta})`, 36, 40, 8, false, [0.75, 0.82, 0.92]);

      p4.roundedRect(24, 64, 390, 498, 10, C_WHITE, C_BORDER);
      p4.text('CÓMO SE REPARTE EL GASTO (CONTINUACIÓN)', 36, 76, 8.6, true, C_DARK);
      let y4L = 94;
      overflowReparto.forEach(txt => {
        wrapTextByChars(txt, 98).forEach(ln => {
          if (y4L <= 548) {
            p4.text(ln, 36, y4L, 7.2, false, C_DARK);
            y4L += 9.8;
          }
        });
        y4L += 5;
      });

      p4.roundedRect(426, 64, 392, 498, 10, C_WHITE, C_BORDER);
      p4.text('RIESGO FRENTE A IA EN MÉXICO (CONTINUACIÓN)', 438, 76, 8.6, true, C_DARK);
      let y4R = 94;
      overflowIA.forEach(txt => {
        wrapTextByChars(txt, 98).forEach(ln => {
          if (y4R <= 548) {
            p4.text(ln, 438, y4R, 7.2, false, C_DARK);
            y4R += 9.8;
          }
        });
        y4R += 5;
      });
    }
  }

  paginas.forEach((pg, idx) => {
    pg.text(`PÁGINA ${idx + 1} / ${paginas.length}`, 804, 26, 8.5, true, [0.58, 0.77, 0.99], 'right');
  });

  return paginas;
}

export function generarBytesReporteCarreraPDF(d: ReporteCarreraPDFPayload): Uint8Array {
  return buildPdfBytes(construirPaginasReporteCarreraPDF(d));
}

export function descargarReporteCarreraPDF(d: ReporteCarreraPDFPayload) {
  triggerDownloadPdf(generarBytesReporteCarreraPDF(d), d.nombreArchivo);
}

// ============================================================================
// GENERADOR PDF VECTORIAL PARA EL COMPARADOR CARA A CARA (VERSUS)
// ============================================================================
export interface ComparativaVersusPDFPayload {
  regionNombre: string;
  regionCorto: string;
  perfilEtiqueta: string;
  sueldoPrepa: number;
  pilaresMediosRegionales?: Partial<Record<ClavePilarDataROI, number>> | null;
  carreras: {
    cve_carrera: string;
    nombre_carrera: string;
    sinMuestraContexto?: boolean;
    scoreDataROI?: number;
    sueldo_esperado: number;
    premioVsPrepaPct: number;
    roiPublica: number | null;
    roiPrivada: number | null;
    costoEquipo: number;
    tasaCalidadOIT: number;
    tasaDesempleo: number;
    saturacionPct: number;
    meritoPct: number;
    blindajeIA: number;
    empleoUnicoPct: number;
    sectorPrincipal: string;
    canastasBasicas?: number | null;
    sueldoJoven22_29?: number | null;
    formalidadInegiPct?: number | null;
    admisionAnuiesPct?: number | null;
    titulacionAnuiesPct?: number | null;
    indiceCargaOculta?: number | null;
    costosOcultosResumenTxt?: string | null;
    tipoExposicionIA?: string | null;
    pilaresRadar: Partial<Record<ClavePilarDataROI, number>> & Record<string, number>;
    sueldosPorRegion: Record<string, number | null>;
  }[];
  nombreArchivo: string;
}

const C_MAGENTA_DALTONICO: RGB = [0.745, 0.094, 0.365];
const C_ORANGE_DALTONICO: RGB = [0.761, 0.255, 0.047];

export function generarBytesComparativaVersusPDF(v: ComparativaVersusPDFPayload): Uint8Array {
  const p = new VectorPageCanvas();
  p.rect(0, 0, p.W, p.H, C_BG);

  p.roundedRect(24, 18, 794, 46, 10, C_DARK);
  p.text(`COMPARADOR EJECUTIVO CARA A CARA · ${v.regionCorto.toUpperCase()} (${v.perfilEtiqueta.toUpperCase()})`, 36, 26, 8.5, true, [0.58, 0.77, 0.99]);
  p.text('Contraste Directo de Indicadores, Calificación DataROI (0-100) y Retorno de Inversión', 36, 40, 13.5, true, C_WHITE);
  p.text('DATAROI MÉXICO', 804, 34, 9, true, [0.58, 0.77, 0.99], 'right');

  const coloresRGB: RGB[] = [C_BLUE, C_MAGENTA_DALTONICO, C_ORANGE_DALTONICO];

  p.roundedRect(24, 72, 430, 195, 10, C_WHITE, C_BORDER);
  p.text(`DESEMPEÑO EN 6 PILARES (0-100) · ${v.regionCorto.toUpperCase()}`, 36, 80, 8.8, true, C_DARK);
  if (v.pilaresMediosRegionales) {
    p.rect(368, 81.5, 1.8, 7.5, C_DARK);
    p.text(`Promedio ${v.regionCorto}`, 373, 81, 6.7, true, C_DARK);
  }

  // Tarjetas compactas de leyenda en fila horizontal superior (con forma geométrica)
  const pillW = (406 - (v.carreras.length - 1) * 6) / Math.max(1, v.carreras.length);
  v.carreras.forEach((c, idx) => {
    const px = 36 + idx * (pillW + 6);
    const col = coloresRGB[idx] || coloresRGB[0];
    p.roundedRect(px, 93, pillW, 20, 4.5, C_BG, col, 0.9);
    const mx = px + 8;
    const my = 100.5;
    if (idx === 0) {
      p.circle(mx, my, 2.7, col);
    } else if (idx === 1) {
      p.rect(mx - 2.5, my - 2.5, 5, 5, col);
    } else {
      p.polygon(
        [
          { x: mx, y: my - 3.2 },
          { x: mx + 3.2, y: my },
          { x: mx, y: my + 3.2 },
          { x: mx - 3.2, y: my }
        ],
        undefined,
        0,
        false,
        col
      );
    }
    const maxCh = v.carreras.length === 3 ? 20 : 32;
    const nomPill = c.nombre_carrera.length > maxCh ? c.nombre_carrera.slice(0, maxCh - 2) + '...' : c.nombre_carrera;
    p.text(nomPill, px + 14, 95.5, 6.4, true, C_DARK);
    if (c.sinMuestraContexto) {
      p.text('Sin muestra en región', px + 14, 103.5, 5.9, true, C_AMBER);
    } else {
      const pEntero = Math.round(c.premioVsPrepaPct);
      const scStr = c.scoreDataROI != null ? `Calif: ${Math.round(c.scoreDataROI)}` : '';
      p.text(`${fmtMoney(c.sueldo_esperado)} (${pEntero >= 0 ? `+${pEntero}%` : `${pEntero}%`})${scStr ? ` · ${scStr}` : ''}`, px + 14, 103.5, 5.8, true, col);
    }
  });

  // 6 Carriles Horizontales comparativos (reemplaza Radar hexagonal)
  const carrerasValidasPilares = v.carreras
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) => !c.sinMuestraContexto);

  const trackStart = 140;
  const trackW = 240;
  let yPilarVersus = 119;

  PILARES_DATAROI_DEF.forEach((pilar) => {
    const nombreCorto =
      pilar.key === 'calidadOIT'
        ? 'Empleo Estable'
        : pilar.key === 'blindajeFuturo'
          ? 'Blindaje IA / Tend.'
          : pilar.corto;
    p.text(nombreCorto, 36, yPilarVersus + 2.5, 6.9, true, C_DARK);
    p.text(`Peso ${pilar.pesoPct}%`, 36, yPilarVersus + 10.5, 5.8, false, C_SLATE);

    p.roundedRect(trackStart, yPilarVersus + 1, trackW, 17, 3.5, C_BG, C_BORDER, 0.5);
    [25, 50, 75].forEach(tick => {
      const tx = trackStart + (trackW * tick) / 100;
      p.line(tx, yPilarVersus + 1, tx, yPilarVersus + 18, C_BORDER, 0.5);
    });

    const mediaValRaw = v.pilaresMediosRegionales?.[pilar.key];
    if (typeof mediaValRaw === 'number' && Number.isFinite(mediaValRaw)) {
      const mClamped = Math.max(0, Math.min(100, Math.round(mediaValRaw)));
      const xm = trackStart + (trackW * mClamped) / 100;
      p.rect(xm - 0.9, yPilarVersus - 0.5, 1.8, 20, C_DARK);
    }

    if (carrerasValidasPilares.length === 0) {
      p.text('Sin muestra en región', trackStart + trackW / 2, yPilarVersus + 6.5, 6.2, true, C_AMBER, 'center');
    } else {
      const totalV = carrerasValidasPilares.length;
      const laneSpan = 12;
      const stepY = totalV === 1 ? 0 : laneSpan / (totalV - 1);
      const yBaseSub = totalV === 1 ? yPilarVersus + 9.5 : yPilarVersus + 3.5;

      carrerasValidasPilares.forEach(({ c, idx }, k) => {
        const rawVal = c.pilaresRadar?.[pilar.key] ?? c.pilaresRadar?.[pilar.corto] ?? c.pilaresRadar?.[pilar.label];
        const val = Math.max(0, Math.min(100, Math.round(Number(rawVal ?? 50))));
        const col = coloresRGB[idx] || coloresRGB[0];
        const subCy = yBaseSub + k * stepY;
        const barW = Math.max(2, (trackW * val) / 100);
        const mx = trackStart + (trackW * val) / 100;

        p.rect(trackStart + 0.5, subCy - 1.0, Math.max(1.5, barW - 0.5), 2.0, col);
        if (idx === 0) {
          p.circle(mx, subCy, 2.3, col, C_WHITE, 0.7);
        } else if (idx === 1) {
          p.rect(mx - 2.1, subCy - 2.1, 4.2, 4.2, col, C_WHITE, 0.7);
        } else {
          p.polygon(
            [
              { x: mx, y: subCy - 2.6 },
              { x: mx + 2.6, y: subCy },
              { x: mx, y: subCy + 2.6 },
              { x: mx - 2.6, y: subCy }
            ],
            C_WHITE,
            0.7,
            false,
            col
          );
        }
      });

      const scoreStrX = 386;
      const stepText = (444 - scoreStrX) / Math.max(1, v.carreras.length);
      v.carreras.forEach((c, idx) => {
        const xVal = scoreStrX + idx * stepText + stepText / 2;
        if (c.sinMuestraContexto) {
          p.text('N/D', xVal, yPilarVersus + 6, 6.2, false, C_SLATE, 'center');
        } else {
          const rawVal = c.pilaresRadar?.[pilar.key] ?? c.pilaresRadar?.[pilar.corto] ?? c.pilaresRadar?.[pilar.label];
          const val = Math.max(0, Math.min(100, Math.round(Number(rawVal ?? 50))));
          p.text(String(val), xVal, yPilarVersus + 5.5, 6.7, true, coloresRGB[idx] || C_DARK, 'center');
        }
      });
    }

    yPilarVersus += 22.0;
  });

  [0, 25, 50, 75, 100].forEach((tick, i) => {
    const xTick = trackStart + (trackW * tick) / 100;
    const al = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
    p.text(String(tick), xTick, 254, 6.3, true, C_SLATE, al);
  });

  p.roundedRect(462, 72, 356, 195, 10, C_WHITE, C_BORDER);
  p.text('COMPARATIVA SALARIAL EN LAS 5 MACRO-REGIONES', 474, 82, 9, true, C_DARK);
  p.text('Sueldo mensual consolidado (MXN). Recuadro punteado (—) = Sin dato suficiente.', 474, 94, 6.8, false, C_SLATE);

  const regs = [
    { key: 'norte', label: 'Norte' },
    { key: 'noroeste', label: 'Noroeste' },
    { key: 'bajio', label: 'Bajío-Occ.' },
    { key: 'centro', label: 'Centro' },
    { key: 'sur', label: 'Sur-Sureste' }
  ];

  const bLeft = 502;
  const bRight = 804;
  const bTop = 114;
  const bBottom = 242;
  const bH = bBottom - bTop;

  const todosSueldosRegPdf = v.carreras.flatMap(c =>
    Object.values(c.sueldosPorRegion || {}).filter((n): n is number => typeof n === 'number' && n > 0)
  );
  const maxObsRegPdf = todosSueldosRegPdf.length > 0 ? Math.max(...todosSueldosRegPdf) : 22000;
  const maxSalReg = Math.max(25000, Math.ceil((maxObsRegPdf + 2000) / 5000) * 5000);

  for (let tickVal = 0; tickVal <= maxSalReg; tickVal += 5000) {
    const yG = bBottom - (tickVal / maxSalReg) * bH;
    p.line(bLeft, yG, bRight, yG, C_BORDER, 0.5, true);
    p.text(`$${Math.round(tickVal / 1000)}k`, bLeft - 5, yG - 3, 6.7, false, C_SLATE, 'right');
  }

  const groupW = (bRight - bLeft) / regs.length;
  regs.forEach((rObj, rIdx) => {
    const gx = bLeft + rIdx * groupW + 8;
    const barW = Math.min(14, (groupW - 16) / v.carreras.length);
    v.carreras.forEach((c, cIdx) => {
      const sVal = c.sueldosPorRegion[rObj.key];
      const bx = gx + cIdx * (barW + 2);
      if (sVal && sVal > 0) {
        const hBar = Math.min(bH, (sVal / maxSalReg) * bH);
        p.roundedRect(bx, bBottom - hBar, barW, hBar, 2.5, coloresRGB[cIdx]);
      } else {
        // Rectángulo punteado para regiones sin muestra directa
        const hNull = 14;
        p.polygon(
          [
            { x: bx, y: bBottom - hNull },
            { x: bx + barW, y: bBottom - hNull },
            { x: bx + barW, y: bBottom },
            { x: bx, y: bBottom }
          ],
          coloresRGB[cIdx],
          0.9,
          true,
          C_BG
        );
        p.text('—', bx + barW / 2, bBottom - 10, 6.2, true, coloresRGB[cIdx], 'center');
      }
    });
    p.text(rObj.label, gx + (v.carreras.length * barW) / 2, bBottom + 6, 7.0, true, C_DARK, 'center');
  });

  p.roundedRect(24, 275, 794, 298, 8, C_WHITE, C_BORDER);
  p.rect(24, 275, 794, 24, C_DARK);

  const colIndW = 214;
  const colCarW = (794 - colIndW) / v.carreras.length;
  p.text('INDICADOR AUDITADO', 34, 283, 8, true, C_WHITE);

  const maxCharsHdr = v.carreras.length >= 3 ? 38 : 48;
  v.carreras.forEach((c, idx) => {
    const xCol = 24 + colIndW + idx * colCarW;
    p.roundedRect(xCol + 8, 283, 7, 7, 2, coloresRGB[idx]);
    const nomCorto = c.nombre_carrera.length > maxCharsHdr ? c.nombre_carrera.slice(0, maxCharsHdr - 2) + '...' : c.nombre_carrera;
    p.text(nomCorto, xCol + 19, 283.3, v.carreras.length >= 3 ? 7.1 : 7.8, true, C_WHITE);
  });

  const filasTabla: {
    label: string;
    vals: number[];
    fmt: (n: number, idx: number) => string;
    mejorAlto: boolean;
    invalido: number;
  }[] = [
    {
      label: 'Calificación DataROI (0–100)',
      vals: v.carreras.map(c => Math.round(Number(c.scoreDataROI ?? 60))),
      fmt: (n: number) => `${Math.round(n)} / 100 pts`,
      mejorAlto: true,
      invalido: Infinity
    },
    {
      label: 'Salario Mensual Consolidado',
      vals: v.carreras.map(c => c.sueldo_esperado),
      fmt: (n: number) => `${fmtMoney(n)} / mes`,
      mejorAlto: true,
      invalido: Infinity
    },
    {
      label: 'Canastas Básicas Urbanas (INEGI)',
      vals: v.carreras.map(c => (c.canastasBasicas != null ? c.canastasBasicas : -999)),
      fmt: (n: number) => (n < 0 ? 'Sin dato' : `${n.toFixed(1)} canastas`),
      mejorAlto: true,
      invalido: -900
    },
    {
      label: 'Salario Joven (22–29 años)',
      vals: v.carreras.map(c => (c.sueldoJoven22_29 != null ? c.sueldoJoven22_29 : -999)),
      fmt: (n: number) => (n < 0 ? 'Sin dato suficiente' : `${fmtMoney(n)} / mes`),
      mejorAlto: true,
      invalido: -900
    },
    {
      label: 'Prima Salarial vs. Preparatoria',
      vals: v.carreras.map(c => Math.round(c.premioVsPrepaPct)),
      fmt: (n: number) => `${n >= 0 ? `+${n}%` : `${n}%`} vs. Prepa`,
      mejorAlto: true,
      invalido: Infinity
    },
    {
      label: 'Retorno de Inversión (Univ. Pública)',
      vals: v.carreras.map(c => c.roiPublica ?? 999),
      fmt: (n: number) => (n >= 900 ? 'Sin retorno' : n === 1 ? '1 año' : `${n} años`),
      mejorAlto: false,
      invalido: 900
    },
    {
      label: 'Empleo Estable con Prestaciones',
      vals: v.carreras.map(c => Math.round(c.tasaCalidadOIT)),
      fmt: (n: number) => `${n}% (asalariados)`,
      mejorAlto: true,
      invalido: Infinity
    },
    {
      label: 'Formalidad Oficial INEGI',
      vals: v.carreras.map(c => (c.formalidadInegiPct != null ? c.formalidadInegiPct : 999)),
      fmt: (n: number) => (n >= 900 ? 'Sin dato' : `${n.toFixed(1)}%`),
      mejorAlto: true,
      invalido: 900
    },
    {
      label: 'Tasa de Desempleo Abierto',
      vals: v.carreras.map(c => c.tasaDesempleo),
      fmt: (n: number) => `${n.toFixed(1)}%`,
      mejorAlto: false,
      invalido: Infinity
    },
    {
      label: 'Índice de Saturación ANUIES',
      vals: v.carreras.map(c => c.saturacionPct),
      fmt: (n: number) => `${n}%`,
      mejorAlto: false,
      invalido: Infinity
    },
    {
      label: 'Admisión y Titulación ANUIES',
      vals: v.carreras.map(c => (c.admisionAnuiesPct != null ? c.admisionAnuiesPct : 999)),
      fmt: (_n: number, idx: number) => {
        const car = v.carreras[idx];
        const a = car?.admisionAnuiesPct != null ? `${car.admisionAnuiesPct.toFixed(1)}%` : 'Sin reg.';
        const t = car?.titulacionAnuiesPct != null ? `${car.titulacionAnuiesPct.toFixed(1)}%` : 'Sin reg.';
        return `Adm: ${a} | Tit: ${t}`;
      },
      mejorAlto: true,
      invalido: 900
    },
    {
      label: 'Costos Ocultos (Estándar / Superv.)',
      vals: v.carreras.map(c => (c.indiceCargaOculta != null ? c.indiceCargaOculta : 999)),
      fmt: (_n: number, idx: number) => v.carreras[idx]?.costosOcultosResumenTxt || fmtMoney(v.carreras[idx]?.costoEquipo || 0),
      mejorAlto: false,
      invalido: 900
    },
    {
      label: 'Apertura y Movilidad Social (Mérito)',
      vals: v.carreras.map(c => Math.round(c.meritoPct)),
      fmt: (n: number) => `${n}% Mérito`,
      mejorAlto: true,
      invalido: Infinity
    },
    {
      label: 'Exposición frente a IA en México',
      vals: v.carreras.map(c => c.blindajeIA),
      fmt: (n: number, idx: number) => {
        const exp = v.carreras[idx]?.tipoExposicionIA;
        const etiq =
          exp === 'resiliente'
            ? 'Bajo riesgo'
            : exp === 'automatizacion'
              ? 'Automatizable'
              : exp === 'aumentacion'
                ? 'Asistida por IA'
                : '';
        return etiq ? `${etiq} (${n}% protegido)` : `${n}% protegido`;
      },
      mejorAlto: true,
      invalido: Infinity
    }
  ];

  const rowH = 18.0;
  let yRow = 299;

  filasTabla.forEach((f, rIdx) => {
    if (rIdx % 2 === 1) {
      p.rect(24, yRow, 794, rowH, C_BG);
    }
    const validos = f.vals.filter((val, idx) => {
      if (v.carreras[idx]?.sinMuestraContexto) return false;
      return f.invalido < 0 ? val > f.invalido : val < f.invalido;
    });
    const mejor = validos.length > 0 ? (f.mejorAlto ? Math.max(...validos) : Math.min(...validos)) : null;

    p.text(f.label, 34, yRow + 4.8, 7.1, true, C_DARK);

    f.vals.forEach((val, cIdx) => {
      const xCol = 24 + colIndW + cIdx * colCarW;
      if (v.carreras[cIdx]?.sinMuestraContexto) {
        p.text('Sin muestra suficiente', xCol + 8, yRow + 4.8, 6.7, true, C_AMBER);
        return;
      }
      const esValido = f.invalido < 0 ? val > f.invalido : val < f.invalido;
      const esGanador = mejor !== null && val === mejor && esValido;
      if (esGanador) {
        p.roundedRect(xCol + 2, yRow + 1.2, colCarW - 4, rowH - 2.4, 3.5, C_EMERALD_LIGHT, C_EMERALD, 0.5);
        p.text('[LÍDER]', xCol + colCarW - 6, yRow + 5.3, 6.0, true, C_EMERALD, 'right');
      }
      const textoCelda = f.fmt(val, cIdx);
      const fontSizeCelda = textoCelda.length > 26 ? 6.3 : 6.9;
      p.text(textoCelda, xCol + 7, yRow + 4.9, fontSizeCelda, esGanador, esGanador ? C_DARK : C_SLATE);
    });

    p.line(24, yRow + rowH, 818, yRow + rowH, C_BORDER, 0.4);
    yRow += rowH;
  });

  p.rect(24, yRow, 794, 21, C_BG);
  p.text('Sector Empleador Principal', 34, yRow + 6, 7.1, true, C_DARK);
  v.carreras.forEach((c, cIdx) => {
    const xCol = 24 + colIndW + cIdx * colCarW;
    p.text(
      c.sinMuestraContexto ? 'Sin muestra en esta región' : c.sectorPrincipal,
      xCol + 8,
      yRow + 6,
      7.0,
      true,
      c.sinMuestraContexto ? C_AMBER : C_DARK
    );
  });

  return buildPdfBytes([p]);
}

export function descargarComparativaVersusPDF(v: ComparativaVersusPDFPayload) {
  triggerDownloadPdf(generarBytesComparativaVersusPDF(v), v.nombreArchivo);
}