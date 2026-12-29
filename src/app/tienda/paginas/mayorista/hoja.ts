import { MAX_UNIDADES, calcularBolsa, precioEn } from '../../nucleo/cuenta-bolsa';
import { CuentaBolsa, ProductoBelleza, Tramo } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';

/** Cuentas puras de la hoja de pedido (sin Angular, con pruebas en hoja.spec.ts). */

export type Cantidades = Record<string, number>;

/** Lo que se escribe en «Cantidad»: solo enteros de 0 a `tope`. */
export function leerCantidad(texto: string | number, tope = MAX_UNIDADES): number {
  const n = Math.floor(Number(String(texto).replace(/[^\d]/g, '')));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), tope) : 0;
}

/** Lo que hay en la hoja, con la misma cuenta de la bolsa: un solo precio por cantidad para todo el pedido. */
export function cuentaDe(cantidades: Cantidades, productos: ProductoBelleza[]): CuentaBolsa {
  const porSlug = new Map(productos.map((p) => [p.slug, p]));
  return calcularBolsa(productos.map((p) => [p.slug, Math.max(0, Math.floor(cantidades[p.slug] ?? 0))]), (s) => porSlug.get(s) ?? null);
}

export interface FilaHoja {
  cantidad: number;
  inversion: number;
  /** null mientras falte su precio de venta. */
  ganancia: number | null;
}
export interface TotalHoja {
  unidades: number;
  tramo: Tramo;
  inversion: number;
  /** Lo que se ahorra frente a comprar de a uno. */
  ahorro: number;
  /** null mientras falte el precio de venta de algún producto: nunca se muestra una ganancia a medias. */
  venta: number | null;
  ganancia: number | null;
  porcentaje: number | null;
  sinPrecio: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function cuentas(c: CuentaBolsa, precios: Record<string, number | null>): { filas: Record<string, FilaHoja>; total: TotalHoja } {
  const filas: Record<string, FilaHoja> = {};
  let venta = 0, sinPrecio = 0;
  for (const r of c.renglones) {
    const pv = precios[r.producto.slug] ?? null;
    filas[r.producto.slug] = { cantidad: r.cantidad, inversion: r.subtotal, ganancia: pv == null ? null : r2(pv * r.cantidad - r.subtotal) };
    if (pv == null) sinPrecio++; else venta += pv * r.cantidad;
  }
  const listo = c.unidades > 0 && !sinPrecio;
  const ganancia = listo ? r2(venta - c.total) : null;
  return {
    filas,
    total: {
      unidades: c.unidades, tramo: c.tramo, inversion: c.total, ahorro: c.ahorro, venta: listo ? r2(venta) : null, ganancia,
      porcentaje: ganancia == null || !c.total ? null : Math.round((ganancia / c.total) * 100), sinPrecio,
    },
  };
}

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

/** Ancho (0..1) de costo y ganancia en una regla cuya medida común es el precio de venta más alto. */
export function regla(costo: number, venta: number | null, medida: number): { costo: number; ganancia: number; pierde: boolean } {
  const m = medida || 1;
  return { costo: Math.min(1, costo / m), ganancia: venta == null ? 0 : Math.max(0, (venta - costo) / m), pierde: venta != null && venta < costo };
}
