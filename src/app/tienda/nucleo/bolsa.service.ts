import { Injectable, computed, inject } from '@angular/core';
import { CartService } from '../../services/cart.service';
import { Promotion } from '../../models/api.models';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { ContenidoService } from './contenido.service';
import { MemoriaPedidoService } from './memoria-pedido.service';
import { PerfumesService } from './perfumes.service';
import { CanalPerfume, Resultado, VistaProducto } from './modelos';
import { MINIMO_ENCARGO, imagenPromo, promoAgotada } from './perfumes';
import { eventoAgregar } from './eventos';
import { waLink } from '../../shared/whatsapp.util';
import { plural } from './texto';

export interface PedidoBolsa {
  tipo: 'belleza' | 'perfumes';
  titulo: string;
  /** Cómo se confirma: por WhatsApp o en la página (backend). */
  via: 'whatsapp' | 'tienda';
  unidades: number;
  total: number;
  listo: boolean;
  /** Qué falta para poder pedir; '' si está listo. */
  falta: string;
}

/** El único botón de cierre de la bolsa. */
export interface CierreBolsa {
  /** 'whatsapp' = solo belleza: abre el chat · 'datos' = hay perfumes: primero nombre, celular y entrega. */
  via: 'whatsapp' | 'datos';
  unidades: number;
  /** Belleza + perfumes. */
  total: number;
  listo: boolean;
  /** Por qué todavía no se puede; '' si está listo. */
  falta: string;
  boton: string;
  /** La línea que explica qué va a pasar. */
  nota: string;
  /** Los perfumes no se pueden pedir todavía, pero la belleza sí: ofrecer `belleza.pedirPorWhatsApp()`. */
  soloBelleza: boolean;
}

/**
 * Puerta ÚNICA de la bolsa: tarjetas, fichas y cabecera solo usan este servicio.
 * Por dentro son dos pedidos que no se mezclan: belleza (`belleza`, desde 1 unidad, por WhatsApp) y
 * perfumes (CartService → POST /orders, contrato intacto).
 */
@Injectable({ providedIn: 'root' })
export class BolsaService {
  /** Renglones, total, ahorro, avance y pedido por WhatsApp de la belleza. */
  readonly belleza = inject(BolsaBellezaService);
  private cart = inject(CartService);
  private perfumes = inject(PerfumesService);
  private contenido = inject(ContenidoService);
  /** Guarda el pedido de perfumes en el navegador y lo recupera al volver. */
  readonly memoria = inject(MemoriaPedidoService);

  /** Para el contador de la cabecera. Cuenta también lo guardado que se está recuperando. */
  readonly unidades = computed(() => this.belleza.unidades() + this.cart.itemCount() + this.memoria.unidades());
  readonly vacia = computed(() => this.unidades() === 0);
  private readonly habiaAlAbrir = this.unidades() > 0;
  /** Ya había algo guardado al abrir la tienda: «Tu pedido sigue aquí». */
  readonly sigueAqui = computed(() => this.habiaAlAbrir && !this.vacia());

  /** Unidades de perfumes sin contar packs: es lo que cuenta para el mínimo y la separación. */
  readonly unidadesPerfume = computed(() => this.cart.cartItems().reduce((s, i) => s + i.quantity, 0));

  readonly pedidos = computed<PedidoBolsa[]>(() => {
    const out: PedidoBolsa[] = [];
    if (!this.belleza.vacia()) {
      out.push({
        tipo: 'belleza', titulo: this.contenido.seccion('bolsa', 'belleza').titulo || 'Belleza', via: 'whatsapp',
        unidades: this.belleza.unidades(), total: this.belleza.total(), listo: true, falta: '',
      });
    }
    if (!this.cart.isEmpty()) {
      const encargo = this.cart.catalogType() === 'CONSOLIDADO';
      const faltan = encargo ? Math.max(0, MINIMO_ENCARGO - this.unidadesPerfume()) : 0;
      const cerrado = encargo && !this.perfumes.encargoAbierto();
      out.push({
        tipo: 'perfumes', titulo: this.contenido.seccion('bolsa', 'perfumes').titulo || 'Tus perfumes', via: 'tienda',
        unidades: this.cart.itemCount(), total: this.cart.totalPen(), listo: !faltan && !cerrado,
        falta: cerrado ? 'El encargo está cerrado. Espera la próxima apertura.'
          : faltan ? `Te ${faltan === 1 ? 'falta' : 'faltan'} ${plural(faltan, 'unidad', 'unidades')} para el mínimo por encargo.` : '',
      });
    }
    return out;
  });
  /** null con la bolsa vacía. */
  readonly cierre = computed<CierreBolsa | null>(() => {
    if (this.vacia()) return null;
    const t = this.contenido.seccion('bolsa', 'cierre').textos;
    const perfumes = this.pedidos().find((p) => p.tipo === 'perfumes'), volviendo = this.memoria.unidades() > 0;
    const comun = { unidades: this.unidades(), total: this.belleza.total() + this.cart.totalPen() };
    if (!perfumes && !volviendo) {
      return { ...comun, via: 'whatsapp', listo: true, falta: '', soloBelleza: false,
        boton: t['pedir'] || 'Pedir por WhatsApp', nota: t['nota'] || 'Se abre WhatsApp con tu lista y el total ya escritos.' };
    }
    const falta = volviendo ? t['volviendo'] || 'Estamos trayendo los perfumes de tu pedido.' : perfumes!.falta;
    const conBelleza = !this.belleza.vacia();
    return { ...comun, via: 'datos', listo: !falta, falta, soloBelleza: !!falta && conBelleza,
      boton: t['continuar'] || 'Continuar',
      nota: conBelleza ? t['nota_junto'] || 'Primero tus datos para los perfumes. Después se abre WhatsApp con todo tu pedido en un solo mensaje.'
        : t['nota_perfumes'] || 'Te pedimos tus datos y luego se abre WhatsApp con tu pedido.' };
  });
  /** Hay belleza Y perfumes: un solo cierre (`cierre()`), pero listas separadas porque el precio de 6 y 12 cuenta solo belleza. */
  readonly sonDos = computed(() => this.pedidos().length > 1);

  /** Unidades que ya tiene el cliente de ese producto (para el «− 2 +»). */
  cantidadDe(v: VistaProducto): number {
    if (esBolsaBelleza(v)) return this.belleza.cantidadDe(v.belleza!.slug);
    return this.cart.cartItems().find((i) => i.product.id === v.perfume?.id)?.quantity ?? 0;
  }

  /**
   * Agrega desde 1 unidad: belleza a su bolsa; perfumes al carrito por su canal.
   * `canal` es opcional: sin él usa el principal de la vista.
   */
  agregar(v: VistaProducto, cantidad = 1, canal?: CanalPerfume): Resultado {
    const n = Math.max(1, Math.floor(cantidad));
    if (esBolsaBelleza(v)) return this.belleza.agregar(v.belleza!.slug, n);
    const p = v.perfume;
    const op = canal ? v.canales.find((c) => c.canal === canal) : v.canales.find((c) => c.disponible) ?? v.canales[0];
    if (!p || !op) return { ok: false, motivo: 'no-disponible', mensaje: 'Este producto no está disponible.' };
    if (!op.disponible || (op.canal === 'CONSOLIDADO' && !this.perfumes.encargoAbierto())) {
      return { ok: false, motivo: 'encargo-cerrado', mensaje: 'Los encargos están cerrados. Espera la próxima apertura.' };
    }
    if (op.canal === 'STOCK' && op.tope != null) {
      const ya = this.cart.catalogType() === 'STOCK' ? this.cantidadDe(v) : 0;
      if (ya + n > op.tope) {
        return { ok: false, motivo: 'sin-stock', mensaje: ya >= op.tope ? 'Ya tienes todas las unidades disponibles.' : 'No quedan tantas unidades en stock.' };
      }
    }
    if (!this.cart.addItem(p, n, op.canal, op.precio)) return this.rechazoCanal(op.canal);
    eventoAgregar({ id: String(p.id), nombre: `${p.brand} - ${p.name}`, precio: op.precio }, n);
    return { ok: true, mensaje: `${v.nombreCorto} agregado a tu pedido.` };
  }

  /** «− 1 +» en el mismo lugar del botón. Al llegar a 0 lo quita. */
  cambiar(v: VistaProducto, delta: number): Resultado { return this.fijar(v, this.cantidadDe(v) + delta); }

  /** Deja esa cantidad exacta (0 = quitar). En perfumes respeta el canal y el stock que ya tiene el pedido. */
  fijar(v: VistaProducto, cantidad: number): Resultado {
    if (esBolsaBelleza(v)) return this.belleza.fijar(v.belleza!.slug, cantidad);
    if (!Number.isFinite(cantidad)) return { ok: false, motivo: 'no-disponible', mensaje: 'Escribe una cantidad.' };
    const ya = this.cantidadDe(v), n = Math.max(0, Math.floor(cantidad));
    if (n > ya) return this.agregar(v, n - ya, ya ? (this.cart.catalogType() ?? undefined) : undefined);
    if (n < ya) this.cart.updateQuantity(v.perfume!.id, n);
    return { ok: true, mensaje: n || !ya ? '' : 'Quitado de tu pedido.' };
  }
  quitar(v: VistaProducto): void { this.fijar(v, 0); }

  /** WhatsApp con el producto ya escrito: para su precio (si se consulta) o para cualquier duda. */
  enlaceConsulta(v: VistaProducto): string {
    const nombre = `${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}`;
    return waLink(v.estado === 'consultar'
      ? this.contenido.t('mensaje_precio', 'Hola, Nurevia. ¿Qué precio tiene {producto}?', { producto: nombre })
      : this.contenido.t('mensaje_duda', 'Hola, Nurevia. Tengo una consulta sobre {producto}.', { producto: nombre }));
  }

  /** Packs: solo entrega inmediata, con tope de su propio stock. */
  agregarPromo(promo: Promotion, cantidad = 1): Resultado {
    if (promoAgotada(promo)) return { ok: false, motivo: 'sin-stock', mensaje: 'Esta promoción se agotó.' };
    if (this.cart.catalogType() === 'CONSOLIDADO') {
      return { ok: false, motivo: 'otro-canal', mensaje: 'Tu pedido tiene perfumes por encargo. Las promociones van con entrega inmediata.' };
    }
    const ya = this.cart.promoItems().find((x) => x.promo.id === promo.id)?.quantity ?? 0;
    if (ya + cantidad > promo.stockQty || !this.cart.addPromo(promo, cantidad)) {
      return { ok: false, motivo: 'sin-stock', mensaje: 'No quedan más unidades de esta promoción.' };
    }
    eventoAgregar({ id: `promo-${promo.id}`, nombre: promo.name, precio: promo.pricePen }, cantidad);
    return { ok: true, mensaje: 'Promoción agregada a tu pedido.' };
  }

  readonly imagenPromo = imagenPromo;

  private rechazoCanal(canal: CanalPerfume): Resultado {
    const mensaje = canal === 'STOCK'
      ? 'Tu pedido tiene perfumes por encargo, que llegan en otra fecha. Termina ese pedido primero o vacíalo.'
      : 'Tu pedido tiene productos de entrega inmediata. Los encargos van en un pedido aparte.';
    return { ok: false, motivo: 'otro-canal', mensaje };
  }
}

/** Belleza que se pide por WhatsApp. La que ya está cargada en el backend va por el carrito, como un perfume. */
const esBolsaBelleza = (v: VistaProducto): boolean => !!v.belleza && !v.perfume;
