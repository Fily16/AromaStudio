/** Contraste de textos sobre el color vivo de cada producto (fórmula WCAG). */
export const TINTA = '#303024';
export const PAPEL = '#f6f0ea';

function luz(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contraste(a: string, b: string): number {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Color de texto que mejor se lee sobre `tono`. */
export function tintaSobre(tono: string): string {
  return contraste(tono, TINTA) >= contraste(tono, PAPEL) ? TINTA : PAPEL;
}
