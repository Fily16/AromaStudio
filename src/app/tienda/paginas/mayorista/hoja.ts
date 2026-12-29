import { precioEn } from '../../nucleo/cuenta-bolsa';
import { ProductoBelleza, Tramo } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';

/** Cuentas puras de la calculadora de ganancia (sin Angular, con pruebas en hoja.spec.ts). */

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * «¿Cuánto quieres ganar por unidad?»: precio de venta = costo + lo que la persona escribió.
 * `puestos` es lo último que se rellenó solo; un precio distinto lo escribió la persona y no se toca, salvo `todos`.
 */
export function rellenarPrecios(
  productos: ProductoBelleza[], tramo: Tramo, margen: number,
  precios: Record<string, number | null>, puestos: Record<string, number>, todos = false,
): { puestos: Record<string, number>; propios: string[] } {
  const nuevos: Record<string, number> = {}, propios: string[] = [];
  for (const p of productos) {
    const hoy = precios[p.slug] ?? null, antes = puestos[p.slug] ?? null;
    if (!todos && hoy !== antes) { propios.push(p.slug); continue; }
    nuevos[p.slug] = r2(precioEn(p, tramo) + margen);
  }
  return { puestos: nuevos, propios };
}

/** La lista para sus clientes: nombre, tamaño y SU precio. Nunca lleva lo que le cuesta. */
export function listaDeVenta(productos: ProductoBelleza[], precios: Record<string, number | null>, titulo: string): string {
  const lineas = productos.filter((p) => precios[p.slug] != null)
    .map((p) => `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}: ${soles(precios[p.slug]!)}`);
  return lineas.length ? [titulo, '', ...lineas].join('\n') : '';
}
