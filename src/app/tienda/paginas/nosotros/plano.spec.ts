import { Ancla } from '../../movimiento/matematica';
import { apilado, marcoCaja, repisas } from './plano';

const piezas = Array.from({ length: 12 }, (_, i) => ({ ancla: [26, 20 + ((i * 7) % 12) * 3, 57 + i * 2, 18 + (i % 5) * 5] as Ancla, razon: 0.34 }));
const pantallas: [number, number, number, boolean][] = [[390, 750, 260, true], [360, 548, 240, true], [768, 920, 330, false], [1024, 660, 400, false], [1440, 800, 420, false], [1920, 980, 420, false]];

describe('portada de Nosotros', () => {
  it('la caja entra en la pantalla y su borde de arriba queda tapado', () => {
    for (const [ancho, alto, franja, cel] of pantallas) {
      const m = { ancho, alto, franja }, c = marcoCaja(m, cel);
      const [izq, der] = cel ? [0.03, 0.98] : [0.022, 0.66];
      expect(c.x + c.ancho * izq).toBeGreaterThan(-ancho * 0.03);
      expect(c.x + c.ancho * der).toBeLessThan(ancho * 1.03);
      expect(c.y).toBeLessThanOrEqual(apilado(m, cel) ? franja : 0);
      if (apilado(m, cel)) expect(c.y + c.alto * (cel ? 0.17 : 0.12)).toBeGreaterThan(franja);
      expect(c.y + c.alto).toBeLessThanOrEqual(alto + 1);
    }
  });
  it('las piezas comparten base, no se pisan y no se salen', () => {
    for (const [ancho, alto, franja, cel] of pantallas) {
      const m = { ancho, alto, franja }, r = repisas(piezas, m, cel, 16);
      expect(new Set(r.map((x) => Math.round(x.base))).size).toBe(apilado(m, cel) ? 2 : 1);
      for (const base of new Set(r.map((x) => x.base))) {
        const f = r.map((x, i) => ({ ...x, w: x.alto * piezas[i].razon })).filter((x) => x.base === base).sort((a, b) => a.x - b.x);
        expect(f[0].x - f[0].w / 2).toBeGreaterThanOrEqual(15.9);
        expect(f.at(-1)!.x + f.at(-1)!.w / 2).toBeLessThanOrEqual(ancho - 15.9);
        f.slice(1).forEach((x, i) => expect(x.x - x.w / 2 - (f[i].x + f[i].w / 2)).toBeGreaterThan(7.9));
      }
    }
  });
});
