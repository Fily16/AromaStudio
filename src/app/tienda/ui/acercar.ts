/** Cuentas del visor de fotos. Todo se mide desde el centro de la pantalla: `k` = cuánto está acercada, `x`/`y` = cuánto se movió. */
export interface Vista { k: number; x: number; y: number }
export interface Medida { ancho: number; alto: number }

export const ENTERA: Vista = { k: 1, x: 0, y: 0 };
/** Si acercar no la agranda al menos esto, no se ofrece: solo se vería borrosa. */
const MINIMO = 1.15;

/** Tamaño con el que la foto entra completa, sin pasar nunca de sus píxeles. */
export function encajar(foto: Medida, marco: Medida, aire = 0): Medida {
  const f = Math.max(0, Math.min((marco.ancho - aire * 2) / foto.ancho, (marco.alto - aire * 2) / foto.alto, 1));
  return { ancho: foto.ancho * f, alto: foto.alto * f };
}
/** Hasta dónde se puede acercar: su tamaño real. 1 = ya se ve todo lo que la foto tiene. */
export function tope(foto: Medida, base: Medida): number {
  const k = base.ancho ? foto.ancho / base.ancho : 1;
  return k >= MINIMO ? k : 1;
}
/** Nunca más chica que entera, nunca más grande que su tope y sin dejar un hueco al arrastrar. */
export function limitar(v: Vista, base: Medida, marco: Medida, max: number): Vista {
  const k = Math.min(max, Math.max(1, v.k));
  const mx = Math.max(0, (base.ancho * k - marco.ancho) / 2), my = Math.max(0, (base.alto * k - marco.alto) / 2);
  return { k, x: Math.min(mx, Math.max(-mx, v.x)) || 0, y: Math.min(my, Math.max(-my, v.y)) || 0 };
}
/** Acerca dejando quieto el punto tocado. */
export function acercarEn(v: Vista, k: number, px: number, py: number): Vista {
  return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) };
}
