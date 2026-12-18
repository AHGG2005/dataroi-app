import { describe, it, expect } from 'vitest';
import { calcularAnalisisFinancieroAvanzadoROI } from '@/lib/dataroiEngine';
import {
  resolverSemaforoROI,
  formatearAniosROI,
  formatoMonedaCorta,
  formatoVpnCorto
} from '@/lib/carreraDiagnostico';

describe('calcularAnalisisFinancieroAvanzadoROI (modelo unificado bolsillo + 10a + 30a)', () => {
  it('usa Prepa joven (22-29) en costo de oportunidad, arranca eje X en -4.5a para 9 sem y cuadra balance 10a con tramos 30a', () => {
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
    expect(res.sueldoPrepaCostoOportunidad).toBe(8500);
    // 9 semestres = 54 meses * $8,500 (Prepa joven, no $10,000 Prepa general)
    expect(res.costoOportunidadNeto).toBe(8500 * 54);
    expect(res.inversionDirectaBolsillo).toBe(29500);
    expect(res.inversionEconomicaTotal).toBe(29500 + 8500 * 54);

    // Cuadre exacto del ingreso extra a 10 años: 5 * flujo_joven + 5 * flujo_consolidado
    const factorOcup = 1 - 0.03;
    const flujoJovenEsperado = (16000 - 8500) * 12 * factorOcup;
    const flujoConsEsperado = (22000 - 10500) * 12 * factorOcup;
    expect(res.ingresoExtra10Anios).toBe(Math.round(5 * flujoJovenEsperado + 5 * flujoConsEsperado));
    expect(res.balanceBolsillo10Anios).toBe(res.ingresoExtra10Anios - res.inversionDirectaBolsillo);
    expect(res.balanceEconomico10Anios).toBe(res.ingresoExtra10Anios - res.inversionEconomicaTotal);
    expect(res.balanceBolsillo10Anios - res.balanceEconomico10Anios).toBe(res.costoOportunidadNeto);

    expect(res.sueldoCarreraJovenUsado).toBe(16000);
    expect(res.sueldoCarreraConsolidadoUsado).toBe(22000);
    expect(res.sueldoCarreraSeniorUsado).toBe(27000);
    expect(res.bonoMensualSenior).toBe(16500);
    expect(res.recuperacionBolsillo).not.toBeNull();
    expect(res.recuperacionEconomica).not.toBeNull();
    expect(res.recuperacionBolsillo!).toBeLessThan(res.recuperacionEconomica!);
    expect(res.paybackDescontado).not.toBeNull();
    expect(res.tirAnualPct).not.toBeNull();
    expect(res.tirAnualPct!).toBeGreaterThan(0);

    const primero = res.serieFlujoAcumulado[0];
    const ultimo = res.serieFlujoAcumulado[res.serieFlujoAcumulado.length - 1];
    expect(primero.anioRelativo).toBe(-4.5);
    expect(primero.acumuladoDesc).toBe(0);
    expect(ultimo.anioRelativo).toBe(30);
    expect(Math.abs(ultimo.acumuladoDesc - res.vpn30Anios)).toBeLessThanOrEqual(5);

    const sem = resolverSemaforoROI({
      recuperacionBolsillo: res.recuperacionBolsillo,
      recuperacionEconomica: res.recuperacionEconomica,
      balanceEconomico10Anios: res.balanceEconomico10Anios,
      vpn30Anios: res.vpn30Anios,
      paybackDescontado: res.paybackDescontado
    });
    expect(sem.tono).toBe('emerald');
    expect(sem.etiqueta).toBe('Alta viabilidad económica');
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
    expect(res.costoOportunidadNeto).toBe(9000 * 60 * 0.5);
    expect(res.serieFlujoAcumulado[0].anioRelativo).toBe(-5);
  });

  it('sin datos por edad cae limpiamente al bono consolidado ajustado por ocupación', () => {
    const res = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 18000,
      sueldoPrepa: 11000,
      sueldoPrepaJoven: 9500,
      sueldoPrepa30Mas: 11800,
      colegiaturaMensual: 300,
      semestres: 9,
      costoTitulacion: 8500,
      costoEquipo: 30000,
      nivelTrabajoEstudio: 0,
      tasaDesempleoPct: 5.0
    });

    expect(res.usaCurvaEdadReal).toBe(false);
    // Costo de oportunidad sigue usando Prepa joven ($9,500)
    expect(res.sueldoPrepaCostoOportunidad).toBe(9500);
    expect(res.costoOportunidadNeto).toBe(9500 * 54);
    // Bonos por etapa caen limpiamente al bono consolidado ($18,000 - $11,000 = $7,000)
    expect(res.bonoMensualJoven).toBe(7000);
    expect(res.bonoMensualConsolidado).toBe(7000);
    expect(res.bonoMensualSenior).toBe(7000);
    expect(res.ingresoExtra10Anios).toBe(Math.round(10 * 7000 * 12 * 0.95));
  });

  it('da veredicto compuesto honesto (ámbar) cuando el bono joven es negativo y el bolsillo recupera rápido pero 10a/CETES quedan rezagados', () => {
    // Bono joven negativo (-$1,000/mes) en años 1-5; sube en años 6-15 (+$4,000/mes) y 16-30 (+$4,500/mes)
    const res = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 14500,
      sueldoPrepa: 11000,
      colegiaturaMensual: 300,
      semestres: 9,
      costoTitulacion: 8500,
      costoEquipo: 15000,
      nivelTrabajoEstudio: 0.5,
      tasaDesempleoPct: 4.0,
      tasaDescuentoRealAnual: 0.045,
      sueldoCarreraJoven: 9000,
      sueldoPrepaJoven: 10000,
      sueldoCarreraConsolidado30Mas: 15500,
      sueldoCarreraSenior41Mas: 16500,
      sueldoPrepa30Mas: 11500
    });

    // En años 1-5 acumula pérdida (-$1,000/mes * 12 * 0.96 * 5 = -$57,600), bolsillo se recupera en etapa consolidada (~7.1 años)
    expect(res.bonoMensualJoven).toBeLessThan(0);
    expect(res.recuperacionBolsillo).not.toBeNull();
    expect(res.recuperacionBolsillo!).toBeGreaterThan(5);
    expect(res.recuperacionBolsillo!).toBeLessThanOrEqual(7.5);
    expect(res.balanceEconomico10Anios).toBeLessThan(0);

    const sem = resolverSemaforoROI({
      recuperacionBolsillo: res.recuperacionBolsillo,
      recuperacionEconomica: res.recuperacionEconomica,
      balanceEconomico10Anios: res.balanceEconomico10Anios,
      vpn30Anios: res.vpn30Anios,
      paybackDescontado: res.paybackDescontado
    });
    expect(sem.tono).toBe('amber');
    expect(sem.etiqueta).toMatch(/^Bolsillo rápido · (Retorno económico lento|No supera CETES)$/);
  });

  it('aplica tope humano >30 años y devuelve null cuando la recuperación excede 30 años laborales', () => {
    const resElite = calcularAnalisisFinancieroAvanzadoROI({
      sueldoCarrera: 14000,
      sueldoPrepa: 11500,
      colegiaturaMensual: 24000,
      semestres: 9,
      costoTitulacion: 28000,
      costoEquipo: 40000,
      nivelTrabajoEstudio: 0,
      tasaDesempleoPct: 4.0,
      sueldoCarreraJoven: 11000,
      sueldoPrepaJoven: 10000,
      sueldoCarreraConsolidado30Mas: 14500,
      sueldoCarreraSenior41Mas: 15500,
      sueldoPrepa30Mas: 12000
    });

    expect(resElite.recuperacionBolsillo).toBeNull();
    expect(resElite.recuperacionBolsilloDetalle.superaHorizonte).toBe(true);
    expect(resElite.recuperacionBolsilloDetalle.aniosEstimadosSinTope).toBeGreaterThan(30);
    expect(
      formatearAniosROI(resElite.recuperacionBolsillo, {
        corto: true,
        puedeRecuperarDespues30: resElite.recuperacionBolsilloDetalle.superaHorizonte
      })
    ).toBe('>30 años');
    expect(formatearAniosROI(65.6)).toBe('>30 años');

    const sem = resolverSemaforoROI({
      recuperacionBolsillo: resElite.recuperacionBolsillo,
      recuperacionEconomica: resElite.recuperacionEconomica,
      balanceEconomico10Anios: resElite.balanceEconomico10Anios,
      vpn30Anios: resElite.vpn30Anios,
      paybackDescontado: resElite.paybackDescontado
    });
    expect(sem.tono).toBe('rose');
    expect(sem.etiqueta).toBe('No recupera en 30 años');
  });

  it('devuelve payback null, TIR null, VPN negativo y Sin retorno cuando la carrera paga igual o menos que Prepa', () => {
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

    expect(res.recuperacionBolsillo).toBeNull();
    expect(res.recuperacionBolsilloDetalle.superaHorizonte).toBe(false);
    expect(res.paybackDescontado).toBeNull();
    expect(res.tirAnualPct).toBeNull();
    expect(res.vpn30Anios).toBeLessThan(0);
    expect(
      formatearAniosROI(res.recuperacionBolsillo, {
        corto: true,
        puedeRecuperarDespues30: res.recuperacionBolsilloDetalle.superaHorizonte
      })
    ).toBe('Sin retorno');
    expect(formatoMonedaCorta(-366000)).toBe('-$366.0k');
    expect(formatoVpnCorto(-366000)).toBe('-$366k');
    expect(formatoVpnCorto(785400)).toBe('+$785k');
  });
});
