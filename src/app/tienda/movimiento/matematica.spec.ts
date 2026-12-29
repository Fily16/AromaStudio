import { describe, expect, it } from 'vitest';
import {
  anclaEnLienzo,
  avance,
  cuadroCercano,
  cuadroEn,
  encajar,
  juegoActivo,
  leerEscena,
  ordenPrecarga,
  rutaCuadro,
  sinQuietos,
  tramo,
} from './matematica';

describe('motor de scroll: cálculos', () => {
  it('avance va de 0 a 1 mientras el contenido está fijado', () => {
    expect(avance(100, 3000, 1000)).toBe(0);
    expect(avance(0, 3000, 1000)).toBe(0);
    expect(avance(-1000, 3000, 1000)).toBe(0.5);
    expect(avance(-5000, 3000, 1000)).toBe(1);
    expect(avance(64, 3000, 1000, 64)).toBe(0);
  });
  it('un bloque sin recorrido no divide por cero', () => {
    expect(avance(10, 500, 900)).toBe(0);
    expect(avance(-10, 500, 900)).toBe(1);
  });
  it('tramo recorta y soporta tramos vacíos', () => {
    expect(tramo(0.1, 0.2, 0.4)).toBe(0);
    expect(tramo(0.3, 0.2, 0.4)).toBeCloseTo(0.5);
    expect(tramo(0.9, 0.2, 0.4)).toBe(1);
    expect(tramo(0.5, 0.5, 0.5)).toBe(1);
  });
  it('cuadroEn cubre el primero y el último', () => {
    expect(cuadroEn(0, 90)).toBe(0);
    expect(cuadroEn(1, 90)).toBe(89);
    expect(cuadroEn(2, 90)).toBe(89);
    expect(cuadroEn(0.5, 1)).toBe(0);
  });
  it('ordenPrecarga trae todos los cuadros una sola vez, extremos primero', () => {
    for (const n of [1, 2, 7, 90, 121]) {
      const o = ordenPrecarga(n);
      expect(o.length).toBe(n);
      expect(new Set(o).size).toBe(n);
      expect(Math.max(...o)).toBe(n - 1);
    }
    expect(ordenPrecarga(90).slice(0, 3)).toEqual([0, 89, 64]);
    expect(ordenPrecarga(0)).toEqual([]);
  });
  it('cuadroCercano elige el más próximo ya descargado', () => {
    const listos = new Set([0, 8, 16]);
    expect(cuadroCercano(listos, 5, 20)).toBe(8);
    expect(cuadroCercano(listos, 3, 20)).toBe(0);
    expect(cuadroCercano(listos, 19, 20)).toBe(16);
    expect(cuadroCercano(new Set(), 3, 20)).toBe(-1);
  });
  it('encajar contiene o cubre respetando el foco', () => {
    const c = { ancho: 1000, alto: 500 };
    expect(encajar(c, { ancho: 400, alto: 800 })).toEqual({ x: 0, y: 300, ancho: 400, alto: 200 });
    expect(encajar(c, { ancho: 400, alto: 800 }, 'cubrir')).toEqual({
      x: -600,
      y: 0,
      ancho: 1600,
      alto: 800,
    });
    expect(encajar(c, { ancho: 400, alto: 800 }, 'contener', [0.5, 1]).y).toBe(600);
  });
  it('anclaEnLienzo pasa de porcentajes a píxeles', () => {
    expect(anclaEnLienzo([10, 50, 25, 20], { x: 10, y: 20, ancho: 200, alto: 400 })).toEqual({
      x: 110,
      y: 120,
      alto: 80,
    });
  });
  it('rutaCuadro numera desde 001', () => {
    expect(rutaCuadro('pc/%03d.webp', 0)).toBe('pc/001.webp');
    expect(rutaCuadro('pc/%03d.webp', 119)).toBe('pc/120.webp');
  });
  it('leerEscena tolera datos incompletos y rechaza los inservibles', () => {
    const pc = { ruta: 'pc/%03d.webp', ancho: 1600, alto: 1200 };
    const e = leerEscena({
      cuadros: 90,
      pc,
      fijo: 'fijo.webp',
      anclas: { a: [1, 2, 3, 4], mala: [1, 'x'] },
    });
    expect(e?.movil).toEqual(pc);
    expect(e?.anclas).toEqual({ a: [1, 2, 3, 4] });
    expect(leerEscena(null)).toBeNull();
    expect(leerEscena({ cuadros: 0, pc })).toBeNull();
    expect(leerEscena({ cuadros: 10, pc: { ruta: 'x.webp', ancho: 1, alto: 1 } })).toBeNull();
  });
  it('un tramo quieto se dibuja con su primer cuadro', () => {
    // Cuadros 26 a 70 (desde 1) iguales: índices 25 a 69.
    expect([24, 25, 26, 69, 70].map((i) => sinQuietos(i, [26, 70]))).toEqual([24, 25, 25, 25, 70]);
    expect(sinQuietos(40)).toBe(40);
    const pc = { ruta: 'pc/%03d.webp', ancho: 1600, alto: 1000, quietos: [26, 70] };
    expect(leerEscena({ cuadros: 90, pc })?.pc.quietos).toEqual([26, 70]);
    expect(
      leerEscena({ cuadros: 90, pc: { ...pc, quietos: [70, 26] } })?.pc.quietos,
    ).toBeUndefined();
  });
  it('el celular puede llevar menos cuadros y sus propias anclas', () => {
    const pc = { ruta: 'pc/%03d.webp', ancho: 1600, alto: 1200 };
    const movil = { ruta: 'movil/%03d.webp', ancho: 900, alto: 1200, cuadros: 60 };
    const base = {
      cuadros: 119,
      pc,
      movil,
      anclas: { sello: [119, 50, 50, 10], medio: [60, 40, 30, 20] },
    };
    const e = leerEscena({ ...base, anclasMovil: { sello: [58, 48, 52, 14], mala: [1] } })!;
    expect(e.movil).toEqual(movil);
    expect(juegoActivo(e, false)).toEqual({ juego: pc, cuadros: 119, anclas: e.anclas });
    expect(juegoActivo(e, true)).toEqual({
      juego: movil,
      cuadros: 60,
      anclas: { sello: [58, 48, 52, 14] },
    });
    // Sin anclasMovil, el cuadro se lleva a la cuenta del celular.
    expect(juegoActivo(leerEscena(base)!, true).anclas).toEqual({
      sello: [60, 50, 50, 10],
      medio: [31, 40, 30, 20],
    });
    // Cuadros inválidos: vale la cuenta general. Sin juego de celular: se usa el de computadora entero.
    expect(
      juegoActivo(leerEscena({ ...base, movil: { ...movil, cuadros: 0 } })!, true).cuadros,
    ).toBe(119);
    expect(
      juegoActivo(
        leerEscena({ ...base, movil: undefined, anclasMovil: { sello: [5, 1, 1, 1] } })!,
        true,
      ).anclas,
    ).toEqual(e.anclas);
  });
});
