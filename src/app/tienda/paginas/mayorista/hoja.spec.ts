import { surtido } from '../../nucleo/cuenta-bolsa';
import { ProductoBelleza } from '../../nucleo/modelos';
import { cuentaDe, cuentas, leerCantidad, listaDeVenta, regla, rellenarPrecios } from './hoja';

const p = (slug: string, unidad: number, caja6: number, caja12: number, paso = 'tratar') =>
  ({ slug, paso, marca: 'X', nombreCorto: slug, precios: { caja6, caja12, unidad } }) as unknown as ProductoBelleza;
const A = p('a', 65, 60, 55), B = p('b', 110, 100, 80), C = p('c', 75, 70, 69, 'proteger');
const de = (c: Record<string, number>, precios: Record<string, number | null> = {}) => cuentas(cuentaDe(c, [A, B, C]), precios);

describe('hoja de pedido', () => {
  it('lee cantidades raras sin romperse', () => {
    expect(['', 'abc', '-3', '4.9', ' 7 ', '99999'].map((x) => leerCantidad(x))).toEqual([0, 0, 3, 49, 7, 120]);
  });
  it('el precio sale del total surtido: de 1 a 5, desde 6 y desde 12', () => {
    expect([de({ a: 5 }), de({ a: 5, b: 1 }), de({ a: 6, b: 6 })].map((r) => [r.total.tramo, r.total.inversion, r.total.ahorro]))
      .toEqual([[1, 325, 0], [6, 400, 35], [12, 810, 240]]);
  });
  it('no muestra ganancia total si falta un precio de venta; sí la de cada fila', () => {
    const r = de({ a: 3, b: 3 }, { a: 80 });
    expect([r.filas['a'].ganancia, r.filas['b'].ganancia, r.total.ganancia, r.total.sinPrecio]).toEqual([60, null, null, 1]);
    expect(de({ a: 3, b: 3 }, { a: 80, b: 90 }).total).toMatchObject({ venta: 510, ganancia: 30, porcentaje: 6 });
  });
  it('muestra la pérdida como negativa', () => {
    expect(de({ a: 6 }, { a: 50 }).total).toMatchObject({ ganancia: -60, porcentaje: -17 });
  });
  it('rellena los precios con lo que se quiere ganar y la ganancia cuadra', () => {
    const r = rellenarPrecios([A, B, C], 12, 20, {}, {});
    expect(r).toEqual({ puestos: { a: 75, b: 100, c: 89 }, propios: [] });
    expect(de({ a: 6, b: 6 }, r.puestos).total.ganancia).toBe(240);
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
  it('la regla no pasa del total y reconoce la pérdida', () => {
    expect(regla(60, 80, 80)).toEqual({ costo: 0.75, ganancia: 0.25, pierde: false });
    expect(regla(60, 50, 60)).toEqual({ costo: 1, ganancia: 0, pierde: true });
    expect(regla(60, null, 0).ganancia).toBe(0);
  });
});
