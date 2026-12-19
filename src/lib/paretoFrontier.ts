export type UnidadEscalaLog = 'MXN' | '%' | 'estrato' | 'hrs' | 'personas' | 'pts';

export interface PuntoParetoInput {
  cve: string;
  x: number;
  y: number;
}

export interface OpcionesPareto {
  mejorAltoX: boolean;
  mejorAltoY: boolean;
}

export interface ResultadoFronteraPareto<T extends PuntoParetoInput> {
  cvesFrontera: Set<string>;
  cvesFronteraLista: string[];
  polilinea: T[];
  enFrontera: number;
  total: number;
}

const EPS = 1e-9;

/**
 * Calcula la frontera eficiente de Pareto para cualquiera de las 4 combinaciones
 * de orientación (mejorAltoX × mejorAltoY).
 * Empates exactos (x, y) permanecen ambos en la frontera.
 */
export function calcularFronteraPareto<T extends PuntoParetoInput>(
  puntos: T[],
  opciones: OpcionesPareto
): ResultadoFronteraPareto<T> {
  const validos = puntos.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  const { mejorAltoX, mejorAltoY } = opciones;

  const noDominados: T[] = [];

  for (let i = 0; i < validos.length; i++) {
    const p = validos[i];
    let dominado = false;

    for (let j = 0; j < validos.length; j++) {
      if (i === j) continue;
      const q = validos[j];

      const geX = mejorAltoX ? q.x >= p.x - EPS : q.x <= p.x + EPS;
      const geY = mejorAltoY ? q.y >= p.y - EPS : q.y <= p.y + EPS;
      if (!geX || !geY) continue;

      const gtX = mejorAltoX ? q.x > p.x + EPS : q.x < p.x - EPS;
      const gtY = mejorAltoY ? q.y > p.y + EPS : q.y < p.y - EPS;
      if (gtX || gtY) {
        dominado = true;
        break;
      }
    }

    if (!dominado) {
      noDominados.push(p);
    }
  }

  const polilinea = [...noDominados].sort((a, b) => {
    if (Math.abs(a.x - b.x) > EPS) return a.x - b.x;
    if (Math.abs(a.y - b.y) > EPS) {
      return mejorAltoY ? a.y - b.y : b.y - a.y;
    }
    return a.cve.localeCompare(b.cve);
  });

  const cvesFronteraLista = polilinea.map(p => p.cve);
  const cvesFrontera = new Set(cvesFronteraLista);

  return {
    cvesFrontera,
    cvesFronteraLista,
    polilinea,
    enFrontera: polilinea.length,
    total: validos.length
  };
}

export interface EvaluacionEscalaLog {
  elegible: boolean;
  min: number;
  max: number;
  ratio: number;
}

/**
 * Determina si el eje X admite honestamente una escala logarítmica:
 * - Solo variables de magnitud/razón con `admiteLog = true` (nunca índices 0–100 o 1–4).
 * - Al menos 2 observaciones finitas.
 * - Todos los valores estrictamente > 0.
 * - Cola larga: max / min >= 5.
 */
export function evaluarElegibilidadEscalaLog(
  valoresX: number[],
  admiteLog: boolean
): EvaluacionEscalaLog {
  if (!admiteLog) {
    return { elegible: false, min: 0, max: 0, ratio: 0 };
  }
  const finitos = valoresX.filter(v => Number.isFinite(v));
  if (finitos.length < 2) {
    return { elegible: false, min: 0, max: 0, ratio: 0 };
  }
  const min = Math.min(...finitos);
  const max = Math.max(...finitos);
  if (min <= 0) {
    return { elegible: false, min, max, ratio: 0 };
  }
  const ratio = max / min;
  return {
    elegible: ratio >= 5,
    min,
    max,
    ratio: Number(ratio.toFixed(2))
  };
}

const ESCALERA_TICKS_LOG: Record<UnidadEscalaLog, number[]> = {
  MXN: [5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000],
  personas: [1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000],
  '%': [25, 50, 100, 200, 400, 800],
  estrato: [1, 2, 4],
  hrs: [1, 2, 5, 10, 20, 40],
  pts: [1, 5, 10, 25, 50, 100]
};

function redondearTickLog(val: number): number {
  if (val >= 100_000) return Math.round(val / 10_000) * 10_000;
  if (val >= 10_000) return Math.round(val / 1_000) * 1_000;
  if (val >= 1_000) return Math.round(val / 100) * 100;
  if (val >= 100) return Math.round(val / 10) * 10;
  if (val >= 10) return Math.round(val);
  return Number(val.toFixed(1));
}

export function calcularDominioYTicksLog(
  valoresX: number[],
  unidad: UnidadEscalaLog
): { dominio: [number, number]; ticks: number[] } {
  const positivos = valoresX.filter(v => Number.isFinite(v) && v > 0);
  if (positivos.length === 0) {
    return { dominio: [1, 100], ticks: [1, 10, 100] };
  }

  const minVal = Math.min(...positivos);
  const maxVal = Math.max(...positivos);
  let domMin = Math.max(0.01, minVal * 0.85);
  let domMax = Math.max(domMin * 1.5, maxVal * 1.18);

  const escalera = ESCALERA_TICKS_LOG[unidad] || [];
  let ticks = escalera.filter(t => t >= domMin * 0.99 && t <= domMax * 1.01);

  if (ticks.length < 3) {
    const logMin = Math.log10(domMin);
    const logMax = Math.log10(domMax);
    const generados: number[] = [];
    for (let i = 0; i < 4; i++) {
      const val = Math.pow(10, logMin + ((logMax - logMin) * i) / 3);
      const red = redondearTickLog(val);
      if (red > 0 && !generados.includes(red)) {
        generados.push(red);
      }
    }
    ticks = generados;
  }

  if (ticks.length > 0) {
    domMin = Math.min(domMin, ticks[0]);
    domMax = Math.max(domMax, ticks[ticks.length - 1]);
  }

  return {
    dominio: [Number(domMin.toFixed(2)), Number(domMax.toFixed(2))],
    ticks
  };
}

export function truncarNombreCallout(texto: string, maxLen = 34): string {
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

const CONECTORES_ES = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'e', 'o', 'u', 'a', 'con', 'para', 'por'
]);

const ABREVIATURAS_ANCLA: Record<string, string> = {
  ingenieria: 'Ing.',
  administracion: 'Admin.',
  docencia: 'Doc.',
  ciencias: 'Cs.',
  educacion: 'Educ.',
  formacion: 'Form.',
  tecnologias: 'Tec.',
  tecnologia: 'Tec.',
  comunicacion: 'Com.',
  servicios: 'Serv.',
  produccion: 'Prod.',
  innovacion: 'Innov.',
  implementacion: 'Impl.',
  disciplinas: 'Disc.',
  desarrollo: 'Des.',
  sistemas: 'Sist.'
};

function normalizarTokenEtiqueta(token: string): string {
  return String(token || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function limpiarTokensEtiqueta(texto: string): string[] {
  return String(texto || '')
    .replace(/\((?:multi\.?|multidisciplinaria)\)/gi, '')
    .replace(/[(),;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function stripConectoresInicio(tokens: string[]): string[] {
  let i = 0;
  while (i < tokens.length - 1 && CONECTORES_ES.has(normalizarTokenEtiqueta(tokens[i]))) {
    i++;
  }
  return tokens.slice(i);
}

function stripConectoresFin(texto: string): string {
  return texto
    .replace(/\s+(?:y|e|o|u|de|del|la|las|el|los|en|con|para|por|a)$/i, '')
    .replace(/[,;:\-–]+$/, '')
    .trim();
}

function ajustarConPrimeraDiferencia(
  anchor: string,
  diffTokens: string[],
  maxLen: number
): string | null {
  if (!anchor || diffTokens.length === 0) return null;
  const primera = diffTokens[0];
  const base = `${anchor} ${primera}`.trim();
  if (base.length > maxLen) return null;
  const completo = `${anchor} ${diffTokens.join(' ')}`.trim();
  if (completo.length <= maxLen) return stripConectoresFin(completo);
  const trunc = truncarNombreCallout(completo, maxLen);
  if (normalizarTokenEtiqueta(trunc).includes(normalizarTokenEtiqueta(primera))) {
    return trunc;
  }
  return base;
}

/**
 * Genera etiquetas cortas para los nodos de la frontera de Pareto evitando
 * que dos o más carreras compartan el mismo prefijo truncado.
 */
export function construirEtiquetasParetoDistintivas(
  items: ReadonlyArray<{ cve: string; nombre: string; maxLen: number }>
): Map<string, string> {
  const resultado = new Map<string, string>();
  if (items.length === 0) return resultado;

  const porCve = new Map(items.map(it => [it.cve, it]));
  items.forEach(it => {
    resultado.set(it.cve, truncarNombreCallout(it.nombre, it.maxLen));
  });

  const agruparColisiones = (mapa: Map<string, string>) => {
    const grupos = new Map<string, string[]>();
    mapa.forEach((etiqueta, cve) => {
      const key = normalizarTokenEtiqueta(etiqueta);
      const lista = grupos.get(key) || [];
      lista.push(cve);
      grupos.set(key, lista);
    });
    return Array.from(grupos.values()).filter(g => g.length >= 2);
  };

  for (const grupoCves of agruparColisiones(resultado)) {
    const entradas = grupoCves
      .map(cve => porCve.get(cve)!)
      .map(it => {
        const tokens = limpiarTokensEtiqueta(it.nombre);
        return {
          ...it,
          tokens,
          normTokens: tokens.map(normalizarTokenEtiqueta)
        };
      });

    const minTokens = Math.min(...entradas.map(e => e.normTokens.length));
    let prefLen = 0;
    while (prefLen < minTokens) {
      const ref = entradas[0].normTokens[prefLen];
      if (entradas.every(e => e.normTokens[prefLen] === ref)) {
        prefLen++;
      } else {
        break;
      }
    }

    const prefTokens = entradas[0].tokens.slice(0, prefLen);
    const anchorFull =
      prefTokens.find(t => !CONECTORES_ES.has(normalizarTokenEtiqueta(t))) || prefTokens[0] || '';
    const anchorNorm = normalizarTokenEtiqueta(anchorFull);
    const anchorShort = ABREVIATURAS_ANCLA[anchorNorm] || anchorFull;

    entradas.forEach(e => {
      const rawDiff = e.tokens.slice(prefLen);
      const diffTokens = stripConectoresInicio(rawDiff.length > 0 ? rawDiff : e.tokens.slice(-1));
      const diffTexto = diffTokens.join(' ');

      const candFull = ajustarConPrimeraDiferencia(anchorFull, diffTokens, e.maxLen);
      const candShort = ajustarConPrimeraDiferencia(anchorShort, diffTokens, e.maxLen);
      const candDiff = truncarNombreCallout(diffTexto, e.maxLen);

      if (candFull) {
        resultado.set(e.cve, candFull);
      } else if (candShort) {
        resultado.set(e.cve, candShort);
      } else {
        resultado.set(e.cve, candDiff);
      }
    });
  }

  // Salvaguarda final: si tras desambiguar prefijos algún par sigue idéntico,
  // selecciona la última palabra distintiva no común de cada carrera.
  for (const grupoCves of agruparColisiones(resultado)) {
    const entradas = grupoCves.map(cve => {
      const it = porCve.get(cve)!;
      const tokens = limpiarTokensEtiqueta(it.nombre);
      const meaningful = tokens.filter(t => !CONECTORES_ES.has(normalizarTokenEtiqueta(t)));
      return {
        ...it,
        meaningful: meaningful.length > 0 ? meaningful : tokens,
        anchorShort:
          ABREVIATURAS_ANCLA[normalizarTokenEtiqueta(meaningful[0] || tokens[0] || '')] || ''
      };
    });

    const freq = new Map<string, number>();
    entradas.forEach(e => {
      const vistos = new Set(e.meaningful.map(normalizarTokenEtiqueta));
      vistos.forEach(t => freq.set(t, (freq.get(t) || 0) + 1));
    });

    entradas.forEach(e => {
      const unicas = e.meaningful.filter(t => (freq.get(normalizarTokenEtiqueta(t)) || 0) === 1);
      const clave = unicas[unicas.length - 1] || e.meaningful[e.meaningful.length - 1] || e.nombre;
      const conAncla = e.anchorShort && normalizarTokenEtiqueta(e.anchorShort) !== normalizarTokenEtiqueta(clave)
        ? `${e.anchorShort} ${clave}`
        : '';
      if (conAncla && conAncla.length <= e.maxLen) {
        resultado.set(e.cve, conAncla);
      } else {
        resultado.set(e.cve, truncarNombreCallout(clave, e.maxLen));
      }
    });
  }

  return resultado;
}
