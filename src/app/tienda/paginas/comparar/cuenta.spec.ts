import { describe, expect, it } from 'vitest';
import { enComun, medida, porMedida } from './cuenta';

describe('Comparar: cuentas', () => {
  it('lee la medida solo cuando es clara', () => {
    expect(medida('50 ml')).toEqual({ n: 50, unidad: 'ml' });
    expect(medida('19,5 g')).toEqual({ n: 19.5, unidad: 'g' });
    expect(medida('')).toBeNull();
    expect(medida('2 x 20 ml')).toBeNull();
  });
  it('calcula el precio por ml solo entre productos con la misma unidad', () => {
    expect(porMedida([{ tamano: '50 ml', precio: 68 }, { tamano: '150 ml', precio: 98 }])).toEqual({ unidad: 'ml', valores: [1.36, 0.65] });
    expect(porMedida([{ tamano: '50 ml', precio: 68 }, { tamano: '18 g', precio: 59 }])).toBeNull();
    expect(porMedida([{ tamano: '50 ml', precio: 68 }, { tamano: '', precio: 59 }])).toBeNull();
    expect(porMedida([{ tamano: '50 ml', precio: 68 }])).toBeNull();
  });
  it('encuentra lo que llevan todos sin repetir ni depender del porcentaje', () => {
    expect(enComun([['Niacinamida 10 %', 'Té verde'], ['niacinamida', 'Arroz']])).toEqual(['Niacinamida']);
    expect(enComun([['Arroz'], ['Té verde']])).toEqual([]);
    expect(enComun([['Arroz']])).toEqual([]);
  });
});
