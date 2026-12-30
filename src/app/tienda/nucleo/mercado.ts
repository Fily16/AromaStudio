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
