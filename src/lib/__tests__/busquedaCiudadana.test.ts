import { describe, it, expect } from 'vitest';
import {
  coincideBusquedaCiudadana,
  normalizarTextoBusqueda
} from '@/lib/dataroiEngine';

describe('coincideBusquedaCiudadana y normalizarTextoBusqueda', () => {
  it('normaliza acentos NFD y distingue mayúsculas/minúsculas', () => {
    expect(normalizarTextoBusqueda('  Médico Cirujano · 091100 ')).toBe('medico cirujano · 091100');
    expect(coincideBusquedaCiudadana('médico', ['Medicina General'])).toBe(true);
    expect(coincideBusquedaCiudadana('odontologo', ['Estomatología y Odontología'])).toBe(true);
  });

  it('evita falsos positivos del alias tic en Ciencias Políticas (anti-regresión 6B-bis)', () => {
    const cienciasPoliticas = ['Ciencias Políticas y Administración Pública', '031300'];
    const software = ['Desarrollo de Software', '061300'];
    const innovacionTic = ['Innovación en TIC y Sistemas Digitales', '061000'];
    const computacion = ['Ciencias Computacionales', '061100'];
    const informatica = ['Informática', '061200'];

    for (const consulta of ['sistemas', 'programacion', 'computacion', 'codigo', 'informatico', 'siste']) {
      expect(coincideBusquedaCiudadana(consulta, cienciasPoliticas)).toBe(false);
    }

    expect(coincideBusquedaCiudadana('sistemas', software)).toBe(true);
    expect(coincideBusquedaCiudadana('sistemas', innovacionTic)).toBe(true);
    expect(coincideBusquedaCiudadana('programacion', computacion)).toBe(true);
    expect(coincideBusquedaCiudadana('programacion', informatica)).toBe(true);
  });

  it('maneja el alias profe sin activar falsos positivos en Ingeniería Mecánica', () => {
    expect(coincideBusquedaCiudadana('profe', ['Formación Docente para Educación Primaria'])).toBe(true);
    expect(coincideBusquedaCiudadana('profe', ['Pedagogía'])).toBe(true);
    expect(coincideBusquedaCiudadana('profe', ['Ingeniería mecánica y profesiones afines al trabajo metálico', '071100'])).toBe(false);
  });

  it('acepta consultas vacías y búsquedas multi-token', () => {
    expect(coincideBusquedaCiudadana('', ['Derecho'])).toBe(true);
    expect(coincideBusquedaCiudadana('medicina 091100', ['Medicina General', '091100'])).toBe(true);
    expect(coincideBusquedaCiudadana('abogado civil', ['Derecho Civil', '033100'])).toBe(true);
    expect(coincideBusquedaCiudadana('abogado penal', ['Derecho Civil', '033100'])).toBe(false);
  });
});
