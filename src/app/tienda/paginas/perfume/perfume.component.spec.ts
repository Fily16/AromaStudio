import { describe, expect, it } from 'vitest';
import { Promotion } from '../../../models/api.models';
import { VistaProducto } from '../../nucleo/modelos';
import { ahorroDelPack, fechaLarga } from '../promocion/promocion.component';
import { enFrase, olor, paraPiel, pielCorta } from '../frase';

describe('Ficha de perfume: frase', () => {
  it('une como se habla, con «e» antes de sonido i', () => {
    expect(enFrase([])).toBe('');
    expect(enFrase(['rosa'])).toBe('rosa');
    expect(enFrase(['jengibre', 'limón', 'menta'])).toBe('jengibre, limón y menta');
    expect(enFrase(['otoño', 'invierno'])).toBe('otoño e invierno');
    expect(enFrase(['agua', 'hielo'])).toBe('agua y hielo');
  });
  it('dice a qué huele solo con las notas que hay', () => {
    const n = (...x: string[]) => x.map((nombre) => ({ nombre }));
    expect(olor(n('Limón', 'Piña', 'Bergamota', 'Menta'), n('Rosa'), n('Almizcle', 'Vainilla'))).toBe('Huele a limón, piña y bergamota al inicio; después, a almizcle y vainilla.');
    expect(olor(n('Limón'), n('Rosa'), [])).toBe('Huele a limón al inicio; después, a rosa.');
    expect(olor([], [], n('Oud'))).toBe('Huele a oud.');
    expect(olor([], [], [])).toBe('');
  });
  it('dice para qué piel es solo si la ficha lo trae', () => {
    expect(paraPiel(['todo tipo'])).toBe('Para todo tipo de piel');
    expect(paraPiel(['grasa', 'normal', 'mixta'])).toBe('Para piel grasa, normal y mixta');
    expect(paraPiel([])).toBe('');
    expect(paraPiel(['todo tipo'], 'Piel seca')).toBe('Para todo tipo de piel, también piel seca');
    expect(paraPiel(['grasa'], 'Piel seca')).toBe('Para piel grasa');
    expect(paraPiel([], 'Piel seca')).toBe('');
    expect([pielCorta(['todo tipo'], 'Piel seca'), pielCorta(['grasa', 'normal', 'mixta'], 'Piel seca'), pielCorta([])]).toEqual(['Todo tipo, también seca', 'Grasa, normal y mixta', '']);
  });
});

describe('Promoción: cuentas', () => {
  const promo = (pricePen: number, ids: (number | null)[]) => ({ pricePen, items: ids.map((productId) => ({ productId, name: 'x' })) }) as unknown as Promotion;
  const buscar = (precios: Record<number, number>) => (id: number) =>
    (precios[id] ? { canales: [{ canal: 'STOCK', precio: precios[id], disponible: true }] } : { canales: [{ canal: 'CONSOLIDADO', precio: 50, disponible: true }] }) as unknown as VistaProducto;

  it('compara solo contra precios reales de entrega inmediata', () => {
    expect(ahorroDelPack(promo(330, [1, 2]), buscar({ 1: 180, 2: 170 }))).toEqual({ suelto: 350, ahorro: 20 });
  });
  it('no dice ahorro si un perfume no se vende suelto hoy, si no hay producto o si no conviene', () => {
    expect(ahorroDelPack(promo(330, [1, 2]), buscar({ 1: 400 }))).toBeNull();
    expect(ahorroDelPack(promo(330, [1, null]), buscar({ 1: 400 }))).toBeNull();
    expect(ahorroDelPack(promo(330, [1]), buscar({ 1: 330 }))).toBeNull();
    expect(ahorroDelPack(promo(330, []), buscar({}))).toBeNull();
  });
  it('la fecha no se corre un día por la zona horaria', () => {
    expect(fechaLarga('2026-12-31')).toBe('31 de diciembre');
    expect(fechaLarga(null)).toBe('');
  });
});
