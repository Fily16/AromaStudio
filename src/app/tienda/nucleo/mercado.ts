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

/** Los mismos avisos, con la tienda donde se vieron, y también los de productos en los que salimos parecido (`precios-tiendas.json`): [tienda, precio, 1 si dice el tamaño]. Tienda '' = una tienda propia en línea. */
export type Aviso = [tienda: string, precio: number, conTamano: number];
export interface Tiendas { fecha: string; productos: { slug: string; avisos: Aviso[] }[] }
export interface ComparacionTiendas extends ReferenciaMercado { parecido: boolean; tiendas: { nombre: string; avisos: number; de: number; a: number }[] }
/** Hasta cuánto más que la mediana se dice «parecido». Pasado eso, no se compara. */
const PARECIDO = .02;

export function leerTiendas(json: unknown): Tiendas {
  const j = json as Partial<Tiendas> | null, aviso = (a: unknown) => Array.isArray(a) && typeof a[0] === 'string' && typeof a[1] === 'number' && a[1] > 0;
  if (!j || leerMercado({ fecha: j.fecha, productos: [] }).fecha === '' || !Array.isArray(j.productos)) return { fecha: '', productos: [] };
  return { fecha: j.fecha!, productos: j.productos.filter((p) => p && typeof p.slug === 'string' && Array.isArray(p.avisos) && p.avisos.every(aviso)) };
}

/** null = no se compara: pocos avisos, viejos, o los demás suelen cobrar menos. */
export function compararTiendas(m: Tiendas, slug: string, precio: number | null, hoy: Date): ComparacionTiendas | null {
  const p = m.productos.find((x) => x.slug === slug), dias = m.fecha ? diasEntre(m.fecha, hoy) : -1;
  if (!p || !precio || dias < 0 || dias > REGLA.dias || p.avisos.length < REGLA.avisos) return null;
  const todos = p.avisos.map((a) => a[1]), conTamano = p.avisos.filter((a) => a[2]).map((a) => a[1]);
  if (!conTamano.length) return null;
  const hasta = (parte: number) => [todos, conTamano].every((l) => precio <= mediana(l) * (1 + parte));
  if (!hasta(PARECIDO)) return null;
  const nombres = [...new Set(p.avisos.map((a) => a[0]))].map((nombre) => { const l = p.avisos.filter((a) => a[0] === nombre).map((a) => a[1]); return { nombre, avisos: l.length, de: Math.min(...l), a: Math.max(...l) }; });
  return {
    mediana: Math.floor(mediana(todos)), avisos: todos.length, fecha: m.fecha.split('-').reverse().join('/'), parecido: !hasta(-REGLA.ventaja),
    tiendas: nombres.sort((a, b) => +!a.nombre - +!b.nombre || b.avisos - a.avisos),
  };
}
