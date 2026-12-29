import { describe, expect, it } from 'vitest';
import { PAPEL, TINTA, contraste, tintaSobre } from './tono';

describe('color de texto sobre el tono del producto', () => {
  it('elige tinta sobre claros y papel sobre oscuros', () => {
    expect(tintaSobre('#BFE8B8')).toBe(TINTA);
    expect(tintaSobre('#8E1F3C')).toBe(PAPEL);
  });
  it('el texto secundario cumple sobre blanco y papel', () => {
    expect(contraste('#665b50', '#ffffff')).toBeGreaterThan(4.5);
    expect(contraste('#665b50', PAPEL)).toBeGreaterThan(4.5);
  });
});
