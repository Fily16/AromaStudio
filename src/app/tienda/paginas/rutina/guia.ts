import { OpcionPregunta, PasoEditable, PasoRutina, PreguntaRutina, VistaProducto } from '../../nucleo/modelos';
import { PasoRecomendado, Recomendacion, recomendar } from '../../nucleo/rutina.service';

/** Lógica pura de «Mi rutina» (con pruebas en guia.spec.ts). */

/** Marca de «pregunta saltada» en la dirección. */
export const SALTADA = '-';

/** ?piel=grasa&objetivo=- → respuestas e índice. Un valor desconocido corta ahí: se vuelve a preguntar. */
export function leerDireccion(preguntas: PreguntaRutina[], leer: (id: string) => string | null): { respuestas: Record<string, string>; indice: number } {
  const respuestas: Record<string, string> = {};
  let indice = 0;
  for (const p of preguntas) {
    const v = leer(p.id);
    if (v === null || (v !== SALTADA && !p.opciones.some((o) => o.id === v))) break;
    respuestas[p.id] = v === SALTADA ? '' : v;
    indice++;
  }
  return { respuestas, indice };
}

/** Lo contrario: solo las primeras `hasta` preguntas. */
export function aDireccion(preguntas: PreguntaRutina[], respuestas: Record<string, string>, hasta: number): Record<string, string> {
  return Object.fromEntries(preguntas.slice(0, hasta).map((p) => [p.id, respuestas[p.id] || SALTADA]));
}

export function opcionesElegidas(preguntas: PreguntaRutina[], respuestas: Record<string, string>): OpcionPregunta[] {
  return preguntas.map((p) => p.opciones.find((o) => o.id === respuestas[p.id])).filter((o): o is OpcionPregunta => !!o);
}

/**
 * Qué envases siguen en pie según lo respondido: primero salen los que su ficha dirige a otras pieles,
 * luego quedan los dos mejores de cada paso y al final uno por paso (el mismo que sale en el resultado).
 */
export function enPie(productos: VistaProducto[], pasos: PasoEditable[], elegidas: OpcionPregunta[], respondidas: number, total: number): Set<string> {
  const porPaso = respondidas >= total ? 1 : respondidas <= 1 ? productos.length : 2;
  const r = recomendar(productos, pasos, elegidas, Math.max(0, porPaso - 1));
  return new Set(r.flatMap((p) => [p.elegido, ...p.alternativas]).filter((x): x is Recomendacion => !!x).map((x) => x.producto.clave));
}

export interface Cajon extends PasoRecomendado {
  /** Lo que se ve en el cajón: el elegido o la alternativa que tocó la persona. */
  actual: Recomendacion | null;
  opciones: Recomendacion[];
  tengo: boolean;
}

/** Aplica los cambios de la persona sobre lo recomendado. */
export function armarCajones(rutina: PasoRecomendado[], cambios: Partial<Record<PasoRutina, string>>, tengo: ReadonlySet<PasoRutina>): Cajon[] {
  return rutina.map((p) => {
    const opciones = [p.elegido, ...p.alternativas].filter((x): x is Recomendacion => !!x);
    return { ...p, opciones, actual: opciones.find((o) => o.producto.clave === cambios[p.paso.slug]) ?? p.elegido, tengo: tengo.has(p.paso.slug) };
  });
}

/** ¿Se notan distintos a simple vista? (distancia simple entre canales). */
export function distintos(a: string, b: string): boolean {
  const c = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [c(a), c(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > 70;
}
