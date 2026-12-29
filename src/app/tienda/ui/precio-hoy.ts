import { PrecioVista, VistaProducto } from '../nucleo/modelos';

/**
 * Con el encargo cerrado, un perfume que se puede pedir hoy enseña solo ese precio: el otro parecería disponible.
 * No toca `canales` ni la acción: comprar funciona igual.
 */
export function precioDeHoy({ estado, canales, precio }: Pick<VistaProducto, 'estado' | 'canales' | 'precio'>): PrecioVista {
  if (estado !== 'inmediata' || canales.every((c) => c.disponible)) return precio;
  return { ...precio, lineas: precio.lineas.filter((_, i) => canales[i]?.disponible) };
}
