import { diasEntre } from './texto';

/**
 * Cuánto cuesta el mismo producto en otras tiendas de Perú (`public/contenido/precios-mercado.json`): precios de 1 unidad, mismo
 * tamaño y versión, un vendedor cuenta una vez, también los más baratos. Solo se muestra si es verdad hoy y a favor; si no, nada.
 */
export interface MercadoProducto { slug: string; precios: number[]; conTamano: number[] }
export interface Mercado { fecha: string; productos: MercadoProducto[] }
export interface ReferenciaMercado { mediana: number; avisos: number; fecha: string }

export const REGLA = { avisos: 5, ventaja: .05, dias: 45 } as const;

export function mediana(n: readonly number[]): number {
  const o = [...n].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

/** Un archivo mal escrito no muestra nada: ni un dato a medias. */
export function leerMercado(json: unknown): Mercado {
  const j = json as Partial<Mercado> | null, precios = (x: unknown) => Array.isArray(x) && x.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0);
  if (!j || typeof j.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.fecha) || Number.isNaN(Date.parse(j.fecha)) || !Array.isArray(j.productos)) return { fecha: '', productos: [] };
  return { fecha: j.fecha, productos: j.productos.filter((p) => p && typeof p.slug === 'string' && precios(p.precios) && precios(p.conTamano) && p.conTamano.length <= p.precios.length) };
}

/** null = no se dice. `precio`: el nuestro de 1 unidad. */
export function referenciaMercado(m: Mercado, slug: string, precio: number | null, hoy: Date): ReferenciaMercado | null {
  const p = m.productos.find((x) => x.slug === slug), dias = m.fecha ? diasEntre(m.fecha, hoy) : -1;
  if (!p || !precio || dias < 0 || dias > REGLA.dias || p.precios.length < REGLA.avisos) return null;
  const favorece = (l: readonly number[]) => precio <= mediana(l) * (1 - REGLA.ventaja);
  // Algunos avisos no dicen el tamaño: tiene que cumplirse también contando solo los que sí.
  if (!favorece(p.precios) || !p.conTamano.length || !favorece(p.conTamano)) return null;
  return { mediana: Math.floor(mediana(p.precios)), avisos: p.precios.length, fecha: m.fecha.split('-').reverse().join('/') };
}

/**
 * Cada aviso con la tienda donde se vio (`precios-tiendas.json`), también donde afuera hay más barato: [tienda, precio, 1 si dice el tamaño,
 * envío, plazo]. Tienda '' = una tienda propia en línea. Envío y plazo solo si el aviso los decía. `slug`: el de belleza.json, o `perfume-<número>-<ml>`. `fecha` en un producto: sus avisos se vieron otro día.
 */
export type Aviso = [tienda: string, precio: number, conTamano: number, envio?: number | null, plazo?: string];
export interface Tiendas { fecha: string; productos: { slug: string; fecha?: string; avisos: Aviso[] }[] }
export interface ComparacionTiendas {
  /** `menos` y `parecido` piden 5 avisos o más. `rango`: los demás suelen cobrar menos; se dice de cuánto a cuánto va. `pocos`: de 1 a 4, se cuentan tal cual. */
  clase: 'menos' | 'parecido' | 'rango' | 'pocos';
  /** Todos los avisos vistos cobran más que nosotros. */
  todosMas: boolean;
  /** Sin céntimos, hacia abajo. `medio`: el exacto. */
  mediana: number; medio: number; avisos: number; sinTamano: number; de: number; a: number; fecha: string;
  tiendas: { nombre: string; avisos: number; medio: number }[];
  /** Los que decían su envío: precio puesto en casa. */
  puestos: { nombre: string; precio: number; envio: number; plazo: string }[];
}
/** Hasta cuánto más que la mediana se dice «parecido». */
const PARECIDO = .02;

export function leerTiendas(json: unknown): Tiendas {
  const j = json as Partial<Tiendas> | null, positivo = (n: unknown, desde = 0) => typeof n === 'number' && Number.isFinite(n) && n >= desde;
  const aviso = (a: unknown) => Array.isArray(a) && typeof a[0] === 'string' && positivo(a[1], .01) && (a[3] == null || positivo(a[3])) && (a[4] == null || typeof a[4] === 'string');
  const dia = (f: unknown) => leerMercado({ fecha: f, productos: [] }).fecha !== '';
  if (!j || !dia(j.fecha) || !Array.isArray(j.productos)) return { fecha: '', productos: [] };
  return { fecha: j.fecha!, productos: j.productos.filter((p) => p && typeof p.slug === 'string' && (p.fecha == null || dia(p.fecha)) && Array.isArray(p.avisos) && p.avisos.every(aviso)) };
}

/** null = no se dice nada: ningún aviso, o ya son viejos. */
export function compararTiendas(m: Tiendas, slug: string, precio: number | null, hoy: Date): ComparacionTiendas | null {
  const p = m.productos.find((x) => x.slug === slug), fecha = p?.fecha ?? m.fecha, dias = fecha ? diasEntre(fecha, hoy) : -1;
  if (!p?.avisos.length || !precio || dias < 0 || dias > REGLA.dias) return null;
  const todos = p.avisos.map((a) => a[1]), conTamano = p.avisos.filter((a) => a[2]).map((a) => a[1]);
  // Algunos avisos no dicen el tamaño: tiene que cumplirse también contando solo los que sí.
  const hasta = (parte: number) => !!conTamano.length && [todos, conTamano].every((l) => precio <= mediana(l) * (1 + parte));
  const nombres = [...new Set(p.avisos.map((a) => a[0]))].map((nombre) => { const l = p.avisos.filter((a) => a[0] === nombre).map((a) => a[1]); return { nombre, avisos: l.length, medio: mediana(l) }; });
  return {
    clase: todos.length < REGLA.avisos ? 'pocos' : hasta(-REGLA.ventaja) ? 'menos' : hasta(PARECIDO) ? 'parecido' : 'rango',
    todosMas: todos.every((x) => x > precio), mediana: Math.floor(mediana(todos)), medio: mediana(todos), avisos: todos.length, sinTamano: todos.length - conTamano.length,
    de: Math.min(...todos), a: Math.max(...todos), fecha: fecha.split('-').reverse().join('/'),
    tiendas: nombres.sort((a, b) => +!a.nombre - +!b.nombre || b.avisos - a.avisos),
    puestos: p.avisos.flatMap((a) => (typeof a[3] === 'number' ? [{ nombre: a[0], precio: a[1], envio: a[3], plazo: a[4] ?? '' }] : [])).sort((a, b) => a.precio + a.envio - b.precio - b.envio),
  };
}
