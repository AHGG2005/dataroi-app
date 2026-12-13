import { describe, it, expect } from 'vitest';
import { calcularAnalisisFinancieroAvanzadoROI } from '@/lib/dataroiEngine';

describe('calcularAnalisisFinancieroAvanzadoROI (30 años en 3 etapas)', () => {
  it('modela 3 etapas (1-5 joven, 6-15 consolidado, 16-30 senior 41+) y alinea serie con VPN', () => {
    const res = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 22000,
      sueldoPrepa: 10000,
      colegiaturaMensual: 0,
      semestres: 9,
      costoTitulacion: 4500,
      costoEquipo: 25000,
      nivelTrabajoEstudio: 0,
      tasaDesempleoPct: 3.0,
      tasaDescuentoRealAnual: 0.045,
      sueldoCarreraJoven: 16000,
      sueldoPrepaJoven: 8500,
      sueldoCarreraConsolidado30Mas: 22000,
      sueldoCarreraSenior41Mas: 27000,
      sueldoPrepa30Mas: 10500
    });

    expect(res.usaCurvaEdadReal).toBe(true);
    expect(res.sueldoCarreraJovenUsado).toBe(16000);
    expect(res.sueldoCarreraConsolidadoUsado).toBe(22000);
    expect(res.sueldoCarreraSeniorUsado).toBe(27000);
    expect(res.bonoMensualSenior).toBe(16500);
    expect(res.paybackDescontado).not.toBeNull();
    expect(res.tirAnualPct).not.toBeNull();
    expect(res.tirAnualPct!).toBeGreaterThan(0);

    const primero = res.serieFlujoAcumulado[0];
    const ultimo = res.serieFlujoAcumulado[res.serieFlujoAcumulado.length - 1];
    expect(primero.anioRelativo).toBe(-5);
    expect(primero.acumuladoDesc).toBe(0);
    expect(ultimo.anioRelativo).toBe(30);
    expect(Math.abs(ultimo.acumuladoDesc - res.vpn30Anios)).toBeLessThanOrEqual(5);
  });

  it('hace fallback de senior 41+ al salario consolidado cuando sueldoCarreraSenior41Mas es null', () => {
    const res = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 20000,
      sueldoPrepa: 10000,
      colegiaturaMensual: 1500,
      semestres: 10,
      costoTitulacion: 5000,
      costoEquipo: 15000,
      nivelTrabajoEstudio: 0.5,
      tasaDesempleoPct: 4.0,
      sueldoCarreraJoven: 14000,
      sueldoPrepaJoven: 9000,
      sueldoCarreraConsolidado30Mas: 21000,
      sueldoCarreraSenior41Mas: null,
      sueldoPrepa30Mas: 10200
    });

    expect(res.sueldoCarreraSeniorUsado).toBe(21000);
    expect(res.bonoMensualSenior).toBe(res.bonoMensualConsolidado);
  });

  it('devuelve payback null, TIR null y VPN negativo cuando la carrera paga igual o menos que Prepa', () => {
    const res = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 9500,
      sueldoPrepa: 10000,
      colegiaturaMensual: 5000,
      semestres: 9,
      costoTitulacion: 15000,
      costoEquipo: 30000,
      nivelTrabajoEstudio: 0,
      tasaDesempleoPct: 5.0
    });

    expect(res.paybackDescontado).toBeNull();
    expect(res.tirAnualPct).toBeNull();
    expect(res.vpn30Anios).toBeLessThan(0);
  });
});
