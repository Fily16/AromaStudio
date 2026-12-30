import { Injectable, computed, inject, signal } from '@angular/core';
import { CartService } from '../../services/cart.service';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { RegaloService } from './regalo.service';
import { LARGO_TARJETA } from './texto';

const CLAVE = 'nurevia_borrador_v1';
const TEXTOS = ['nombre', 'celular', 'distrito', 'departamento', 'agencia', 'recibeNombre', 'recibeCelular', 'recibeDni', 'codigoExistente', 'tarjeta'] as const;

/** Lo escrito en «Tus datos» sin registrar todavía. `agencia`: su nombre. */
export type Borrador = Record<(typeof TEXTOS)[number], string> & {
  entrega: 'LIMA' | 'SHALOM' | ''; recibeOtro: boolean; sumarAPedido: boolean; regalo: boolean; empaque: boolean; pago: 'recibir' | 'antes';
  /** Estaba en «Tus datos», con los perfumes en el pedido o sin ellos. */
  enDatos: boolean; ibanPerfumes: boolean;
};

/**
 * Lo escrito en «Tus datos» dura la visita: ir a «Cómo comprar» y volver, o recargar, no lo borra. Se va al registrar el
 * pedido y al cerrar la pestaña. El DNI solo está en memoria: nunca se escribe en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class BorradorPedidoService {
  private belleza = inject(BolsaBellezaService);
  private cart = inject(CartService);
  private readonly dato = signal<{ borrador: Borrador; bolsa: string } | null>(null);
  private readonly bolsa = computed(() => JSON.stringify([
    this.belleza.renglones().map((r) => [r.producto.slug, r.cantidad]), this.cart.catalogType(),
    this.cart.cartItems().map((i) => [i.product.id, i.quantity]), this.cart.promoItems().map((p) => [p.promo.id, p.quantity]),
  ]));
  readonly borrador = computed(() => this.dato()?.borrador ?? null);
  /** Salió desde «Tus datos» y la bolsa es la misma: ahí se vuelve. */
  readonly enDatos = computed(() => !!this.borrador()?.enDatos && this.dato()!.bolsa === this.bolsa());

  constructor() {
    try {
      const d = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as { borrador?: Record<string, unknown>; bolsa?: unknown } | null, b = d?.borrador;
      if (!b || typeof b !== 'object') return;
      const textos = Object.fromEntries(TEXTOS.map((k) => [k, k !== 'recibeDni' && typeof b[k] === 'string' ? b[k].slice(0, k === 'tarjeta' ? LARGO_TARJETA : 120) : ''])) as Record<(typeof TEXTOS)[number], string>;
      const si = (k: string) => b[k] === true;
      this.dato.set({ bolsa: String(d.bolsa ?? ''), borrador: {
        ...textos, entrega: b['entrega'] === 'LIMA' || b['entrega'] === 'SHALOM' ? b['entrega'] : '', pago: b['pago'] === 'antes' ? 'antes' : 'recibir',
        recibeOtro: si('recibeOtro'), sumarAPedido: si('sumarAPedido'), regalo: si('regalo'), empaque: si('empaque'), enDatos: si('enDatos'), ibanPerfumes: si('ibanPerfumes'),
      } });
      const r = inject(RegaloService);
      if (si('regalo')) { r.es.set(true); r.empaque.set(si('empaque')); r.tarjeta.set(textos.tarjeta); }
    } catch { /* sin guardado de sesión: queda lo de memoria */ }
  }

  guardar(borrador: Borrador): void {
    const bolsa = this.bolsa(), { recibeDni, ...sinDni } = borrador;
    this.dato.set({ borrador, bolsa });
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ borrador: sinDni, bolsa })); } catch { /* la tienda sigue sin guardar */ }
  }
  borrar(): void {
    this.dato.set(null);
    try { sessionStorage.removeItem(CLAVE); } catch { /* igual que guardar */ }
  }
}
