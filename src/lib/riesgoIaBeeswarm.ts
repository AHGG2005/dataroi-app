export type TipoRegimenIADB = 'resiliente' | 'aumentacion' | 'automatizacion';

export interface RiesgoIaDistribucionItem {
  cve: string;
  nombre: string;
  riesgo: number;
  tipo: TipoRegimenIADB;
}

export interface ConteoRegimenesIA {
  presencial: number;
  asistida: number;
  automatizacion: number;
}

export interface RiesgoIaNacionalStats {
  mediaNacional: number;
  posicionExposicion: number;
  totalCertificadas: number;
  percentilExposicion: number;
  distribucionCarreras: RiesgoIaDistribucionItem[];
  mediaAreaCMPE: number | null;
  totalAreaCMPE: number;
  conteoRegimenes: ConteoRegimenesIA;
}

export interface ConfigBeeswarm {
  plotLeft: number;
  plotRight: number;
  centerY: number;
  minY: number;
  maxY: number;
  radius: number;
  activeRadius: number;
  gap: number;
}

export interface PuntoBeeswarmPosicionado extends RiesgoIaDistribucionItem {
  cx: number;
  cy: number;
  r: number;
  esActiva: boolean;
}

export function normalizarTipoExposicionIA(
  rawTipo: string | null | undefined,
  riesgo: number
): TipoRegimenIADB {
  const norm = String(rawTipo || '').trim().toLowerCase();
  if (norm === 'resiliente' || norm === 'aumentacion' || norm === 'automatizacion') {
    return norm;
  }
  const val = Math.max(0, Math.min(100, Math.round(Number.isFinite(riesgo) ? riesgo : 40)));
  if (val <= 20) return 'resiliente';
  if (val <= 60) return 'aumentacion';
  return 'automatizacion';
}

export function calcularRiesgoIaStatsNacional(params: {
  cveActiva: string;
  riesgoActualNac: number;
  certificadas: Array<{
    cve: string;
    nombre: string;
    riesgo: number;
    rawTipo?: string | null;
  }>;
}): RiesgoIaNacionalStats {
  const { cveActiva, riesgoActualNac, certificadas } = params;
  const riesgoActivoClamped = Math.max(
    0,
    Math.min(100, Math.round(Number.isFinite(riesgoActualNac) ? riesgoActualNac : 40))
  );

  const distribucionCarreras: RiesgoIaDistribucionItem[] = certificadas
    .map(item => {
      const riesgo = Math.max(
        0,
        Math.min(100, Math.round(Number.isFinite(item.riesgo) ? item.riesgo : 40))
      );
      return {
        cve: item.cve,
        nombre: item.nombre,
        riesgo,
        tipo: normalizarTipoExposicionIA(item.rawTipo, riesgo)
      };
    })
    .sort((a, b) => {
      if (a.riesgo !== b.riesgo) return a.riesgo - b.riesgo;
      return a.cve.localeCompare(b.cve);
    });

  const totalCertificadas = distribucionCarreras.length;
  const mediaNacional =
    totalCertificadas > 0
      ? Number(
          (
            distribucionCarreras.reduce((acc, item) => acc + item.riesgo, 0) /
            totalCertificadas
          ).toFixed(1)
        )
      : 40;

  const mayores = distribucionCarreras.filter(item => item.riesgo > riesgoActivoClamped).length;
  const menoresOIguales = distribucionCarreras.filter(item => item.riesgo <= riesgoActivoClamped).length;

  const pref2 = cveActiva.slice(0, 2);
  const delArea = distribucionCarreras.filter(item => item.cve.slice(0, 2) === pref2);
  const totalAreaCMPE = delArea.length;
  const mediaAreaCMPE =
    totalAreaCMPE > 0
      ? Number((delArea.reduce((acc, item) => acc + item.riesgo, 0) / totalAreaCMPE).toFixed(1))
      : null;

  const conteoRegimenes: ConteoRegimenesIA = {
    presencial: 0,
    asistida: 0,
    automatizacion: 0
  };
  for (const item of distribucionCarreras) {
    if (item.tipo === 'resiliente') conteoRegimenes.presencial += 1;
    else if (item.tipo === 'automatizacion') conteoRegimenes.automatizacion += 1;
    else conteoRegimenes.asistida += 1;
  }

  return {
    mediaNacional,
    posicionExposicion: totalCertificadas > 0 ? Math.min(totalCertificadas, mayores + 1) : 1,
    totalCertificadas,
    percentilExposicion:
      totalCertificadas > 0 ? Math.round((menoresOIguales / totalCertificadas) * 100) : 50,
    distribucionCarreras,
    mediaAreaCMPE,
    totalAreaCMPE,
    conteoRegimenes
  };
}

function intentarEmpacarBeeswarm(
  itemsOrdenados: RiesgoIaDistribucionItem[],
  activeCve: string,
  config: ConfigBeeswarm,
  radius: number,
  activeRadius: number,
  gap: number
): { colocados: PuntoBeeswarmPosicionado[]; overflow: boolean } {
  const { plotLeft, plotRight, centerY, minY, maxY } = config;
  const plotW = Math.max(10, plotRight - plotLeft);
  const colocados: PuntoBeeswarmPosicionado[] = [];
  let overflow = false;

  const calcCx = (riesgo: number, r: number) => {
    const val = Math.max(0, Math.min(100, riesgo));
    const raw = plotLeft + (val / 100) * plotW;
    return Number(Math.max(plotLeft + r, Math.min(plotRight - r, raw)).toFixed(2));
  };

  const esValido = (cx: number, cy: number, r: number) => {
    for (const k of colocados) {
      const minDist = r + k.r + gap - 0.01;
      if (Math.hypot(cx - k.cx, cy - k.cy) < minDist) {
        return false;
      }
    }
    return true;
  };

  itemsOrdenados.forEach((item, idx) => {
    const esActiva = item.cve === activeCve;
    const r = esActiva ? activeRadius : radius;
    const cx = calcCx(item.riesgo, r);
    const limMinY = minY + r;
    const limMaxY = maxY - r;

    if (esActiva && colocados.length === 0) {
      colocados.push({
        ...item,
        cx,
        cy: Number(Math.max(limMinY, Math.min(limMaxY, centerY)).toFixed(2)),
        r,
        esActiva: true
      });
      return;
    }

    const vecinos = colocados.filter(j => Math.abs(cx - j.cx) < r + j.r + gap);
    if (vecinos.length === 0 || esValido(cx, centerY, r)) {
      colocados.push({
        ...item,
        cx,
        cy: Number(Math.max(limMinY, Math.min(limMaxY, centerY)).toFixed(2)),
        r,
        esActiva
      });
      return;
    }

    const candidatos: number[] = [centerY];
    for (const j of vecinos) {
      const minDist = r + j.r + gap;
      const dx = cx - j.cx;
      const dySq = minDist * minDist - dx * dx;
      if (dySq >= 0) {
        const dy = Math.sqrt(dySq) + 0.15;
        candidatos.push(j.cy - dy, j.cy + dy);
      }
    }

    const validos = candidatos.filter(cy => esValido(cx, cy, r));
    const dentro = validos.filter(cy => cy >= limMinY - 0.01 && cy <= limMaxY + 0.01);
    const prefiereArriba = idx % 2 === 0;

    const compararCandidatos = (a: number, b: number) => {
      const da = Math.abs(a - centerY);
      const db = Math.abs(b - centerY);
      if (Math.abs(da - db) > 0.05) return da - db;
      return prefiereArriba ? a - b : b - a;
    };

    let cyFinal: number;
    if (dentro.length > 0) {
      dentro.sort(compararCandidatos);
      cyFinal = dentro[0];
    } else if (validos.length > 0) {
      overflow = true;
      validos.sort(compararCandidatos);
      cyFinal = validos[0];
    } else {
      overflow = true;
      cyFinal = centerY;
    }

    colocados.push({
      ...item,
      cx,
      cy: Number(cyFinal.toFixed(2)),
      r,
      esActiva
    });
  });

  return { colocados, overflow };
}

export function calcularPosicionesBeeswarm(
  items: RiesgoIaDistribucionItem[],
  activeCve: string,
  config: ConfigBeeswarm
): PuntoBeeswarmPosicionado[] {
  if (items.length === 0) return [];

  const ordenBase = [...items].sort((a, b) => {
    const aAct = a.cve === activeCve ? 0 : 1;
    const bAct = b.cve === activeCve ? 0 : 1;
    if (aAct !== bAct) return aAct - bAct;
    if (a.riesgo !== b.riesgo) return a.riesgo - b.riesgo;
    return a.cve.localeCompare(b.cve);
  });

  const maxIntentos = 4;
  let ultimoResultado: PuntoBeeswarmPosicionado[] = [];

  for (let intento = 0; intento <= maxIntentos; intento++) {
    const factor = Math.pow(0.88, intento);
    const r = Number((config.radius * factor).toFixed(2));
    const rAct = Number(Math.max(r + 1.2, config.activeRadius * (intento >= 3 ? factor : 1)).toFixed(2));
    const gap = Number(Math.max(0.7, config.gap * (intento >= 2 ? factor : 1)).toFixed(2));
    const { colocados, overflow } = intentarEmpacarBeeswarm(ordenBase, activeCve, config, r, rAct, gap);
    ultimoResultado = colocados;
    if (!overflow) return colocados;
  }

  // Asegurar que la banda vertical se respete en el peor caso extremo
  return ultimoResultado.map(pt => ({
    ...pt,
    cy: Number(Math.max(config.minY + pt.r, Math.min(config.maxY - pt.r, pt.cy)).toFixed(2))
  }));
}
