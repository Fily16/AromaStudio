import { Order } from '../../models/api.models';
import { recordarAgencia } from './agencias';
import { SHALOM_AGENCIES, ShalomAgency } from '../../data/shalom-agencies';
import { LARGO_TARJETA } from './texto';
import { borrarGuardado, guardar, leerGuardado } from './almacen';
import { lineasBolsa, resumenBolsa, tramoDe } from './cuenta-bolsa';
import { CanalPerfume, CuentaBolsa, ProductoBelleza, RenglonBolsa } from './modelos';

/** Lo que el pedido deja en el navegador y el mensaje de WhatsApp. Sin Angular. El DNI nunca se guarda. */

/** `destino`: departamento y agencia Shalom, o el distrito de Lima ('' en pedidos anteriores a pedirlo). */
export interface EntregaPedido { tipo: 'LIMA' | 'SHALOM'; nombre: string; destino: string; telefono: string }

export interface PedidoGuardado {
  codigo: string;
  /** Se agregó a un pedido anterior: `totalPedido` incluye lo que ya tenía. */
  sumado: boolean;
  /** De los perfumes; null si el pedido es solo de belleza. */
  canal: CanalPerfume | null;
  /** Total que respondió el servidor (si se sumó a otro pedido, incluye lo anterior). Sin envío. */
  totalPedido: number;
  /** Perfumes y packs que se enviaron ahora. */
  totalEnviado: number;
  separacion: number;
  resto: number;
  lineas: { nombre: string; cantidad: number; subtotal: number }[];
  /** Belleza que se envió ahora, con los precios que puso el servidor. */
  belleza: CuentaBolsa | null;
  reventa: { brand: string; name: string; ml: number | null; imageUrl: string | null; unitPen: number }[];
  cliente: { nombre: string; celular: string };
  entrega: EntregaPedido;
  /** El servidor cobró distinto a lo que mostraba la bolsa: vale el total de aquí. */
  cambioPrecio: boolean;
  /** El pedido se registró en un intento anterior con otros datos: valen los del mensaje. */
  cambioDatos: boolean;
  /** Antes hubo otro intento sin respuesta, con otra bolsa, que pudo quedar registrado. */
  intentoPrevio: boolean;
  /** Se paga al recibir: todo o, si lleva perfumes por encargo, la belleza y su envío. */
  alRecibir: boolean;
  /** Lo recibe otra persona. */
  regalo?: boolean;
  /** Empaque de regalo, cobrado aparte: `totalPedido` no lo incluye, el servidor no lo conoce. */
  empaque?: { monto: number; tarjeta: string };
  /** El DNI de quien recibe se da por WhatsApp. */
  dniDespues?: boolean;
  /** A provincia: el envío al pedir y el resto cuando llega a la agencia. */
  adelanto?: boolean;
  /** El envío de la belleza lo paga la tienda. */
  envioGratis: boolean;
  /** Con precio fijo: lo que cuesta su envío. `desde`: lleva tantas unidades que se confirma. */
  envio?: { monto: number; desde?: boolean };
  /** Solo si se sumó: cómo quedó el pedido entero según el servidor. Sin esto (no hubo respuesta) solo se sabe lo agregado. */
  completo?: PedidoCompleto;
}
export interface PedidoCompleto { /** Sin envío. */ total: number; belleza: number; separacion: number; /** Lleva perfumes por encargo. */ encargo: boolean; unidades: number }

/** Los montos que se dicen y se cobran: los del pedido entero, aunque ahora solo se le haya agregado algo. */
export function cuentaDe(p: PedidoGuardado): PedidoCompleto & { agregado: number } {
  const agregado = p.totalEnviado + (p.belleza?.total ?? 0);
  return {
    agregado, ...(p.completo ?? {
      total: agregado, belleza: p.belleza?.total ?? 0, separacion: p.separacion, encargo: p.canal === 'CONSOLIDADO' && p.lineas.length > 0,
      unidades: (p.belleza?.unidades ?? 0) + p.lineas.reduce((s, l) => s + l.cantidad, 0),
    }),
  };
}
/** `shippingPen`: el envío que calculó el servidor. null: no lo sabe o es uno que todavía no lo manda. */
export const envioDelServidor = (o: Order | null | undefined): number | null => { const n = (o as { shippingPen?: unknown } | null | undefined)?.shippingPen; return typeof n === 'number' && n > 0 ? n : null; };

/** Lleva perfumes que se separan con un adelanto: no entran en lo que se paga al recibir. */
export const conEncargo = (p: PedidoGuardado): boolean => cuentaDe(p).encargo;

/** Paga el envío al pedir y el resto cuando llega. Si se sumó a un pedido por encargo, vale lo del encargo. */
export const conAdelanto = (p: PedidoGuardado): boolean => p.adelanto === true && !conEncargo(p);

/* ── Mensaje ── */

export type SinCodigo = '' | 'no-registrado' | 'pudo-registrarse';

/** Un solo mensaje para todo el pedido. `sinCodigo`: el servidor falló y el pedido viaja solo por WhatsApp. */
export function mensajePedido(p: PedidoGuardado, dni = '', sinCodigo: SinCodigo = ''): string {
  const limpio = (t: string) => t.replace(/[*_~`\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const s = (n: number) => `S/ ${n.toFixed(2)}`;
  const { belleza: b, entrega: e } = p, c = cuentaDe(p), dos = !!b && p.lineas.length > 0;
  const out = [
    `Hola, soy *${limpio(p.cliente.nombre)}* (${limpio(p.cliente.celular)})`,
    p.sumado && p.codigo ? `${sinCodigo ? 'Quiero agregar' : 'Agregué'} esto a mi pedido *${limpio(p.codigo)}*` : sinCodigo ? 'Quiero hacer este pedido.' : `Mi código de pedido es *${p.codigo}*`,
  ];
  if (sinCodigo) out.push(sinCodigo === 'pudo-registrarse'
    ? 'La página no me dio un código: puede que el pedido ya les haya llegado. Revisen que no esté dos veces, por favor.'
    : 'La página no pudo registrarlo, por eso va sin código.');
  if (p.intentoPrevio) out.push('Antes lo intenté con otra lista y no tuve respuesta: vale solo este pedido.');
  if (p.cambioDatos) out.push('Corregí mis datos: valen los de este mensaje.');
  out.push('');
  if (p.canal) out.push(`*Modalidad:* ${p.canal === 'STOCK' ? 'En stock' : 'Por encargo (consolidado)'}`, '');
  if (p.lineas.length) out.push(dos ? '*Perfumes:*' : '*Mi pedido:*', ...p.lineas.map((l) => `- ${l.nombre} x${l.cantidad}: ${s(l.subtotal)}`), '');
  if (dos) out.push(`*Total perfumes:* ${s(p.totalEnviado)}`, '');
  if (b) out.push(dos ? '*Belleza:*' : '*Mi pedido:*', ...lineasBolsa(b, s), '');
  if (dos) out.push(`*Total belleza:* ${s(b!.total)} (${resumenBolsa(b!)})`, '');
  const nuevo = p.sumado ? 'Nuevo total' : 'Total', cuantas = b && !dos ? ` (${resumenBolsa(b)})` : '';
  if (p.sumado) out.push(`*Agregado ahora:* ${s(c.agregado)}${cuantas}`);
  if (p.completo) out.push(`*Ya tenía:* ${s(c.total - c.agregado)}`, '', `*${nuevo} del pedido${p.envioGratis ? '' : ' sin envío'}:* ${s(c.total)}`);
  else if (!p.sumado) out.push(`*Total${b && !p.envioGratis ? ' sin envío' : ''}:* ${s(c.total)}${cuantas}`);
  if (c.separacion > 0) out.push(`*Separación (adelanto):* ${s(c.separacion)}${p.separacion > 0 && p.separacion < c.separacion ? ` (de lo agregado: ${s(p.separacion)})` : ''}`);
  // Al recibir, la belleza no es parte del resto de los perfumes.
  const resto = p.alRecibir ? p.resto - c.belleza : p.resto;
  if (p.resto > 0 && resto > 0) out.push(`*Resto ${p.alRecibir ? 'de los perfumes' : 'por pagar'}:* ${s(resto)}`);
  out.push('');
  if (e.tipo === 'SHALOM') {
    out.push('*Entrega:* Provincia (Shalom)', ...(dni ? [`DNI: ${limpio(dni)}`] : p.dniDespues === true ? ['DNI: se lo envío en este chat'] : []), `Nombre: ${limpio(e.nombre)}`, `Destino: ${e.destino}`, `Teléfono: ${limpio(e.telefono)}`);
  } else out.push('*Entrega:* Lima (coordinar)', ...(e.destino ? [`Distrito: ${limpio(e.destino)}`] : []));
  const emp = p.empaque?.monto ?? 0, extra = emp ? ' y empaque' : '';
  if (p.empaque) out.push(`*Empaque de regalo con tarjeta:* ${s(emp)}`, ...(p.empaque.tarjeta ? [`Tarjeta: «${p.empaque.tarjeta.replace(/[*_~`\r\n]+/g, ' ').trim().slice(0, LARGO_TARJETA)}»`] : ['Tarjeta: por escribir']));
  if (p.envioGratis) out.push('*Envío:* gratis', ...(emp ? [`*${nuevo} con empaque:* ${s(c.total + emp)}`] : []));
  else if (p.envio) out.push(`*Envío:* ${p.envio.desde ? 'desde ' : ''}${s(p.envio.monto)}`, `*${nuevo} con envío${extra}:* ${p.envio.desde ? 'desde ' : ''}${s(c.total + emp + p.envio.monto)}`);
  if (conAdelanto(p)) out.push(`*Pago ahora (envío):* ${p.envio ? `${p.envio.desde ? 'desde ' : ''}${s(p.envio.monto)}` : 'por confirmar'}`, `*Cuando llega a la agencia:* ${p.sumado && !p.completo ? 'el resto' : s(c.total + emp)}, antes de la clave para recogerlo`);
  else
  if (c.belleza || p.canal === 'STOCK') out.push(`*Pago:* ${p.alRecibir ? (conEncargo(p) ? 'belleza y su envío al recibir; perfumes por encargo, antes' : 'al recibir') : 'antes del envío'}`);
  if (p.regalo) out.push('*Es un regalo:* lo recibe otra persona');
  return [...out, '', conAdelanto(p) ? 'Quiero pagar el envío para que lo manden. Gracias.' : p.alRecibir && !conEncargo(p) ? 'Quiero coordinar la entrega. Gracias.' : 'Quiero coordinar el pago. Gracias.'].join('\n');
}

/* ── Datos del cliente, para la próxima compra ── */

const CLAVE_DATOS = 'nurevia_datos_v1';
export interface DatosRecordados { nombre: string; celular: string; entrega: 'LIMA' | 'SHALOM'; departamento: string; agencia: ShalomAgency | null; recibeNombre: string; recibeCelular: string; distrito: string }

export function recordarDatos(d: DatosRecordados): void { guardar(CLAVE_DATOS, { ...d, agencia: d.agencia?.nombre ?? '' }); }
export function datosRecordados(): DatosRecordados | null {
  const d = leerGuardado(CLAVE_DATOS) as Record<string, unknown> | null;
  if (!d || typeof d !== 'object') return null;
  const t = (k: string) => (typeof d[k] === 'string' ? (d[k] as string).slice(0, 120) : '');
  const agencia = recordarAgencia(SHALOM_AGENCIES, t('agencia'), t('departamento'));
  return { nombre: t('nombre'), celular: t('celular'), entrega: t('entrega') === 'SHALOM' ? 'SHALOM' : 'LIMA', departamento: agencia || SHALOM_AGENCIES.some((a) => a.departamento === t('departamento')) ? t('departamento') : '', agencia, recibeNombre: t('recibeNombre'), recibeCelular: t('recibeCelular'), distrito: t('distrito') };
}
export const olvidarDatos = (): void => borrarGuardado(CLAVE_DATOS);

/* ── Clave del intento: reintentar no crea otro pedido ── */

const CLAVE_INTENTO = 'nurevia_intento_v1';
const UN_DIA = 864e5;
export interface Intento { clave: string; /** Qué se pidió: si cambia, es otro intento. */ firma: string; fecha: number; /** Salió y no se supo la respuesta. */ dudoso: boolean; /** Hubo otro antes, dudoso, con otra firma. */ previo: boolean }

/** El intento que corresponde a ESTE pedido: el mismo si nada cambió, uno nuevo si cambió algo. */
export function intentoPara(firma: string): Intento {
  const i = leerGuardado(CLAVE_INTENTO) as Partial<Intento> | null;
  const vale = !!i && typeof i.clave === 'string' && typeof i.fecha === 'number' && Date.now() - i.fecha < UN_DIA;
  if (vale && i.firma === firma) return i as Intento;
  const nuevo = { clave: claveNueva(), firma, fecha: Date.now(), dudoso: false, previo: vale && !!(i.dudoso || i.previo) };
  guardar(CLAVE_INTENTO, nuevo);
  return nuevo;
}
export const marcarDudoso = (i: Intento): void => guardar(CLAVE_INTENTO, { ...i, dudoso: true });
export const olvidarIntento = (): void => borrarGuardado(CLAVE_INTENTO);

/** randomUUID solo existe en https; en http (pruebas en el celular por la red local) se arma a mano. */
function claveNueva(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/* ── El pedido registrado, para volver a verlo al recargar ── */

const CLAVE_LISTO = 'nurevia_pedido_v1';

/** `quedan`: unidades que siguieron en la bolsa. Si después hay otra cantidad, ya empezó otra compra. */
export function guardarPedido(p: PedidoGuardado, quedan: number): void {
  const belleza = p.belleza && { ...p.belleza, avance: null, renglones: p.belleza.renglones.map(({ producto: x, ...r }) => ({ ...r, producto: { slug: x.slug, marca: x.marca, nombre: x.nombre, nombreCorto: x.nombreCorto, tamano: x.tamano } })) };
  guardar(CLAVE_LISTO, { quedan, pedido: { ...p, belleza } });
}
/** A dónde iba ese pedido, si es el que quedó en este navegador; '' si no se sabe. */
export function destinoGuardado(codigo: string): 'LIMA' | 'SHALOM' | '' {
  const p = (leerGuardado(CLAVE_LISTO) as { pedido?: Partial<PedidoGuardado> } | null)?.pedido, tipo = p?.codigo === codigo ? p.entrega?.tipo : '';
  return tipo === 'LIMA' || tipo === 'SHALOM' ? tipo : '';
}
export const olvidarPedido = (): void => borrarGuardado(CLAVE_LISTO);

export function pedidoGuardado(quedan: number, producto: (slug: string) => ProductoBelleza | null): PedidoGuardado | null {
  const g = leerGuardado(CLAVE_LISTO) as { quedan?: number; pedido?: PedidoGuardado } | null, p = g?.pedido;
  if (!p) return null;
  const n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const sano = g.quedan === quedan && typeof p.codigo === 'string' && !!p.codigo && n(p.totalPedido) && n(p.totalEnviado) && n(p.separacion) && n(p.resto)
    && (!p.completo || (n(p.completo.total) && n(p.completo.belleza) && n(p.completo.separacion) && n(p.completo.unidades)))
    && Array.isArray(p.lineas) && p.lineas.every((l) => l && n(l.subtotal) && n(l.cantidad)) && Array.isArray(p.reventa)
    && !!p.cliente && typeof p.cliente.nombre === 'string' && typeof p.cliente.celular === 'string' && typeof p.entrega?.destino === 'string'
    && (p.belleza === null || (Array.isArray(p.belleza?.renglones) && n(p.belleza.total) && p.belleza.renglones.every((r) => r && n(r.cantidad) && n(r.subtotal) && n(r.precioUnidad) && typeof r.producto?.slug === 'string')));
  if (!sano) { olvidarPedido(); return null; }
  return { ...p, adelanto: p.adelanto === true, empaque: typeof p.empaque?.monto === 'number' && typeof p.empaque.tarjeta === 'string' ? p.empaque : undefined, alRecibir: p.alRecibir === true, envioGratis: p.envioGratis === true, envio: typeof p.envio?.monto === 'number' ? { monto: p.envio.monto, ...(p.envio.desde === true ? { desde: true } : {}) } : undefined, belleza: p.belleza && { ...p.belleza, renglones: p.belleza.renglones.map((r) => ({ ...r, producto: { ...producto(r.producto.slug), ...r.producto } as ProductoBelleza })) } };
}

/* ── Belleza con los precios del servidor ── */

/** La misma lista, cobrada como dijo el servidor. Sin respuesta de belleza (servidor viejo) queda como estaba. */
export function conPreciosDelServidor(c: CuentaBolsa, delServidor?: { slug: string; unitPricePen: number; quantity: number }[]): CuentaBolsa {
  if (!delServidor?.length) return c;
  const precio = new Map(delServidor.map((x) => [x.slug, x.unitPricePen]));
  const renglones = c.renglones.map((r): RenglonBolsa => {
    const precioUnidad = precio.get(r.producto.slug) ?? r.precioUnidad;
    return { ...r, precioUnidad, subtotal: precioUnidad * r.cantidad };
  });
  const total = renglones.reduce((s, r) => s + r.subtotal, 0), todas = delServidor.reduce((s, x) => s + x.quantity, 0);
  return { ...c, renglones, total, tramo: tramoDe(todas), ahorro: Math.max(0, c.sinRebaja - total), avance: null };
}
