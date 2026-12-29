import { describe, expect, it } from 'vitest';
import { PAPEL, TINTA, contraste, tintaSobre, tonoLegible } from './tono';

describe('color de texto sobre el tono del producto', () => {
  it('elige tinta sobre claros y papel sobre oscuros', () => {
    expect(tintaSobre('#BFE8B8')).toBe(TINTA);
    expect(tintaSobre('#8E1F3C')).toBe(PAPEL);
  });
  it('tonoLegible deja el texto pequeño en 4.5:1 y no toca los que ya cumplen', () => {
    for (const t of ['#EE2F63', '#8E1F3C', '#F2A9A4', '#D3E51F', '#FFC21A', '#808080']) {
      expect(contraste(tonoLegible(t), tintaSobre(t))).toBeGreaterThanOrEqual(4.5);
    }
    expect(tonoLegible('#BFE8B8')).toBe('#BFE8B8');
  });
  it('el texto secundario cumple sobre blanco y papel', () => {
    expect(contraste('#665b50', '#ffffff')).toBeGreaterThan(4.5);
    expect(contraste('#665b50', PAPEL)).toBeGreaterThan(4.5);
  });
});
