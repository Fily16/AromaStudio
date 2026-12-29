import { describe, expect, it } from 'vitest';
import { elegirCasillas } from './casillas';

const p = (categoria: string, textura: string) => ({ categoria, belleza: { textura } });
const ps = [p('solar', 'barra'), p('solar', 'crema'), p('serums', 'gota'), p('serums', 'gota'), p('cremas', 'crema'), p('limpieza', 'aceite')];

describe('casillas del estante', () => {
  it('alterna portada y textura, la del producto más cercano', () => {
    const r = elegirCasillas(ps, [0, 3, 5], new Set(['solar', 'serums', 'cremas', 'limpieza']), new Set(['gota']));
    expect(r.map((x) => `${x.tipo}:${x.slug}`)).toEqual(['categoria:solar', 'textura:gota', 'categoria:limpieza']);
  });
  it('si no hay render usa otra portada, sin repetir', () => {
    const r = elegirCasillas(ps, [0, 1, 1], new Set(['solar', 'serums']), new Set());
    expect(r.map((x) => x.slug)).toEqual(['solar', 'serums']);
  });
});
