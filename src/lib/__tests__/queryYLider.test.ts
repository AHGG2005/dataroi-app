import { describe, it, expect } from 'vitest';
import { META_PIPELINE_FALLBACK } from '@/lib/dataroiEngine';
import {
  parsearQueryCarrera,
  resolverEtiquetaLider,
  type FilaComparativaRegionalUI
} from '@/lib/carreraDiagnostico';

describe('parsearQueryCarrera', () => {
  it('interpreta parámetros válidos de URL y conserva defaults fuera de rango', () => {
    const params = new URLSearchParams(
      'region=norte&genero=mujeres&uni=personalizada&sem=10&col=4500&tit=8000&trab=0.5&gasto=supervivencia'
    );
    const res = parsearQueryCarrera(params, META_PIPELINE_FALLBACK.costos_roi, 9);
    expect(res.hasParams).toBe(true);
    expect(res.region).toBe('norte');
    expect(res.genero).toBe('mujeres');
    expect(res.vinoDeDescubridor).toBe(true);
    expect(res.uni).toBe('personalizada');
    expect(res.gaveta).toBe(true);
    expect(res.sem).toBe(10);
    expect(res.col).toBe(4500);
    expect(res.tit).toBe(8000);
    expect(res.trab).toBe(0.5);
    expect(res.gasto).toBe('supervivencia');

    const invalido = new URLSearchParams('sem=99&col=-50&region=marte&tasa=99');
    const resInv = parsearQueryCarrera(invalido, META_PIPELINE_FALLBACK.costos_roi, 9);
    expect(resInv.region).toBeUndefined();
    expect(resInv.sem).toBe(9);
    expect(resInv.col).toBe(META_PIPELINE_FALLBACK.costos_roi.publica.colegiatura_mensual);
    expect(resInv.tasa).toBeUndefined();
    expect(resInv.abrirZona30A).toBe(false);

    const conTasa = new URLSearchParams('uni=publica&trab=0.5&tasa=7.0');
    const resTasa = parsearQueryCarrera(conTasa, META_PIPELINE_FALLBACK.costos_roi, 9);
    expect(resTasa.uni).toBe('publica');
    expect(resTasa.trab).toBe(0.5);
    expect(resTasa.tasa).toBe(7.0);
    expect(resTasa.abrirZona30A).toBe(true);

    const sinGasto = new URLSearchParams('gasto=ninguno');
    expect(parsearQueryCarrera(sinGasto, META_PIPELINE_FALLBACK.costos_roi, 9).gasto).toBe('ninguno');
    const sinGastoAlias = new URLSearchParams('gasto=0');
    expect(parsearQueryCarrera(sinGastoAlias, META_PIPELINE_FALLBACK.costos_roi, 9).gasto).toBe('ninguno');
  });
});

describe('resolverEtiquetaLider', () => {
  const mkFila = (
    region: FilaComparativaRegionalUI['region'],
    sueldoCarrera: number,
    formalidadPct: number,
    scoreDataROIRegional: number
  ): FilaComparativaRegionalUI => ({
    region,
    nombreCorto: region,
    estados: '',
    sueldoCarrera,
    sueldoPrepa: 10000,
    premioPct: 50,
    formalidadPct,
    formalidadPrepaPct: 42,
    diffFormalidadPts: formalidadPct - 42,
    celdaDisponible: true,
    scoreDataROIRegional,
    roiPublicaReg: 4,
    roiPrivadaReg: 7,
    calidadOitReg: 60,
    sectorDominanteReg: 'PYME',
    nepotismoReg: 35,
    estratoReg: 2.5
  });

  it('asigna lider cuando supera >= 1% y recurre a calificacion en empate técnico', () => {
    const conLider = [mkFila('norte', 22000, 75, 72), mkFila('centro', 20000, 72, 68)];
    expect(resolverEtiquetaLider(conLider, 'norte', 'sueldo')).toBe('lider');
    expect(resolverEtiquetaLider(conLider, 'centro', 'sueldo')).toBeNull();

    const empateSalario = [mkFila('norte', 20100, 75, 76), mkFila('centro', 20000, 72, 68)];
    expect(resolverEtiquetaLider(empateSalario, 'norte', 'sueldo')).toBe('calificacion');
  });
});
