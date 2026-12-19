import { describe, it, expect } from 'vitest';
import {
  calcularPosicionesBeeswarm,
  calcularRiesgoIaStatsNacional,
  normalizarTipoExposicionIA
} from '@/lib/riesgoIaBeeswarm';
import { obtenerCampoAmplioCMPECorto } from '@/lib/carreraDiagnostico';

describe('riesgoIaBeeswarm', () => {
  const muestra = [
    { cve: '091100', nombre: 'Medicina', riesgo: 15, rawTipo: 'resiliente' },
    { cve: '093100', nombre: 'Odontología', riesgo: 18, rawTipo: 'resiliente' },
    { cve: '062100', nombre: 'Telecomunicaciones', riesgo: 48, rawTipo: 'aumentacion' },
    { cve: '061100', nombre: 'Computación', riesgo: 42, rawTipo: 'aumentacion' },
    { cve: '061200', nombre: 'Software', riesgo: 44, rawTipo: 'aumentacion' },
    { cve: '041100', nombre: 'Contabilidad', riesgo: 76, rawTipo: 'automatizacion' },
    { cve: '041200', nombre: 'Administración', riesgo: 68, rawTipo: 'automatizacion' }
  ];

  it('normaliza tipos de exposición y calcula conteos dinámicos, media CMPE y ranking', () => {
    expect(normalizarTipoExposicionIA('RESILIENTE', 50)).toBe('resiliente');
    expect(normalizarTipoExposicionIA(null, 15)).toBe('resiliente');
    expect(normalizarTipoExposicionIA(null, 45)).toBe('aumentacion');
    expect(normalizarTipoExposicionIA(null, 75)).toBe('automatizacion');

    const stats = calcularRiesgoIaStatsNacional({
      cveActiva: '062100',
      riesgoActualNac: 48,
      certificadas: muestra
    });

    expect(stats.totalCertificadas).toBe(7);
    expect(stats.conteoRegimenes).toEqual({
      presencial: 2,
      asistida: 3,
      automatizacion: 2
    });
    expect(
      stats.conteoRegimenes.presencial +
        stats.conteoRegimenes.asistida +
        stats.conteoRegimenes.automatizacion
    ).toBe(stats.totalCertificadas);
    expect(stats.posicionExposicion).toBe(3); // 76 y 68 > 48
    expect(stats.totalAreaCMPE).toBe(3);
    expect(stats.mediaAreaCMPE).toBe(44.7); // (48 + 42 + 44) / 3
    expect(stats.distribucionCarreras[0].cve).toBe('091100');
    expect(stats.distribucionCarreras[stats.distribucionCarreras.length - 1].cve).toBe('041100');
  });

  it('empaca 66 carreras determinísticamente sin solapes en escritorio y móvil, incluyendo extremos 0 y 100', () => {
    const items66 = Array.from({ length: 66 }, (_, idx) => {
      const riesgo = idx === 0 ? 0 : idx === 65 ? 100 : 12 + ((idx * 17) % 75);
      return {
        cve: `06${String(idx).padStart(4, '0')}`,
        nombre: `Carrera ${idx}`,
        riesgo,
        tipo: normalizarTipoExposicionIA(null, riesgo)
      };
    });

    const cfgDesktop = {
      plotLeft: 28,
      plotRight: 1092,
      centerY: 84,
      minY: 50,
      maxY: 118,
      radius: 4.3,
      activeRadius: 6.6,
      gap: 1.6
    };
    const cfgMobile = {
      plotLeft: 14,
      plotRight: 306,
      centerY: 84,
      minY: 50,
      maxY: 118,
      radius: 3.4,
      activeRadius: 5.6,
      gap: 1.1
    };

    const desk1 = calcularPosicionesBeeswarm(items66, '060010', cfgDesktop);
    const desk2 = calcularPosicionesBeeswarm(items66, '060010', cfgDesktop);
    expect(desk1).toEqual(desk2);
    expect(desk1).toHaveLength(66);

    const mob = calcularPosicionesBeeswarm(items66, '060010', cfgMobile);
    expect(mob).toHaveLength(66);

    for (const [lista, cfg] of [
      [desk1, cfgDesktop],
      [mob, cfgMobile]
    ] as const) {
      for (const pt of lista) {
        expect(pt.cx - pt.r).toBeGreaterThanOrEqual(cfg.plotLeft - 0.05);
        expect(pt.cx + pt.r).toBeLessThanOrEqual(cfg.plotRight + 0.05);
        expect(pt.cy - pt.r).toBeGreaterThanOrEqual(cfg.minY - 0.05);
        expect(pt.cy + pt.r).toBeLessThanOrEqual(cfg.maxY + 0.05);
      }

      for (let i = 0; i < lista.length; i++) {
        for (let j = i + 1; j < lista.length; j++) {
          const dist = Math.hypot(lista[i].cx - lista[j].cx, lista[i].cy - lista[j].cy);
          expect(dist).toBeGreaterThanOrEqual(lista[i].r + lista[j].r - 0.05);
        }
      }
    }
  });

  it('devuelve etiquetas cortas CMPE para los 10 campos amplios', () => {
    expect(obtenerCampoAmplioCMPECorto('062100')).toBe('TIC y cómputo');
    expect(obtenerCampoAmplioCMPECorto('091100')).toBe('Salud');
    expect(obtenerCampoAmplioCMPECorto('041100')).toBe('Admin. y neg.');
    expect(obtenerCampoAmplioCMPECorto('999999')).toBeNull();
  });
});
