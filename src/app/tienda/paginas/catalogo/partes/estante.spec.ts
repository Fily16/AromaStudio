import { describe, expect, it } from 'vitest';
import { VistaProducto } from '../../../nucleo/modelos';
import { hoyPrimero } from './estante';
import { precioDeHoy } from '../../../ui/precio-hoy';
import { cortePiel } from './lista-belleza.component';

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
});

describe('dónde acaba lo indicado para la piel elegida', () => {
  const b = (piel: string[]) => ({ belleza: { piel } }) as unknown as VistaProducto;
  it('sin piel elegida no hay corte', () => expect(cortePiel([b(['grasa']), b([])], null)).toBe(-1));
  it('corta donde empiezan los que no la nombran; mezclados (orden por precio), no corta', () => {
    expect(cortePiel([b(['grasa']), b(['todo tipo']), b([])], 'grasa')).toBe(2);
    expect(cortePiel([b(['grasa']), b([]), b(['grasa'])], 'grasa')).toBe(-1);
    expect(cortePiel([b([]), b([])], 'grasa')).toBe(-1);
  });
});
