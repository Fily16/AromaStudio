import { VistaProducto } from '../../../nucleo/modelos';

/** Con el encargo cerrado, lo que se puede pedir hoy va primero y el resto al final. Respeta el orden dentro de cada grupo. */
export function hoyPrimero<T extends VistaProducto>(vs: T[], encargoAbierto: boolean): T[] {
  if (encargoAbierto) return vs;
  return [...vs.filter((v) => v.estado !== 'encargo-cerrado'), ...vs.filter((v) => v.estado === 'encargo-cerrado')];
}

/** Perfumes con recorte propio (sin fondo): pueden pararse sobre cualquier color. */
export const sinFondo = (v: VistaProducto): boolean => v.tipo === 'belleza' || v.imagen.src.startsWith('contenido/img/perfumes/');
