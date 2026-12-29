import { ProductoBelleza } from '../../nucleo/modelos';
import { costoDe, cuentas, leerCantidad, listaDeVenta, regla, rellenarPrecios, repartir, surtido, tamanosPara } from './hoja';

const p = (slug: string, caja6: number, caja12: number, paso = 'tratar') =>
  ({ slug, paso, marca: 'X', nombreCorto: slug, precios: { caja6, caja12, unidad: null } }) as unknown as ProductoBelleza;
const A = p('a', 60, 55), B = p('b', 100, 80), C = p('c', 70, 69, 'proteger');

describe('hoja de pedido', () => {
  it('lee cantidades raras sin romperse', () => {
    expect(['', 'abc', '-3', '4.9', ' 7 ', '99999'].map((x) => leerCantidad(x))).toEqual([0, 0, 3, 49, 7, 120]);
  });
  it('elige las cajas según las unidades', () => {
    expect([0, 1, 6, 7, 12, 13, 18, 19, 24].map(tamanosPara)).toEqual([[], [6], [6], [12], [12], [12, 6], [12, 6], [12, 12], [12, 12]]);
  });
  it('pone en la caja de 12 lo que más baja y conserva todas las unidades', () => {
    const cajas = repartir({ a: 6, b: 12 }, [A, B, C]);
    expect(cajas.map((c) => [c.tamano, c.llenos, c.total])).toEqual([[12, 12, 960], [6, 6, 360]]);
    expect(cajas.every((c) => c.completa)).toBe(true);
  });
  it('una caja de 12 a medias dice cuánto falta y cuenta el precio de caja de 6', () => {
    const cajas = repartir({ a: 8 }, [A, B, C]);
    expect(cuentas(cajas, {}).total).toMatchObject({ unidades: 8, inversion: 480, ahorro: 0, faltan: 4, sinPrecio: 1, ganancia: null, venta: null });
  });
  it('no muestra ganancia total si falta un precio de venta; sí la de cada fila', () => {
    const cajas = repartir({ a: 3, b: 3 }, [A, B, C]);
    const r = cuentas(cajas, { a: 80 });
    expect([r.filas['a'].ganancia, r.filas['b'].ganancia, r.total.ganancia]).toEqual([60, null, null]);
    expect(cuentas(cajas, { a: 80, b: 90 }).total).toMatchObject({ venta: 510, ganancia: 30, porcentaje: 6 });
  });
  it('muestra la pérdida como negativa', () => {
    expect(cuentas(repartir({ a: 6 }, [A]), { a: 50 }).total).toMatchObject({ ganancia: -60, porcentaje: -17 });
  });
  it('un producto repartido entre dos tamaños no tiene un solo costo por unidad', () => {
    const r = cuentas(repartir({ a: 18 }, [A]), { a: 80 });
    expect(r.filas['a']).toEqual({ cantidad: 18, inversion: 12 * 55 + 6 * 60, costoUnidad: null, ganancia: 420 });
  });
  it('rellena los precios con lo que se quiere ganar y la ganancia cuadra', () => {
    const cajas = repartir({ a: 6, b: 6 }, [A, B, C]);
    const r = rellenarPrecios([A, B, C], cuentas(cajas, {}).filas, 20, {}, {});
    expect(r).toEqual({ puestos: { a: 75, b: 100, c: 90 }, propios: [] });
    expect(cuentas(cajas, r.puestos).total.ganancia).toBe(240);
  });
  it('no pisa un precio escrito a mano, salvo que se pida', () => {
    const filas = cuentas(repartir({ a: 6 }, [A, B]), {}).filas;
    const antes = { a: 80, b: 120 };
    expect(rellenarPrecios([A, B], filas, 30, { a: 99, b: 120 }, antes)).toEqual({ puestos: { b: 130 }, propios: ['a'] });
    expect(rellenarPrecios([A, B], filas, 30, { a: null, b: 120 }, antes).propios).toEqual(['a']);
    expect(rellenarPrecios([A, B], filas, 30, { a: 99, b: 120 }, antes, true)).toEqual({ puestos: { a: 90, b: 130 }, propios: [] });
  });
  it('sin unidades o repartido en dos cajas usa el precio de caja de 6', () => {
    expect([costoDe(A, null), costoDe(A, cuentas(repartir({ a: 18 }, [A]), {}).filas['a'])]).toEqual([60, 60]);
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
