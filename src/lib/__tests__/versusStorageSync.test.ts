import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC,
  leerEstadoDescubridorGlobal,
  guardarCarrerasCompararGlobal,
  guardarPreferenciasDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  limpiarComparadorGlobal
} from '@/lib/excelReportGenerator';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

interface MockWindowEnv {
  sessionStorage: MemoryStorage;
  localStorage: MemoryStorage;
  dispatched: Array<{ type: string; detail: unknown }>;
  dispatchEvent: (evt: Event) => boolean;
}

const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalCustomEventDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'CustomEvent');

function instalarMockWindow(): MockWindowEnv {
  const sessionStorage = new MemoryStorage();
  const localStorage = new MemoryStorage();
  const dispatched: Array<{ type: string; detail: unknown }> = [];

  class MockCustomEvent<T = unknown> extends Event {
    detail: T;
    constructor(type: string, init?: { detail?: T }) {
      super(type);
      this.detail = init?.detail as T;
    }
  }

  Object.defineProperty(globalThis, 'CustomEvent', {
    configurable: true,
    writable: true,
    value: MockCustomEvent
  });

  const mockWindow: MockWindowEnv = {
    sessionStorage,
    localStorage,
    dispatched,
    dispatchEvent(evt: Event) {
      const detail = (evt as { detail?: unknown }).detail;
      dispatched.push({ type: evt.type, detail });
      return true;
    }
  };

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: mockWindow
  });

  return mockWindow;
}

describe('versusStorageSync (Bloque 0)', () => {
  let env: MockWindowEnv;

  beforeEach(() => {
    env = instalarMockWindow();
  });

  afterEach(() => {
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
    if (originalCustomEventDescriptor) {
      Object.defineProperty(globalThis, 'CustomEvent', originalCustomEventDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'CustomEvent');
    }
  });

  it('sincroniza sessionStorage y localStorage en guardar, toggle y limpiar disparando EVENTO_VERSUS_SYNC', () => {
    const guardadas = guardarCarrerasCompararGlobal(['102100', '42100', '102100']);
    expect(guardadas).toEqual(['102100', '042100']);

    const ses1 = JSON.parse(env.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    const loc1 = JSON.parse(env.localStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    expect(ses1.carrerasCompararCves).toEqual(['102100', '042100']);
    expect(loc1.carrerasCompararCves).toEqual(['102100', '042100']);

    // Agregar tercera carrera y verificar tope máximo de 3
    expect(toggleCarreraComparadorGlobal('062100')).toEqual(['102100', '042100', '062100']);
    expect(toggleCarreraComparadorGlobal('093100')).toEqual(['102100', '042100', '062100']);

    // Quitar una carrera existente
    expect(toggleCarreraComparadorGlobal('042100')).toEqual(['102100', '062100']);

    // Vaciar por completo ambas memorias
    limpiarComparadorGlobal();
    const ses2 = JSON.parse(env.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    const loc2 = JSON.parse(env.localStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    expect(ses2.carrerasCompararCves).toEqual([]);
    expect(loc2.carrerasCompararCves).toEqual([]);
    expect(leerEstadoDescubridorGlobal().carrerasCompararCves).toEqual([]);

    const eventosVersus = env.dispatched.filter(e => e.type === EVENTO_VERSUS_SYNC);
    expect(eventosVersus.length).toBeGreaterThanOrEqual(4);
    expect(eventosVersus[eventosVersus.length - 1].detail).toEqual([]);
  });

  it('respeta precedencia estricta de sessionStorage=[] frente a localStorage sucio (cero resurrección)', () => {
    // Simular estado legacy donde localStorage aún conserva carreras pero sessionStorage ya fue vaciado
    env.localStorage.setItem(
      STORAGE_KEY_DESCUBRIDOR,
      JSON.stringify({
        regionActiva: 'norte',
        carrerasCompararCves: ['102100', '042100']
      })
    );
    env.sessionStorage.setItem(
      STORAGE_KEY_DESCUBRIDOR,
      JSON.stringify({
        regionActiva: 'norte',
        carrerasCompararCves: []
      })
    );

    const estado = leerEstadoDescubridorGlobal();
    expect(estado.carrerasCompararCves).toEqual([]);
    expect(estado.regionActiva).toBe('norte');
  });

  it('lee localStorage solo cuando la clave no existe en sessionStorage (nueva pestaña)', () => {
    env.localStorage.setItem(
      STORAGE_KEY_DESCUBRIDOR,
      JSON.stringify({
        regionActiva: 'bajio',
        generoActivo: 2,
        carrerasCompararCves: ['062100', '093100']
      })
    );

    const estado = leerEstadoDescubridorGlobal();
    expect(estado.regionActiva).toBe('bajio');
    expect(estado.generoActivo).toBe(2);
    expect(estado.carrerasCompararCves).toEqual(['062100', '093100']);
  });

  it('preserva campos existentes (regionActiva, modoVistaFiltros, activos) al mutar Versus y preferencias', () => {
    guardarPreferenciasDescubridorGlobal({
      regionActiva: 'norte',
      generoActivo: 2,
      sueldoMinimo: 16500,
      modoEvaluacion: 'afinidad',
      activos: ['remoto', 'ia'],
      modoVistaFiltros: 'colapsado'
    });

    toggleCarreraComparadorGlobal('062100');
    toggleCarreraComparadorGlobal('093100');

    const trasToggle = JSON.parse(env.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    expect(trasToggle.regionActiva).toBe('norte');
    expect(trasToggle.generoActivo).toBe(2);
    expect(trasToggle.sueldoMinimo).toBe(16500);
    expect(trasToggle.modoEvaluacion).toBe('afinidad');
    expect(trasToggle.activos).toEqual(['remoto', 'ia']);
    expect(trasToggle.modoVistaFiltros).toBe('colapsado');
    expect(trasToggle.carrerasCompararCves).toEqual(['062100', '093100']);

    limpiarComparadorGlobal();

    const trasLimpiarSes = JSON.parse(env.sessionStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    const trasLimpiarLoc = JSON.parse(env.localStorage.getItem(STORAGE_KEY_DESCUBRIDOR) || '{}');
    expect(trasLimpiarSes.regionActiva).toBe('norte');
    expect(trasLimpiarSes.modoVistaFiltros).toBe('colapsado');
    expect(trasLimpiarSes.activos).toEqual(['remoto', 'ia']);
    expect(trasLimpiarSes.carrerasCompararCves).toEqual([]);
    expect(trasLimpiarLoc.modoVistaFiltros).toBe('colapsado');
    expect(trasLimpiarLoc.carrerasCompararCves).toEqual([]);

    // Cambiar preferencias después de vaciar jamás resucita carreras en Versus
    guardarPreferenciasDescubridorGlobal({
      regionActiva: 'centro',
      generoActivo: 0,
      sueldoMinimo: 12000,
      modoEvaluacion: 'calificacion',
      activos: [],
      modoVistaFiltros: 'colapsado'
    });
    expect(leerEstadoDescubridorGlobal().carrerasCompararCves).toEqual([]);
    expect(leerEstadoDescubridorGlobal().regionActiva).toBe('centro');
  });
});
