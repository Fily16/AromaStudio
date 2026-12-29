import { describe, expect, it } from 'vitest';
import { VistaProducto } from '../../../nucleo/modelos';
import { hoyPrimero } from './estante';
import { precioDeHoy } from '../../../ui/precio-hoy';
import { paraPerfumes } from './panel-perfumes.component';
import { Publicacion } from '../../../nucleo/modelos';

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
    expect(paraPerfumes(l)).toEqual([l[0], l[2]]);
  });
});
