import { Ancla } from '../../movimiento/matematica';

/** Medidas de la portada de Nosotros (sin Angular, con pruebas en plano.spec.ts). */

export interface Marco { x: number; y: number; ancho: number; alto: number }
export interface Medidas { ancho: number; alto: number; /** Alto de la franja del titular. */ franja: number }
export interface Reposo { x: number; base: number; alto: number }

/** Titular arriba y caja abajo; si no, titular a la izquierda y caja a la derecha. */
export const apilado = (m: Medidas, celular: boolean) => celular || m.ancho < m.alto * 1.12;

/**
 * Dónde se dibuja el render de la caja. La tapa sale por el borde de arriba del cuadro: ese borde
 * siempre queda detrás del encabezado o de la franja del titular, y la caja cerrada se ve entera.
 */
export function marcoCaja(m: Medidas, celular: boolean): Marco {
  const razon = celular ? 900 / 1100 : 1.6;
  const centro = celular ? 0.5 : 0.34;
  if (apilado(m, celular)) {
    const visible = celular ? 1 : 0.66;
    const alto = Math.max(120, Math.min((m.ancho * 1.04) / visible / razon, (m.alto - m.franja) / (celular ? 0.87 : 0.92)));
    const ancho = alto * razon;
    return { x: m.ancho / 2 - ancho * centro, y: Math.min(m.alto - alto, m.franja), ancho, alto };
  }
  const alto = Math.min(m.alto * 0.98, m.ancho * 0.585);
  const ancho = alto * razon;
  return { x: Math.min(m.ancho * 0.715, m.ancho - ancho * 0.34) - ancho * centro, y: -m.alto * 0.025, ancho, alto };
}

/** Todas las piezas de pie sobre la misma línea (dos repisas si el titular va arriba), a la misma escala entre sí. */
export function repisas(piezas: { ancla: Ancla; razon: number }[], m: Medidas, celular: boolean, margen: number): Reposo[] {
  const dos = apilado(m, celular);
  const pie = dos ? 22 : Math.max(26, m.alto * 0.05);
  const orden = piezas.map((p, i) => ({ ...p, i })).sort((a, b) => a.ancla[1] - b.ancla[1]);
  // Atrás arriba, delante abajo: así ningún envase cruza por delante de otro al bajar.
  const mitad = Math.ceil(piezas.length / 2);
  const filas = dos ? [orden.filter((x) => x.i < mitad), orden.filter((x) => x.i >= mitad)] : [orden];
  const altoFila = dos ? (m.alto - m.franja) / 2 - pie - 10 : m.alto * 0.45;
  const hueco = dos ? 8 : 18;
  const util = m.ancho - 2 * margen;
  const k = Math.min(
    altoFila / Math.max(...piezas.map((p) => p.ancla[3])),
    ...filas.filter((f) => f.length).map((f) => (util - hueco * (f.length - 1)) / f.reduce((s, x) => s + x.ancla[3] * x.razon, 0)),
  );
  const out: Reposo[] = [];
  filas.forEach((f, n) => {
    const base = dos && n === 0 ? m.alto - (m.alto - m.franja) / 2 - pie : m.alto - pie;
    const libre = f.length > 1 ? (util - f.reduce((s, x) => s + x.ancla[3] * x.razon * k, 0)) / (f.length - 1) : 0;
    let x = margen;
    for (const p of f) {
      const ancho = p.ancla[3] * p.razon * k;
      out[p.i] = { x: x + ancho / 2, base, alto: p.ancla[3] * k };
      x += ancho + libre;
    }
  });
  return out;
}
