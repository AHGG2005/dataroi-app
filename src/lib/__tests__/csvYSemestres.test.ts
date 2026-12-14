import { describe, it, expect } from 'vitest';
import { escaparCeldaCSV } from '@/lib/excelReportGenerator';
import { obtenerSemestresDefault } from '@/lib/dataroiEngine';

describe('escaparCeldaCSV', () => {
  it('neutraliza fórmulas potencialmente peligrosas sin alterar números negativos reales', () => {
    expect(escaparCeldaCSV('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escaparCeldaCSV('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escaparCeldaCSV('-cmd|calc')).toBe('"\'-cmd|calc"');
    expect(escaparCeldaCSV('@SUM(1,1)')).toBe('"\'@SUM(1,1)"');
    expect(escaparCeldaCSV(-4)).toBe('-4');
    expect(escaparCeldaCSV('-0.4')).toBe('"-0.4"');
  });

  it('escapa comillas, colapsa saltos de línea y soporta CeldaExcelObj / null', () => {
    expect(escaparCeldaCSV(null)).toBe('""');
    expect(escaparCeldaCSV(undefined)).toBe('""');
    expect(escaparCeldaCSV({ v: 'Texto con "comillas"\ny salto', s: 'bold' })).toBe('"Texto con ""comillas"" y salto"');
  });
});

describe('obtenerSemestresDefault', () => {
  it('asigna 12, 10 y 9 semestres según la carrera cuando no hay dato en BD', () => {
    expect(obtenerSemestresDefault('091100')).toBe(12);
    expect(obtenerSemestresDefault('091200')).toBe(12);
    expect(obtenerSemestresDefault('073100')).toBe(10);
    expect(obtenerSemestresDefault('093100')).toBe(10);
    expect(obtenerSemestresDefault('082100')).toBe(10);
    expect(obtenerSemestresDefault('061300')).toBe(9);
  });

  it('respeta semestresDesdeDB cuando viene dentro de rango válido', () => {
    expect(obtenerSemestresDefault('061300', 8)).toBe(8);
    expect(obtenerSemestresDefault('091100', 0)).toBe(12);
    expect(obtenerSemestresDefault('091100', 9)).toBe(12);
    expect(obtenerSemestresDefault('093100', 9)).toBe(10);
    expect(obtenerSemestresDefault('061300', null)).toBe(9);
  });
});
