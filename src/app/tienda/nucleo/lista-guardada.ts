import { VistaProducto } from './modelos';

/** La lista guardada, en texto para un chat: nombre, precio de 1 unidad y enlace de cada uno. Hasta 20, para que el enlace de WhatsApp abra. */
export function listaEnTexto(productos: VistaProducto[], t: Record<string, string>, base: string, hoy: Date): string {
  const van = productos.slice(0, 20), resto = productos.length - van.length;
  const uno = (v: VistaProducto) => `- ${v.belleza ? `${v.tipoProducto}, ` : ''}${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}: ${v.precio.texto}\n${new URL(v.ruta.join('/').replace(/^\//, ''), base).href}`;
  const fecha = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'numeric', year: 'numeric' }).format(hoy);
  return [`*${t['mensaje_titulo'] || 'Mi lista de Nurevia'}*`, ...van.map(uno), ...(resto ? [`Y ${resto} más.`] : []), (t['mensaje_nota'] || 'Precios de 1 unidad al {fecha}, sin envío.').replace('{fecha}', fecha)].join('\n\n').replace(/\u00a0/g, ' ');
}
