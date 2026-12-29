import { describe, expect, it } from 'vitest';
import { CajaGuardada, ProductoBelleza } from '../../nucleo/modelos';
import { verCaja } from '../../nucleo/caja.service';
import { contraste, tintaSobre } from '../../ui/tono';
import { antesDe, desde, mesaDe } from './cuenta';
import { altoEnEspacio, moverFoco, planoCalculado } from './plano';
import { arco } from './vuelo';

const p = (slug: string, caja6: number, caja12: number) =>
  ({ slug, precios: { caja6, caja12, unidad: null }, recorte: { src: '', alt: '', ancho: 300, alto: 900 }, textura: 'crema', tono: '#5FC46F' }) as unknown as ProductoBelleza;
const A = p('a', 60, 50), B = p('b', 100, 90);
const caja = (tamano: 6 | 12, slugs: string[]) =>
  verCaja({ id: 'x', tamano, espacios: Array.from({ length: tamano }, (_, i) => slugs[i] ?? null) } as CajaGuardada, (s) => (s === 'a' ? A : B));

describe('precio que se muestra al armar la caja', () => {
  it('caja de 12 a medias: precio de 6 y nada tachado', () => {
    const c = caja(12, ['a', 'b']);
    expect([c.precioPromedio, antesDe(c)]).toEqual([80, null]);
  });
  it('caja de 12 completa: tacha el de 6 y cuadra con el ahorro', () => {
    const c = caja(12, Array(12).fill('a'));
    expect([c.precioPromedio, antesDe(c), c.total]).toEqual([50, 60, 600]);
  });
  it('desde: el más barato de ese tamaño', () => { expect(desde([A, B], 12)).toBe(50); expect(desde([], 6)).toBeNull(); });
});

describe('plano de la caja', () => {
  for (const t of [6, 12] as const) {
    it(`caja de ${t}: espacios dentro del cuadro y sin pisarse`, () => {
      const { espacios } = planoCalculado(t);
      expect(espacios).toHaveLength(t);
      for (const e of espacios) { expect(e.x).toBeGreaterThan(0); expect(e.x + e.ancho).toBeLessThan(100); expect(e.y + e.alto).toBeLessThan(100); }
      expect(espacios[1].x).toBeGreaterThan(espacios[0].x + espacios[0].ancho);
      expect(espacios[t / 2].y).toBeGreaterThan(espacios[0].y + espacios[0].alto);
    });
  }
  it('las flechas no se salen de la caja', () => {
    expect(moverFoco(0, 'ArrowLeft', 6)).toBe(0);
    expect(moverFoco(2, 'ArrowRight', 6)).toBe(2);
    expect(moverFoco(1, 'ArrowDown', 6)).toBe(4);
    expect(moverFoco(1, 'ArrowDown', 12)).toBe(7);
    expect(moverFoco(7, 'ArrowDown', 12)).toBe(7);
  });
  it('un pote ocupa menos alto que un tubo', () => {
    const forma = (ancho: number, alto: number, textura = 'crema') => altoEnEspacio({ textura, recorte: { src: '', alt: '', ancho, alto } });
    expect(forma(1200, 1000)).toBeLessThan(forma(300, 1000));
    expect(forma(500, 1000, 'barra')).toBeLessThan(forma(500, 1000));
  });
});

describe('mesa y vuelo', () => {
  it('un tono casi igual a la caja no la borra', () => expect(mesaDe('#303024', '#f6f0ea')).toBe('#f6f0ea'));
  it('el texto sobre la mesa siempre se lee', () => {
    for (const t of ['#5FC46F', '#D81E49', '#EF5B7E', '#C8364A', '#8A1230', '#45A6E0']) {
      const m = mesaDe(t, '#f6f0ea');
      expect(contraste(m, tintaSobre(m))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('el vuelo empieza en la repisa, sube y termina en el centro del espacio', () => {
    const v = arco({ left: 0, top: 500, width: 100, height: 200 }, { left: 300, top: 100, width: 50, height: 100 }, 80);
    expect(v[0].x).toBeCloseTo(0); expect(v[0].y).toBeCloseTo(0); expect(v[0].escala).toBe(1);
    const fin = v.at(-1)!;
    expect(fin.x).toBeCloseTo(275); expect(fin.y).toBeCloseTo(-450); expect(fin.escala).toBeCloseTo(0.5);
    expect(Math.max(...v.map((c) => c.escala))).toBeGreaterThan(1);
  });
});
