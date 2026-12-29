import { CajaGuardada, CajaVista, ProductoBelleza, TamanoCaja } from '../../nucleo/modelos';
import { MAX_CAJAS, verCaja } from '../../nucleo/caja.service';
import { soles } from '../../nucleo/texto';

/** Cuentas puras de la hoja de pedido (sin Angular, con pruebas en hoja.spec.ts). */

export const MAX_UNIDADES = MAX_CAJAS * 12;
export type Cantidades = Record<string, number>;

/** Lo que se escribe en «Cantidad»: solo enteros de 0 a `tope`. */
export function leerCantidad(texto: string | number, tope = MAX_UNIDADES): number {
  const n = Math.floor(Number(String(texto).replace(/[^\d]/g, '')));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), tope) : 0;
}

/** Tamaños de caja para `n` unidades: todas las de 12 posibles y, con lo que sobra, una de 6 o de 12. */
export function tamanosPara(n: number): TamanoCaja[] {
  const resto = n % 12;
  const cajas: TamanoCaja[] = Array.from({ length: Math.floor(n / 12) }, () => 12);
  if (resto) cajas.push(resto <= 6 ? 6 : 12);
  return cajas;
}

/**
 * Reparte las unidades en cajas buscando el menor total: si hay cajas de 12 y una de 6,
 * a las de 12 van los productos que más bajan de precio.
 */
export function repartir(cantidades: Cantidades, productos: ProductoBelleza[]): CajaVista[] {
  const baja = (p: ProductoBelleza) => p.precios.caja6 - p.precios.caja12;
  const unidades = productos
    .map((p, i) => ({ p, i, n: Math.max(0, Math.floor(cantidades[p.slug] ?? 0)) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => baja(b.p) - baja(a.p) || a.i - b.i)
    .flatMap((x) => Array.from({ length: x.n }, () => x));
  const porSlug = new Map(productos.map((p) => [p.slug, p]));
  let desde = 0;
  return tamanosPara(unidades.length).map((tamano, n) => {
    const dentro = unidades.slice(desde, (desde += tamano)).sort((a, b) => a.i - b.i).map((x) => x.p.slug);
    const caja: CajaGuardada = { id: `hoja-${n}`, tamano, espacios: Array.from({ length: tamano }, (_, i) => dentro[i] ?? null) };
    return verCaja(caja, (s) => porSlug.get(s) ?? null, `Caja ${n + 1}`);
  });
}

export interface FilaHoja {
  cantidad: number;
  /** Lo que cuestan esas unidades, ya repartidas en cajas. */
  inversion: number;
  /** Precio por unidad si todas cuestan igual; null si unas van en caja de 6 y otras en caja de 12. */
  costoUnidad: number | null;
  ganancia: number | null;
}
export interface TotalHoja {
  unidades: number;
  inversion: number;
  ahorro: number;
  /** null mientras falte el precio de venta de algún producto: nunca se muestra una ganancia a medias. */
  venta: number | null;
  ganancia: number | null;
  porcentaje: number | null;
  sinPrecio: number;
  /** Unidades que faltan para cerrar la última caja. */
  faltan: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function cuentas(cajas: CajaVista[], precios: Record<string, number | null>): { filas: Record<string, FilaHoja>; total: TotalHoja } {
  const filas: Record<string, FilaHoja> = {};
  for (const c of cajas) for (const l of c.lineas) {
    const f = (filas[l.producto.slug] ??= { cantidad: 0, inversion: 0, costoUnidad: l.precioUnidad, ganancia: null });
    f.cantidad += l.cantidad;
    f.inversion += l.subtotal;
    if (f.costoUnidad !== l.precioUnidad) f.costoUnidad = null;
  }
  let venta = 0, sinPrecio = 0;
  for (const [slug, f] of Object.entries(filas)) {
    const pv = precios[slug];
    if (pv == null) { sinPrecio++; continue; }
    f.ganancia = r2(pv * f.cantidad - f.inversion);
    venta += pv * f.cantidad;
  }
  const inversion = cajas.reduce((s, c) => s + c.total, 0);
  const listo = cajas.length > 0 && !sinPrecio;
  const ganancia = listo ? r2(venta - inversion) : null;
  return {
    filas,
    total: {
      unidades: cajas.reduce((s, c) => s + c.llenos, 0), inversion, ahorro: cajas.reduce((s, c) => s + c.ahorro, 0),
      venta: listo ? r2(venta) : null, ganancia, porcentaje: ganancia == null || !inversion ? null : Math.round((ganancia / inversion) * 100),
      sinPrecio, faltan: cajas.at(-1)?.faltan ?? 0,
    },
  };
}

/** Lo que hoy cuesta una unidad en la hoja. Sin unidades, o repartida entre dos cajas, vale el precio de caja de 6: así nunca queda menos de lo pedido. */
export function costoDe(p: ProductoBelleza, fila: FilaHoja | null | undefined): number {
  return fila?.costoUnidad ?? p.precios.caja6;
}

/**
 * «¿Cuánto quieres ganar por unidad?»: precio de venta = costo + lo que la persona escribió.
 * `puestos` es lo último que se rellenó solo; un precio distinto lo escribió la persona y no se toca, salvo `todos`.
 */
export function rellenarPrecios(
  productos: ProductoBelleza[], filas: Record<string, FilaHoja>, margen: number,
  precios: Record<string, number | null>, puestos: Record<string, number>, todos = false,
): { puestos: Record<string, number>; propios: string[] } {
  const nuevos: Record<string, number> = {}, propios: string[] = [];
  for (const p of productos) {
    const hoy = precios[p.slug] ?? null, antes = puestos[p.slug] ?? null;
    if (!todos && hoy !== antes) { propios.push(p.slug); continue; }
    nuevos[p.slug] = r2(costoDe(p, filas[p.slug]) + margen);
  }
  return { puestos: nuevos, propios };
}

/** La lista para sus clientes: nombre, tamaño y SU precio. Nunca lleva lo que le cuesta. */
export function listaDeVenta(productos: ProductoBelleza[], precios: Record<string, number | null>, titulo: string): string {
  const lineas = productos.filter((p) => precios[p.slug] != null)
    .map((p) => `${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}: ${soles(precios[p.slug]!)}`);
  return lineas.length ? [titulo, '', ...lineas].join('\n') : '';
}

/** `n` productos distintos alternando los pasos de la rutina: sirve de ejemplo de surtido. */
export function surtido(productos: ProductoBelleza[], n = 12): ProductoBelleza[] {
  const grupos = [...new Set(productos.map((p) => p.paso))].map((paso) => productos.filter((p) => p.paso === paso));
  const out: ProductoBelleza[] = [];
  for (let i = 0; out.length < Math.min(n, productos.length); i++) for (const g of grupos) if (g[i] && out.length < n) out.push(g[i]);
  return out;
}

/** Ancho (0..1) de costo y ganancia en una regla cuya medida común es el precio de venta más alto. */
export function regla(costo: number, venta: number | null, medida: number): { costo: number; ganancia: number; pierde: boolean } {
  const m = medida || 1;
  return { costo: Math.min(1, costo / m), ganancia: venta == null ? 0 : Math.max(0, (venta - costo) / m), pierde: venta != null && venta < costo };
}
