import { describe, expect, it } from 'vitest';
import { VistaProducto } from '../../../nucleo/modelos';
import { altoEnRepisa, conPrecioDeCaja, hoyPrimero, huecoFinal, lugarDeDoble } from './estante';
import { precioDeHoy } from '../../../ui/precio-hoy';
import { paraPerfumes } from './panel-perfumes.component';
import { Publicacion } from '../../../nucleo/modelos';

const v = (estado: string) => ({
  estado, precio: { valor: 59, texto: 'S/ 59', explicacion: 'por unidad en caja de 6', antes: null, ahorroPct: null,
    lineas: [{ etiqueta: 'por unidad en caja de 6', valor: 59, texto: 'S/ 59' }, { etiqueta: 'por unidad en caja de 12', valor: 54, texto: 'S/ 54' }] },
}) as unknown as VistaProducto;

describe('perfumes con el encargo cerrado', () => {
  const p = (clave: string, estado: string, encargo: boolean) => ({ clave, estado,
    canales: [...(estado === 'inmediata' ? [{ canal: 'STOCK', disponible: true }] : []), { canal: 'CONSOLIDADO', disponible: encargo }],
    precio: { lineas: [...(estado === 'inmediata' ? [{ texto: 'S/ 111' }] : []), { texto: 'S/ 96' }] } }) as unknown as VistaProducto;
  it('la tarjeta de hoy enseña solo su precio; con el encargo abierto, los dos', () => {
    expect(precioDeHoy(p('a', 'inmediata', false)).lineas.map((l) => l.texto)).toEqual(['S/ 111']);
    const abierto = p('a', 'inmediata', true);
    expect(precioDeHoy(abierto)).toBe(abierto.precio);
  });
  it('agrupa al final los cerrados sin cambiar el orden de cada grupo; abierto no mueve nada', () => {
    const l = [p('a', 'encargo-cerrado', false), p('b', 'inmediata', false), p('c', 'encargo-cerrado', false), p('d', 'inmediata', false)];
    expect(hoyPrimero(l, false).map((v) => v.clave)).toEqual(['b', 'd', 'a', 'c']);
    expect(hoyPrimero(l, true)).toBe(l);
  });
  it('del panel van los packs con stock y un solo banner', () => {
    const l = [{ tipo: 'promo', promo: { id: 1, stockQty: 2, active: true } }, { tipo: 'promo', promo: { id: 2, stockQty: 0, active: true } },
      { tipo: 'banner', banner: { title: 'A' } }, { tipo: 'banner', banner: { title: 'B' } }] as unknown as Publicacion[];
    expect(paraPerfumes(l, true)).toEqual([l[0], l[2]]);
    expect(paraPerfumes(l, false)).toEqual([l[0]]);
  });
});

describe('estante del catálogo', () => {
  it('con caja de 12 muestra ese precio primero y conserva el de 6', () => {
    const x = conPrecioDeCaja(v('caja'), 12).precio;
    expect([x.valor, x.explicacion]).toEqual([54, 'por unidad en caja de 12']);
    expect(x.lineas.map((l) => l.valor)).toEqual([54, 59]);
  });
  it('no toca la caja de 6 ni los perfumes', () => {
    const c = v('caja'), p = v('inmediata');
    expect(conPrecioDeCaja(c, 6)).toBe(c);
    expect(conPrecioDeCaja(p, 12)).toBe(p);
  });
  it('un pote queda más bajo que un tubo, siempre dentro de la repisa', () => {
    const pote = altoEnRepisa({ ancho: 1254, alto: 1045 }), tubo = altoEnRepisa({ ancho: 190, alto: 880 });
    expect(pote).toBeLessThan(tubo);
    expect(tubo).toBeLessThanOrEqual(1);
    expect(altoEnRepisa({ ancho: 0, alto: 0 })).toBeGreaterThan(0.4);
  });
  it('la casilla doble nunca parte la fila', () => {
    expect(lugarDeDoble(8, 19, 2)).toBe(8);
    expect(lugarDeDoble(8, 19, 4)).toBe(8);
    expect(lugarDeDoble(8, 19, 3)).toBe(9);
    expect(lugarDeDoble(8, 5, 4)).toBe(-1);
    expect(lugarDeDoble(8, 19, 1)).toBe(-1);
  });
  it('hueco final', () => {
    expect(huecoFinal(21, 4)).toBe(3);
    expect(huecoFinal(20, 4)).toBe(0);
  });
});
