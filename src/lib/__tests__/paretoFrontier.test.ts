import { describe, it, expect } from 'vitest';
import {
  calcularDominioYTicksLog,
  calcularFronteraPareto,
  construirEtiquetasParetoDistintivas,
  evaluarElegibilidadEscalaLog
} from '@/lib/paretoFrontier';

describe('calcularFronteraPareto', () => {
  it('calcula correctamente el caso clásico menor X / mayor Y y ordena la polilínea por X', () => {
    const puntos = [
      { cve: 'A', x: 50000, y: 20000 },
      { cve: 'B', x: 25000, y: 16000 },
      { cve: 'C', x: 60000, y: 18000 }, // dominado por A
      { cve: 'D', x: 120000, y: 28000 },
      { cve: 'E', x: 50000, y: 15000 }, // dominado por A y B
      { cve: 'F', x: 200000, y: 24000 } // dominado por D
    ];
    const res = calcularFronteraPareto(puntos, { mejorAltoX: false, mejorAltoY: true });
    expect(res.total).toBe(6);
    expect(res.enFrontera).toBe(3);
    expect(res.cvesFronteraLista).toEqual(['B', 'A', 'D']);
    expect(res.cvesFrontera.has('C')).toBe(false);
    expect(res.cvesFrontera.has('E')).toBe(false);
    expect(res.cvesFrontera.has('F')).toBe(false);
  });

  it('soporta las 3 orientaciones restantes (mayor/mayor, menor/menor, mayor/menor)', () => {
    const puntos = [
      { cve: 'P1', x: 1, y: 10 },
      { cve: 'P2', x: 5, y: 5 },
      { cve: 'P3', x: 10, y: 1 },
      { cve: 'P4', x: 3, y: 3 },
      { cve: 'P5', x: 8, y: 8 }
    ];

    const hiHi = calcularFronteraPareto(puntos, { mejorAltoX: true, mejorAltoY: true });
    expect(hiHi.cvesFronteraLista).toEqual(['P1', 'P5', 'P3']);

    const loLo = calcularFronteraPareto(puntos, { mejorAltoX: false, mejorAltoY: false });
    expect(loLo.cvesFronteraLista).toEqual(['P1', 'P4', 'P3']);

    const hiLo = calcularFronteraPareto(puntos, { mejorAltoX: true, mejorAltoY: false });
    expect(hiLo.cvesFronteraLista).toEqual(['P3']);
  });

  it('conserva ambos puntos en empates exactos y descarta el inferior en empate parcial', () => {
    const puntos = [
      { cve: 'T1', x: 30, y: 20000 },
      { cve: 'T2', x: 30, y: 20000 },
      { cve: 'T3', x: 30, y: 18000 }, // dominado por T1/T2
      { cve: 'T4', x: 40, y: 20000 }  // dominado por T1/T2
    ];
    const res = calcularFronteraPareto(puntos, { mejorAltoX: false, mejorAltoY: true });
    expect(res.cvesFronteraLista).toEqual(['T1', 'T2']);
    expect(res.enFrontera).toBe(2);
  });

  it('omite valores no finitos sin romper el cálculo', () => {
    const res = calcularFronteraPareto(
      [
        { cve: 'X1', x: Number.NaN, y: 100 },
        { cve: 'X2', x: 10, y: Number.POSITIVE_INFINITY },
        { cve: 'X3', x: 10, y: 50 },
        { cve: 'X4', x: 20, y: 60 }
      ],
      { mejorAltoX: false, mejorAltoY: true }
    );
    expect(res.total).toBe(2);
    expect(res.cvesFronteraLista).toEqual(['X3', 'X4']);
  });
});

describe('evaluarElegibilidadEscalaLog', () => {
  it('rechaza índices acotados aunque su ratio max/min sea >= 5 (ej. riesgo_ia_score 10..88)', () => {
    const res = evaluarElegibilidadEscalaLog([10, 25, 48, 88], false);
    expect(res.elegible).toBe(false);
  });

  it('rechaza ejes con ceros, negativos o cola corta (< 5x)', () => {
    expect(evaluarElegibilidadEscalaLog([0, 100, 5000], true).elegible).toBe(false);
    expect(evaluarElegibilidadEscalaLog([-10, 100, 1000], true).elegible).toBe(false);
    expect(evaluarElegibilidadEscalaLog([12000, 20000, 45000], true).elegible).toBe(false);
  });

  it('acepta magnitudes estrictamente positivas con cola larga >= 5x', () => {
    const res = evaluarElegibilidadEscalaLog([22000, 55000, 180000, 950000], true);
    expect(res.elegible).toBe(true);
    expect(res.ratio).toBeGreaterThanOrEqual(5);
  });
});

describe('calcularDominioYTicksLog', () => {
  it('genera ticks legibles para MXN, PEA y saturación dentro del dominio positivo', () => {
    const mxn = calcularDominioYTicksLog([24000, 980000], 'MXN');
    expect(mxn.dominio[0]).toBeGreaterThan(0);
    expect(mxn.ticks).toEqual([25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000]);

    const pea = calcularDominioYTicksLog([9000, 620000], 'personas');
    expect(pea.ticks).toEqual([10_000, 50_000, 100_000, 500_000]);

    const sat = calcularDominioYTicksLog([45, 410], '%');
    expect(sat.ticks).toEqual([50, 100, 200, 400]);
  });
});

describe('construirEtiquetasParetoDistintivas', () => {
  it('desambigua prefijos truncados idénticos en Docencia en Educación (escritorio y móvil)', () => {
    const desk = construirEtiquetasParetoDistintivas([
      { cve: '012100', nombre: 'Docencia en Educación Preescolar', maxLen: 22 },
      { cve: '012200', nombre: 'Docencia en Educación Primaria', maxLen: 22 },
      { cve: '091100', nombre: 'Medicina general', maxLen: 22 }
    ]);
    expect(desk.get('012100')).toBe('Docencia Preescolar');
    expect(desk.get('012200')).toBe('Docencia Primaria');
    expect(desk.get('091100')).toBe('Medicina general');
    expect(new Set(desk.values()).size).toBe(3);

    const mob = construirEtiquetasParetoDistintivas([
      { cve: '012100', nombre: 'Docencia en Educación Preescolar', maxLen: 15 },
      { cve: '012200', nombre: 'Docencia en Educación Primaria', maxLen: 15 }
    ]);
    expect(mob.get('012100')).toBe('Doc. Preescolar');
    expect(mob.get('012200')).toBe('Doc. Primaria');
    expect(new Set(mob.values()).size).toBe(2);
  });

  it('desambigua múltiples ingenierías en ancho compacto sin repetir callouts', () => {
    const res = construirEtiquetasParetoDistintivas([
      { cve: '071100', nombre: 'Ingeniería Mecánica y Metalmecánica', maxLen: 15 },
      { cve: '071300', nombre: 'Ingeniería Electrónica y Automatización', maxLen: 15 },
      { cve: '072400', nombre: 'Ingeniería en Minería y Metalurgia', maxLen: 15 },
      { cve: '073200', nombre: 'Ingeniería Civil y Construcción', maxLen: 15 }
    ]);
    expect(new Set(res.values()).size).toBe(4);
    for (const val of res.values()) {
      expect(val.length).toBeLessThanOrEqual(15);
    }
  });
});
