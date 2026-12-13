import { describe, it, expect } from 'vitest';
import { calcularIndicadoresSatelite } from '@/lib/dataroiEngine';

describe('calcularIndicadoresSatelite', () => {
  it('prioriza pct_formalidad_inegi sobre formalidadContractualPct cuando existe', () => {
    const res = calcularIndicadoresSatelite({
      sat: {
        pct_contrato: 50,
        pct_aguinaldo: 48,
        pct_afore: 40,
        pct_pluriempleo: 6,
        pct_desarraigo: 3,
        pct_sindicato: 10,
        pct_nepotismo: 45,
        indice_privilegio: 2.8,
        riesgo_ia_score: 25,
        pct_formalidad_inegi: 67.7
      },
      sueldoMensual: 20000,
      sueldoPrepa: 10000,
      mediaEstratoContexto: 2.8,
      mediaNepotismoContexto: 48
    });

    expect(res.formalidadContractualPct).toBe(46.9); // 50*0.45 + 48*0.30 + 40*0.25
    expect(res.formalidadTotalPct).toBe(67.7);
    expect(res.calidadOitPct).toBeLessThanOrEqual(
      Math.min(res.formalidadContractualPct, res.formalidadTotalPct)
    );
    expect(res.primaPrepaPct).toBe(100);
    expect(res.blindajeIAPct).toBe(75);
    expect(res.pctEmpleoUnico).toBe(94);
    expect(res.pctArraigoLocal).toBe(97);
    expect(res.meritocraciaPct).toBeGreaterThanOrEqual(12);
    expect(res.meritocraciaPct).toBeLessThanOrEqual(96);
  });

  it('usa formalidadContractualPct como fallback cuando pct_formalidad_inegi es null', () => {
    const res = calcularIndicadoresSatelite({
      sat: {
        pct_contrato: 80,
        pct_aguinaldo: 76,
        pct_afore: 72,
        pct_pluriempleo: 4,
        pct_desarraigo: 2,
        pct_sindicato: 20,
        pct_nepotismo: 35,
        indice_privilegio: 2.5,
        riesgo_ia_score: 40,
        pct_formalidad_inegi: null
      },
      sueldoMensual: 15000,
      sueldoPrepa: 10000,
      mediaEstratoContexto: 2.8,
      mediaNepotismoContexto: 48
    });

    expect(res.formalidadContractualPct).toBe(76.8);
    expect(res.formalidadTotalPct).toBe(76.8);
    expect(res.calidadOitPct).toBeLessThanOrEqual(res.formalidadTotalPct);
  });
});
