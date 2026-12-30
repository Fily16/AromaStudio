import TIENDAS from '../../../../public/contenido/precios-tiendas.json';
import { ComparacionTiendas, compararTiendas, leerTiendas } from './mercado';
import { VistaProducto } from './modelos';
import { soles } from './texto';

export const tiendas = leerTiendas(TIENDAS);

/** Con qué nombre está en `precios-tiendas.json`. El perfume lleva su número y su tamaño: si cambia cualquiera de los dos, no se compara. */
export const claveTiendas = (v: Pick<VistaProducto, 'belleza' | 'perfume'>) => v.belleza?.slug ?? (v.perfume ? `perfume-${v.perfume.id}-${v.perfume.ml}` : '');

/** Lo que cobran otras tiendas por ese producto a su precio de hoy. Perfumes: solo los que están en stock. */
export function enOtrasTiendas(v: VistaProducto, hoy = new Date()): ComparacionTiendas | null {
  return v.belleza ? compararTiendas(tiendas, v.belleza.slug, v.belleza.precios.unidad, hoy) : v.estado === 'inmediata' ? compararTiendas(tiendas, claveTiendas(v), v.precio.valor, hoy) : null;
}

/** Con `vuelta3`, donde afuera cobran menos no se compara: la regla se dice en Ayuda (comparar_ayuda). */
export const nosConviene = (r: ComparacionTiendas, precio: number) => r.clase === 'rango' || (r.clase === 'pocos' && precio > r.medio);

/** Cuánto menos cobramos que el precio del medio, de 0 a 1. 0 si no se puede decir. */
export function ventaja(v: VistaProducto): number {
  const r = enOtrasTiendas(v); return r?.clase === 'menos' ? 1 - v.precio.valor! / r.medio : 0;
}

/** La conclusión, en una línea: qué cobran otras tiendas y qué cobramos aquí. Da los dos datos; nunca dice «el más barato». (textos.comparar_dice_*) */
export function conclusion(r: ComparacionTiendas, precio: number): [clave: string, valores: Record<string, string | number>] {
  const clave = r.clase === 'pocos' ? `${r.avisos === 1 ? 'uno' : 'pocos'}${r.todosMas ? '_mas' : ''}` : r.clase;
  return [`comparar_dice_${clave}`, { monto: soles(r.mediana), aqui: soles(precio), n: r.avisos, de: soles(r.de), a: soles(r.a) }];
}
