import { Injectable, computed, inject } from '@angular/core';
import { CartService } from '../../services/cart.service';
import { Promotion } from '../../models/api.models';
import { CajaService } from './caja.service';
import { ContenidoService } from './contenido.service';
import { MemoriaPedidoService } from './memoria-pedido.service';
import { PerfumesService } from './perfumes.service';
import { CanalPerfume, Resultado, VistaProducto } from './modelos';
import { MINIMO_ENCARGO, imagenPromo, promoAgotada } from './perfumes';
import { eventoAgregar } from './eventos';
import { plural } from './texto';

export interface PedidoBolsa {
  tipo: 'cajas' | 'perfumes';
  titulo: string;
  /** Cómo se confirma: por WhatsApp o en la página (backend). */
  via: 'whatsapp' | 'tienda';
  unidades: number;
  total: number;
  listo: boolean;
  /** Qué falta para poder pedir; '' si está listo. */
  falta: string;
}

/**
 * Junta en una pantalla los DOS pedidos posibles, sin mezclarlos:
 * cajas de belleza (CajaService → WhatsApp) y perfumes (CartService → POST /orders, contrato intacto).
 * También es la puerta única para agregar desde cualquier tarjeta: `agregar(vista)`.
 */
@Injectable({ providedIn: 'root' })
export class BolsaService {
  private caja = inject(CajaService);
  private cart = inject(CartService);
  private perfumes = inject(PerfumesService);
  private contenido = inject(ContenidoService);
  /** Guarda el pedido de perfumes en el navegador y lo recupera al volver. */
  readonly memoria = inject(MemoriaPedidoService);

  /** Para el contador de la cabecera. Cuenta también lo guardado que se está recuperando. */
  readonly unidades = computed(() => this.caja.unidades() + this.cart.itemCount() + this.memoria.unidades());
  readonly vacia = computed(() => this.unidades() === 0);

  /** Unidades de perfumes sin contar packs: es lo que cuenta para el mínimo y la separación. */
  readonly unidadesPerfume = computed(() => this.cart.cartItems().reduce((s, i) => s + i.quantity, 0));

  readonly pedidos = computed<PedidoBolsa[]>(() => {
    const out: PedidoBolsa[] = [];
    if (this.caja.unidades() > 0) {
      out.push({
        tipo: 'cajas', titulo: this.contenido.seccion('bolsa', 'cajas').titulo || 'Tus cajas', via: 'whatsapp',
        unidades: this.caja.unidades(), total: this.caja.totalPedido(), listo: this.caja.puedePedir(), falta: this.caja.pendiente(),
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
  /** Hay cajas Y perfumes: la página debe avisar que son dos pedidos distintos. */
  readonly sonDos = computed(() => this.pedidos().length > 1);

  /** Unidades que ya tiene el cliente de ese producto (para pintar «En tu caja: 2»). */
  cantidadDe(v: VistaProducto): number {
    if (v.estado === 'caja' && v.belleza) return this.caja.cantidadDe(v.belleza.slug);
    return this.cart.cartItems().find((i) => i.product.id === v.perfume?.id)?.quantity ?? 0;
  }

  /**
   * Agrega con las reglas de siempre: belleza a la caja activa; perfumes al carrito por su canal.
   * `canal` es opcional: sin él usa el principal de la vista.
   */
  agregar(v: VistaProducto, cantidad = 1, canal?: CanalPerfume): Resultado {
    const n = Math.max(1, Math.floor(cantidad));
    if (v.estado === 'caja') {
      return v.belleza ? this.caja.agregar(v.belleza.slug, n)
        : { ok: false, motivo: 'no-disponible', mensaje: 'Este producto no está disponible.' };
    }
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
