import BELLEZA from '../../../../public/contenido/belleza.json';
import DATOS from '../../../../public/contenido/precios-mercado.json';
import { REGLA, leerMercado, mediana, referenciaMercado } from './mercado';

const HOY = new Date('2026-12-30T12:00:00-05:00'), m = (p: number[], c = p) => ({ fecha: '2026-12-29', productos: [{ slug: 'x', precios: p, conTamano: c }] });

describe('cuánto cuesta en otras tiendas', () => {
  it('la mediana cuenta a todos; se dice con 5 avisos o más y 5 % o más a favor', () => {
    expect([mediana([3, 1, 2]), mediana([4, 1, 2, 3])]).toEqual([2, 2.5]);
    expect(referenciaMercado(m([50, 80, 89.9, 95, 100]), 'x', 85, HOY)).toEqual({ mediana: 89, avisos: 5, fecha: '29/12/2026' });
    expect(referenciaMercado(m([50, 80, 90, 95, 100]), 'x', 86, HOY)).toBeNull();
    expect(referenciaMercado(m([90, 90, 90, 90]), 'x', 10, HOY)).toBeNull();
    // Si solo sale a favor por los avisos que no dicen el tamaño, no se dice.
    expect(referenciaMercado(m([70, 70, 90, 95, 100], [70, 70]), 'x', 80, HOY)).toBeNull();
    expect([referenciaMercado(m([90, 90, 90, 90, 90]), 'otro', 10, HOY), referenciaMercado(m([90, 90, 90, 90, 90]), 'x', null, HOY)]).toEqual([null, null]);
  });
  it('se quita solo a los 45 días, y nunca antes de la fecha', () => {
    const el = (f: string) => !!referenciaMercado(m([90, 90, 90, 90, 90]), 'x', 80, new Date(f));
    expect([el('2026-12-28T12:00:00-05:00'), el('2026-12-29T00:00:00-05:00'), el('2027-02-12T23:00:00-05:00'), el('2027-02-13T00:00:00-05:00')]).toEqual([false, true, true, false]);
  });
  it('un archivo mal escrito no muestra nada', () => {
    for (const x of [null, {}, { fecha: '29/12/2026', productos: [] }, { fecha: '2026-13-45', productos: [] }, { fecha: '2026-12-29', productos: {} }]) expect(leerMercado(x)).toEqual({ fecha: '', productos: [] });
    expect(leerMercado({ fecha: '2026-12-29', productos: [{ slug: 'a', precios: ['9'], conTamano: [] }, { slug: 'b', precios: [1], conTamano: [1, 2] }, null, { slug: 'c', precios: [9], conTamano: [] }] }).productos.map((p) => p.slug)).toEqual(['c']);
  });
  it('lo publicado: cada producto existe, cumple la regla con su precio de hoy y nada queda fuera del archivo', () => {
    const leido = leerMercado(DATOS); expect([leido.productos.length, leido.fecha, REGLA.dias]).toEqual([DATOS.productos.length, '2026-12-29', 45]);
    for (const p of leido.productos) { const b = BELLEZA.productos.find((x) => x.slug === p.slug); expect([p.slug, !!b, !!referenciaMercado(leido, p.slug, b!.precios.unidad, HOY)]).toEqual([p.slug, true, true]); }
  });
});
