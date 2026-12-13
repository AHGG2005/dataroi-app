import { describe, it, expect } from 'vitest';
import {
  calcularScoreDataROIUniversal,
  obtenerSemaforoScoreDataROI
} from '@/lib/excelReportGenerator';

describe('calcularScoreDataROIUniversal y obtenerSemaforoScoreDataROI', () => {
  it('aplica pesos 25/20/20/15/10/10 y divisor /85.0 en Empleo Estable con Prestaciones', () => {
    const res = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: 50,
      Desempleo_Abierto_Pct: 2.0,
      Saturacion_ANUIES_Pct: 100,
      Empleo_Calidad_OIT_Pct: 68,
      Formalidad_Total_Pct: 80,
      Meritocracia_Pct: 60.8,
      Blindaje_IA_Pct: 70,
      Cambio_Real_PostPandemia_Pct: 5
    });

    expect(res.pilares.calidadOIT).toBe(80);
    expect(res.pilares.retornoSalarial).toBe(50);
    expect(res.pilares.meritocracia).toBe(80);

    const esperado = Number(
      (
        res.pilares.retornoSalarial * 0.25 +
        res.pilares.empleabilidad * 0.20 +
        res.pilares.calidadOIT * 0.20 +
        res.pilares.meritocracia * 0.15 +
        res.pilares.blindajeFuturo * 0.10 +
        res.pilares.estabilidadVida * 0.10
      ).toFixed(1)
    );
    expect(res.score).toBe(esperado);
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
  });

  it('acota el pilar de calidad OIT entre 20 y 98 con divisor 85', () => {
    const minimo = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: 0,
      Desempleo_Abierto_Pct: 20,
      Saturacion_ANUIES_Pct: 300,
      Empleo_Calidad_OIT_Pct: 0,
      Formalidad_Total_Pct: 10,
      Meritocracia_Pct: 5,
      Blindaje_IA_Pct: 0
    });
    const maximo = calcularScoreDataROIUniversal({
      Prima_vs_Prepa_Pct: 150,
      Desempleo_Abierto_Pct: 0,
      Saturacion_ANUIES_Pct: 40,
      Empleo_Calidad_OIT_Pct: 85,
      Formalidad_Total_Pct: 95,
      Meritocracia_Pct: 90,
      Blindaje_IA_Pct: 100,
      Cambio_Real_PostPandemia_Pct: 20,
      Empleo_Unico_Pct: 99,
      Arraigo_Local_Pct: 99
    });

    expect(minimo.pilares.calidadOIT).toBe(20);
    expect(maximo.pilares.calidadOIT).toBe(98);
    expect(maximo.score).toBeLessThanOrEqual(100);
    expect(minimo.score).toBeGreaterThanOrEqual(0);
  });

  it('clasifica correctamente los cortes de Grado A (>=70), B (56-69) y C (<56)', () => {
    expect(obtenerSemaforoScoreDataROI(70).grado).toBe('A');
    expect(obtenerSemaforoScoreDataROI(69.5).grado).toBe('A'); // Math.round(69.5) === 70
    expect(obtenerSemaforoScoreDataROI(69.4).grado).toBe('B');
    expect(obtenerSemaforoScoreDataROI(56).grado).toBe('B');
    expect(obtenerSemaforoScoreDataROI(55.4).grado).toBe('C');
    expect(obtenerSemaforoScoreDataROI(40).etiqueta).toBe('En Riesgo');
  });
});
