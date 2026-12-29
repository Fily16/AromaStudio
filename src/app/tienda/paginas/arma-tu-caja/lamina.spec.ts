import { describe, expect, it } from 'vitest';
import { ALTO, ANCHO, celdas, renglones } from './lamina';

describe('imagen para compartir', () => {
  for (const t of [6, 12] as const) {
    it(`caja de ${t}: todos los espacios caben, sin pisarse y lejos de los botones de Instagram`, () => {
      const c = celdas(t);
      expect(c).toHaveLength(t);
      for (const x of c) { expect(x.x + x.ancho).toBeLessThanOrEqual(ANCHO + 0.01); expect(x.y).toBeGreaterThanOrEqual(250); expect(x.y + x.alto).toBeLessThan(ALTO - 500); }
      expect(c[1].x).toBeGreaterThan(c[0].x + c[0].ancho);
      expect(c.at(-1)!.y).toBeGreaterThan(c[0].y + c[0].alto);
    });
  }
  it('parte los nombres largos y marca con puntos lo que no entra', () => {
    const cabe = (s: string) => s.length <= 14;
    expect(renglones('Dynasty Cream', cabe, 2)).toEqual(['Dynasty Cream']);
    expect(renglones('Glow Replenishing Rice Milk', cabe, 2)).toEqual(['Glow', 'Replenishing…']);
    expect(renglones('Pore Dark Spot Sunscreen', cabe, 2)).toEqual(['Pore Dark Spot', 'Sunscreen']);
    expect(renglones('', cabe, 2)).toEqual([]);
  });
});
