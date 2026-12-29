import { surtido } from '../../nucleo/cuenta-bolsa';
import { ProductoBelleza } from '../../nucleo/modelos';
import { listaDeVenta, rellenarPrecios } from './hoja';

const p = (slug: string, unidad: number, caja6: number, caja12: number, paso = 'tratar') =>
  ({ slug, paso, marca: 'X', nombreCorto: slug, precios: { caja6, caja12, unidad } }) as unknown as ProductoBelleza;
const A = p('a', 65, 60, 55), B = p('b', 110, 100, 80), C = p('c', 75, 70, 69, 'proteger');

describe('calculadora de ganancia', () => {
  it('rellena los precios con lo que se quiere ganar', () => {
    const r = rellenarPrecios([A, B, C], 12, 20, {}, {});
    expect(r).toEqual({ puestos: { a: 75, b: 100, c: 89 }, propios: [] });
    expect(rellenarPrecios([A], 1, 20, {}, {}).puestos).toEqual({ a: 85 });
  });
  it('no pisa un precio escrito a mano, salvo que se pida', () => {
    const antes = { a: 80, b: 120 };
    expect(rellenarPrecios([A, B], 6, 30, { a: 99, b: 120 }, antes)).toEqual({ puestos: { b: 130 }, propios: ['a'] });
    expect(rellenarPrecios([A, B], 6, 30, { a: null, b: 120 }, antes).propios).toEqual(['a']);
    expect(rellenarPrecios([A, B], 6, 30, { a: 99, b: 120 }, antes, true)).toEqual({ puestos: { a: 90, b: 130 }, propios: [] });
  });
  it('la lista para clientes lleva solo sus precios', () => {
    const l = listaDeVenta([A, { ...B, tamano: '50 ml' }, C], { a: 80, b: 1200.5 }, 'Lista de precios');
    expect(l).toBe('Lista de precios\n\nX a: S/ 80\nX b (50 ml): S/ 1,200.50');
    expect(listaDeVenta([A], {}, 'Lista')).toBe('');
  });
  it('surtido alterna pasos sin repetir', () => {
    expect(surtido([A, B, C], 12).map((x) => x.slug)).toEqual(['a', 'c', 'b']);
    expect(surtido([A, B, C], 2)).toHaveLength(2);
  });
});
