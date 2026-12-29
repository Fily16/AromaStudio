import { ImagenEditable, TamanoCaja, VistaProducto } from '../../../nucleo/modelos';

/** Cuentas del estante, sin Angular: fáciles de probar. */

/** El mismo producto con el precio de la caja que la persona está armando delante (6 o 12). El otro queda de segundo. */
export function conPrecioDeCaja<T extends VistaProducto>(v: T, tamano: TamanoCaja): T {
  if (v.estado !== 'caja' || tamano === 6) return v;
  const [seis, doce, ...resto] = v.precio.lineas;
  if (!doce) return v;
  return { ...v, precio: { ...v.precio, valor: doce.valor, texto: doce.texto, explicacion: doce.etiqueta, lineas: [doce, seis, ...resto] } };
}

/**
 * Alto de un envase en la repisa (0..1). Las fotos no traen medidas reales, así que se iguala el área que ocupan:
 * un pote sale bajo y ancho, un tubo alto y delgado, y ninguno se ve gigante al lado de otro.
 */
export function altoEnRepisa(i: Pick<ImagenEditable, 'ancho' | 'alto'>): number {
  const r = i.ancho > 0 && i.alto > 0 ? i.alto / i.ancho : 1.5;
  return Math.round(Math.min(1, Math.max(0.46, Math.sqrt(r) / 1.95)) * 1000) / 1000;
}

/** Con el encargo cerrado, lo que se puede pedir hoy va primero y el resto al final. Respeta el orden dentro de cada grupo. */
export function hoyPrimero<T extends VistaProducto>(vs: T[], encargoAbierto: boolean): T[] {
  if (encargoAbierto) return vs;
  return [...vs.filter((v) => v.estado !== 'encargo-cerrado'), ...vs.filter((v) => v.estado === 'encargo-cerrado')];
}

/** Perfumes con recorte propio (sin fondo): pueden pararse sobre cualquier color. */
export const sinFondo = (v: VistaProducto): boolean => v.tipo === 'belleza' || v.imagen.src.startsWith('contenido/img/perfumes/');

/**
 * Dónde entra la casilla doble: desde `desde` productos, en el primer lugar de la fila donde quepan dos columnas.
 * -1 si no hay suficientes productos.
 */
export function lugarDeDoble(desde: number, total: number, columnas: number, antes = 0): number {
  if (columnas < 2) return -1;
  for (let i = desde; i <= total; i++) if ((i + antes) % columnas <= columnas - 2) return i;
  return -1;
}

/** Columnas que quedan libres en la última fila (0 = fila completa). */
export const huecoFinal = (casillas: number, columnas: number): number => (columnas > 0 ? (columnas - (casillas % columnas)) % columnas : 0);
