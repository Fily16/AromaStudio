import { anotarPaso } from './camino';

/**
 * Píxeles de TikTok (ttq) y Meta (fbq). Un solo lugar, con los MISMOS nombres estándar que la tienda
 * ya usaba: ViewContent, Search, AddToCart, InitiateCheckout, PlaceAnOrder (TikTok) / Purchase (Meta), Contact.
 * Los de compra también suman en el contador propio (`camino.ts`). Nunca lanza errores: si el píxel no cargó, no pasa nada.
 */
type Datos = Record<string, unknown>;

function enviar(tiktok: string, meta: string, datosTiktok: Datos, datosMeta: Datos): void {
  const w = window as unknown as { ttq?: { track?: (e: string, d: Datos) => void }; fbq?: (...a: unknown[]) => void };
  try { w.ttq?.track?.(tiktok, datosTiktok); } catch { /* sin píxel */ }
  try { w.fbq?.('track', meta, datosMeta); } catch { /* sin píxel */ }
}

export interface ProductoEvento {
  /** Id del backend, o el slug en belleza. */
  id: string;
  nombre: string;
  precio: number | null;
}

/** Entrada a una página de listado o portada. `nombre`: 'Home', 'Catálogo', 'Mayorista'… */
export function eventoVerPagina(nombre: string): void {
  const d = { content_type: 'product_group', content_name: nombre, currency: 'PEN' };
  enviar('ViewContent', 'ViewContent', d, d);
}

export function eventoVerProducto(p: ProductoEvento): void {
  enviar('ViewContent', 'ViewContent',
    { content_id: p.id, content_name: p.nombre, content_type: 'product', price: p.precio, currency: 'PEN' },
    { content_ids: [p.id], content_name: p.nombre, content_type: 'product', value: p.precio, currency: 'PEN' });
}

export function eventoBuscar(texto: string): void {
  const q = texto.trim();
  if (q.length < 3) return;
  enviar('Search', 'Search', { query: q, content_type: 'product' }, { search_string: q, content_type: 'product' });
}

export function eventoAgregar(p: ProductoEvento, cantidad = 1): void {
  anotarPaso('bolsa');
  const valor = (p.precio ?? 0) * cantidad;
  enviar('AddToCart', 'AddToCart',
    { content_id: p.id, content_name: p.nombre, content_type: 'product', quantity: cantidad, price: p.precio, value: valor, currency: 'PEN' },
    { content_ids: [p.id], content_name: p.nombre, content_type: 'product', value: valor, currency: 'PEN' });
}

/** El cliente pasa a dar sus datos (perfumes) o abre WhatsApp con su bolsa (belleza). */
export function eventoIniciarPedido(valor: number, unidades: number): void {
  anotarPaso('datos');
  enviar('InitiateCheckout', 'InitiateCheckout',
    { content_type: 'product', value: valor, currency: 'PEN', quantity: unidades },
    { value: valor, currency: 'PEN', num_items: unidades });
}

/** Solo cuando el backend registró el pedido. Una bolsa enviada por WhatsApp todavía NO es una compra. */
export function eventoPedidoCreado(total: number): void {
  anotarPaso('pedido');
  enviar('PlaceAnOrder', 'Purchase',
    { content_type: 'product', value: total, currency: 'PEN' }, { value: total, currency: 'PEN', content_type: 'product' });
}
