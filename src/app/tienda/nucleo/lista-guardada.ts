import { VistaProducto } from './modelos';
import { MINIMO_ENCARGO } from './perfumes';

/** La lista guardada, en texto para un chat: nombre, precio y enlace de cada uno. El de un perfume por encargo no es de 1 unidad: dice desde cuántas. Hasta 20, para que el enlace de WhatsApp abra. */
export function listaEnTexto(productos: VistaProducto[], t: Record<string, string>, base: string, hoy: Date): string {
  const van = productos.slice(0, 20), resto = productos.length - van.length;
  const uno = (v: VistaProducto) => `- ${v.belleza ? `${v.tipoProducto}, ` : ''}${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}: ${v.precio.texto}${porEncargo(v) ? `, ${(t['mensaje_encargo'] || 'desde {n} unidades, por encargo').replace('{n}', String(MINIMO_ENCARGO))}` : ''}\n${new URL(v.ruta.join('/').replace(/^\//, ''), base).href}`;
  const nota = van.some(porEncargo) ? t['mensaje_nota_encargo'] || 'Precios por unidad al {fecha}, sin envío.' : t['mensaje_nota'] || 'Precios de 1 unidad al {fecha}, sin envío.';
  const fecha = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'numeric', year: 'numeric' }).format(hoy);
  return [`*${t['mensaje_titulo'] || 'Mi lista de Nurevia'}*`, ...van.map(uno), ...(resto ? [`Y ${resto} más.`] : []), nota.replace('{fecha}', fecha)].join('\n\n').replace(/\u00a0/g, ' ');
}

/** Su precio es el del encargo, que tiene un mínimo. */
const porEncargo = (v: VistaProducto): boolean => !!v.perfume && (v.canales.find((c) => c.disponible) ?? v.canales[0])?.canal === 'CONSOLIDADO';
