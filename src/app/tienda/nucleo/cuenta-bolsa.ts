import { Avance, CuentaBolsa, DatosCliente, ProductoBelleza, RenglonBolsa, Tramo } from './modelos';
import { plural, soles } from './texto';

/**
 * Cuentas de la bolsa de belleza, sin Angular. Regla única: se compra desde 1 unidad, todo surtido, y el precio de
 * TODAS las unidades sale del total de unidades de belleza del pedido (1 a 5, 6 a 11, 12 o más). Los perfumes no cuentan.
 */

export const TRAMOS: Tramo[] = [1, 6, 12];
/** Tope sano: el mensaje de WhatsApp sigue siendo legible. */
export const MAX_UNIDADES = 120;
/** A cuántas unidades del siguiente precio se avisa (4–5 y 10–11). */
const CERCA = 2;

export const tramoDe = (unidades: number): Tramo => (unidades >= 12 ? 12 : unidades >= 6 ? 6 : 1);

/** Precio por unidad en ese tramo. Solo productos con `venta: 'directa'`, que siempre tienen precio de 1. */
export const precioEn = (p: ProductoBelleza, tramo: Tramo): number =>
  (tramo === 12 ? p.precios.caja12 : tramo === 6 ? p.precios.caja6 : p.precios.unidad ?? p.precios.caja6);

/** Lo que se guarda en el navegador: [slug, cantidad]. */
export type Renglon = [string, number];

export function calcularBolsa(guardados: Renglon[], producto: (slug: string) => ProductoBelleza | null): CuentaBolsa {
  const hay = guardados.flatMap(([slug, cantidad]) => {
    const p = producto(slug);
    return p && cantidad > 0 ? [{ producto: p, cantidad }] : [];
  });
  const suma = (t: Tramo) => hay.reduce((s, x) => s + precioEn(x.producto, t) * x.cantidad, 0);
  const unidades = hay.reduce((s, x) => s + x.cantidad, 0);
  const tramo = tramoDe(unidades);
  const total = suma(tramo), sinRebaja = suma(1);

  let avance: Avance | null = null;
  const meta = tramo === 1 ? 6 : 12;
  if (unidades && tramo !== 12 && meta - unidades <= CERCA) {
    const referencia = hay.reduce((a, b) => (precioEn(b.producto, meta) < precioEn(a.producto, meta) ? b : a)).producto;
    const faltan = meta - unidades;
    avance = {
      faltan, meta, referencia, hoy: { unidades, total },
      con: { unidades: meta, total: suma(meta) + precioEn(referencia, meta) * faltan },
    };
  }
  return {
    renglones: hay.map((x): RenglonBolsa => {
      const precioUnidad = precioEn(x.producto, tramo);
      return { ...x, precioUnidad, subtotal: precioUnidad * x.cantidad };
    }),
    unidades, tramo, total, sinRebaja, ahorro: sinRebaja - total, avance,
  };
}

/** `n` productos distintos alternando para qué sirven: limpiar, tratar, hidratar, proteger. */
export function surtido(productos: ProductoBelleza[], n = 12): ProductoBelleza[] {
  const grupos = [...new Set(productos.map((p) => p.paso))].map((paso) => productos.filter((p) => p.paso === paso));
  const out: ProductoBelleza[] = [];
  for (let i = 0; out.length < Math.min(n, productos.length); i++) for (const g of grupos) if (g[i] && out.length < n) out.push(g[i]);
  return out;
}

/** Un renglón por producto. `dinero`: para escribir los montos igual que el resto de un mensaje. */
export const lineasBolsa = (c: Pick<CuentaBolsa, 'renglones'>, dinero: (n: number) => string = soles): string[] =>
  c.renglones.map(({ producto: p, cantidad, precioUnidad, subtotal }) =>
    `- ${cantidad} x ${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}: ${cantidad > 1 ? `${dinero(precioUnidad)} c/u = ` : ''}${dinero(subtotal)}`);

/** «6 unidades, precio desde 6». */
export const resumenBolsa = (c: Pick<CuentaBolsa, 'unidades' | 'tramo'>): string =>
  `${plural(c.unidades, 'unidad', 'unidades')}${c.tramo > 1 ? `, precio desde ${c.tramo}` : ''}`;

/** Mensaje completo: quién, qué, cuánto cuesta cada uno, el total y la pregunta que cierra. */
export function mensajeBolsa(c: CuentaBolsa, datos: DatosCliente = {}): string {
  // Sin saltos ni asteriscos: el nombre no puede romper el formato del mensaje.
  const limpio = (t?: string) => (t ?? '').replace(/[*_~`\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const nombre = limpio(datos.nombre), ciudad = limpio(datos.ciudad);
  const quien = nombre ? ` Soy ${nombre}${ciudad ? `, de ${ciudad}` : ''}.` : ciudad ? ` Escribo desde ${ciudad}.` : '';
  return [
    `Hola, Nurevia.${quien} Quiero hacer este pedido:`, '',
    ...lineasBolsa(c),
    '', `*Total: ${soles(c.total)}* (${resumenBolsa(c)})`,
    '', '¿Me confirman disponibilidad, pago y entrega?',
  ].join('\n');
}

/* ── Lo guardado puede venir de otra versión o estar dañado ── */

/** Junta repetidos, descarta lo que no se entiende y respeta el tope. */
export function sanearRenglones(v: unknown): Renglon[] {
  const m = new Map<string, number>();
  let quedan = MAX_UNIDADES;
  for (const r of Array.isArray(v) ? v : []) {
    if (!Array.isArray(r) || typeof r[0] !== 'string' || !r[0] || !Number.isInteger(r[1]) || r[1] < 1) continue;
    const n = Math.min(r[1] as number, quedan);
    if (n > 0) m.set(r[0], (m.get(r[0]) ?? 0) + n);
    quedan -= n;
  }
  return [...m];
}

/** Las cajas de la versión anterior (`nurevia_cajas_v1`) pasan a renglones: cada espacio lleno es una unidad. */
export function renglonesDeCajas(v: unknown): Renglon[] {
  const cajas = (v as { cajas?: unknown } | null)?.cajas;
  const slugs = (Array.isArray(cajas) ? cajas : []).flatMap((c) => {
    const e = (c as { espacios?: unknown } | null)?.espacios;
    return Array.isArray(e) ? e.filter((x): x is string => typeof x === 'string' && !!x) : [];
  });
  return sanearRenglones(slugs.map((s) => [s, 1]));
}
