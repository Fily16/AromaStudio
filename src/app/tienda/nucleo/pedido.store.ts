import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { CartService } from '../../services/cart.service';
import { OrderRequest, Product } from '../../models/api.models';
import { SHALOM_AGENCIES, SHALOM_DEPARTMENTS, ShalomAgency } from '../../data/shalom-agencies';
import { removedItemsNotice, unavailableIdsFrom } from '../../shared/unavailable-items.util';
import { waLink } from '../../shared/whatsapp.util';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { CatalogoService } from './catalogo.service';
import { lineasBolsa, resumenBolsa } from './cuenta-bolsa';
import { MemoriaPedidoService } from './memoria-pedido.service';
import { PerfumesService } from './perfumes.service';
import { CuentaBolsa, Resultado } from './modelos';
import { MINIMO_ENCARGO, SEPARACION_POR_UNIDAD, SUGERIDO_REVENTA, marcaVisible, nombreVisible } from './perfumes';
import { eventoIniciarPedido, eventoPedidoCreado } from './eventos';

export type FasePedido = 'bolsa' | 'datos' | 'listo';

/** El backend responde exactamente lo mismo. */
export const MENSAJE_CERRADO = 'El consolidado está cerrado. Espera la apertura del próximo.';

interface PedidoGuardado {
  codigo: string;
  /** Se agregó a un pedido anterior: `totalPedido` incluye lo que ya tenía. */
  sumado: boolean;
  canal: 'CONSOLIDADO' | 'STOCK';
  /** Total que respondió el backend (si se sumó a otro pedido, incluye lo anterior). */
  totalPedido: number;
  /** Total de lo que se envió ahora. */
  totalEnviado: number;
  separacion: number;
  resto: number;
  lineas: { nombre: string; cantidad: number; subtotal: number }[];
  /** Belleza que va en el mismo mensaje de WhatsApp, tal como estaba al confirmar. No se envía al backend. */
  belleza: CuentaBolsa | null;
  reventa: { brand: string; name: string; ml: number | null; imageUrl: string | null; unitPen: number }[];
}

/**
 * Pedido de PERFUMES: bolsa → datos → listo. Mismo contrato de `POST /orders` que el carrito anterior.
 * La belleza no va al backend: al confirmar se copia al mensaje de WhatsApp, que es uno solo para todo el pedido. Por página: `providers: [PedidoStore]`.
 */
@Injectable()
export class PedidoStore {
  private api = inject(ApiService);
  private datos = inject(PerfumesService);
  private catalogo = inject(CatalogoService);
  readonly cart = inject(CartService);
  private memoria = inject(MemoriaPedidoService);
  private belleza = inject(BolsaBellezaService);

  readonly fase = signal<FasePedido>('bolsa');

  /* ── Bolsa ── */
  readonly minimo = MINIMO_ENCARGO;
  readonly esStock = computed(() => this.cart.catalogType() === 'STOCK');
  /** Los packs no cuentan para el mínimo ni para la separación. */
  readonly unidades = computed(() => this.cart.cartItems().reduce((s, i) => s + i.quantity, 0));
  readonly faltan = computed(() => (this.esStock() ? 0 : Math.max(0, this.minimo - this.unidades())));
  readonly llegaAlMinimo = computed(() => this.faltan() === 0);
  readonly avancePct = computed(() => (this.esStock() ? 100 : Math.min(100, (this.unidades() / this.minimo) * 100)));
  /** S/ 20 por unidad, solo por encargo. */
  readonly separacion = computed(() => (this.esStock() ? 0 : this.unidades() * SEPARACION_POR_UNIDAD));
  /** Encargo con el consolidado cerrado: no se puede enviar. El stock y los packs nunca se bloquean. */
  readonly bloqueado = computed(() => this.cart.catalogType() === 'CONSOLIDADO' && !this.datos.encargoAbierto());
  readonly puedeContinuar = computed(() => !this.cart.isEmpty() && !this.bloqueado() && this.llegaAlMinimo());
  /** Se quitaron perfumes que ya no se venden (texto del backend + qué hacer). */
  readonly avisoRetirados = signal('');

  private readonly cruzados = signal<Product[]>([]);
  /** «Suele pedirse junto». */
  readonly sugeridos = computed(() => {
    const en = new Set(this.cart.cartItems().map((i) => i.product.id));
    // Solo lo que hoy se puede sumar a ESTE pedido: los canales no se mezclan.
    const estado = this.esStock() ? 'inmediata' : 'encargo';
    return this.cruzados().filter((p) => !en.has(p.id)).map((p) => this.catalogo.desdePerfume(p)).filter((v) => v.estado === estado);
  });

  /* ── Datos ── */
  readonly nombre = signal('');
  readonly celular = signal('');
  readonly entrega = signal<'LIMA' | 'SHALOM'>('LIMA');
  readonly recibeNombre = signal('');
  readonly recibeDni = signal('');
  readonly recibeCelular = signal('');
  readonly sumarAPedido = signal(false);
  readonly codigoExistente = signal('');
  readonly departamentos = SHALOM_DEPARTMENTS;
  readonly departamento = signal('');
  readonly agencia = signal<ShalomAgency | null>(null);
  readonly agencias = computed(() => (this.departamento() ? SHALOM_AGENCIES.filter((a) => a.departamento === this.departamento()) : []));

  readonly enviando = signal(false);
  readonly error = signal('');

  /* ── Listo ── */
  readonly pedido = signal<PedidoGuardado | null>(null);
  readonly generando = signal<{ hechos: number; total: number } | null>(null);

  constructor() {
    this.datos.cargar();
    this.datos.cargarStock(true); // el tope de unidades se valida con el stock de ahora
    // Al recuperar el pedido guardado algo cambió: se dice con el mismo aviso de «no disponibles».
    effect(() => {
      const a = this.memoria.aviso();
      if (!a) return;
      untracked(() => {
        this.memoria.aviso.set('');
        this.avisoRetirados.set(a);
        if (this.fase() === 'datos') this.fase.set('bolsa');
      });
    });
    let anterior = '';
    effect(() => {
      const ids = this.cart.cartItems().map((i) => i.product.id);
      const clave = [...ids].sort((a, b) => a - b).join(',');
      if (clave === anterior) return;
      anterior = clave;
      untracked(() => {
        if (!ids.length) { this.cruzados.set([]); return; }
        this.api.getCartCrossSell(ids, 8).subscribe({
          next: (r) => { if (clave === anterior) this.cruzados.set(r ?? []); }, error: () => this.cruzados.set([]),
        });
      });
    });
  }

  /** Tope de unidades de un perfume en la bolsa: el stock si va por STOCK; sin tope por encargo. */
  topeDe(productoId: number): number {
    if (!this.esStock()) return Infinity;
    return this.datos.stockDe(productoId) || Infinity;
  }

  cambiarCantidad(productoId: number, delta: number): Resultado {
    const actual = this.cart.cartItems().find((i) => i.product.id === productoId)?.quantity ?? 0;
    if (!actual) return { ok: false, motivo: 'no-disponible', mensaje: '' };
    const tope = this.topeDe(productoId);
    if (delta > 0 && actual >= tope) return { ok: false, motivo: 'sin-stock', mensaje: 'No hay más unidades en stock.' };
    this.cart.updateQuantity(productoId, Math.min(tope, Math.max(1, actual + delta)));
    return { ok: true, mensaje: '' };
  }
  fijarCantidad(productoId: number, cantidad: number): void {
    const n = Number.isFinite(cantidad) ? Math.floor(cantidad) : 1;
    this.cart.updateQuantity(productoId, Math.min(this.topeDe(productoId), Math.max(1, n)));
  }
  quitar(productoId: number): void { this.cart.removeItem(productoId); }
  cambiarCantidadPromo(promoId: number, delta: number): Resultado {
    const l = this.cart.promoItems().find((p) => p.promo.id === promoId);
    if (!l) return { ok: false, motivo: 'no-disponible', mensaje: '' };
    if (delta > 0 && l.quantity >= l.promo.stockQty) return { ok: false, motivo: 'sin-stock', mensaje: 'No quedan más unidades de esta promoción.' };
    this.cart.updatePromoQuantity(promoId, Math.max(1, Math.min(l.promo.stockQty, l.quantity + delta)));
    return { ok: true, mensaje: '' };
  }
  quitarPromo(promoId: number): void { this.cart.removePromo(promoId); }

  /** Bolsa → datos. Devuelve false (y deja el motivo en `error`) si todavía no se puede. */
  continuar(): boolean {
    if (this.cart.isEmpty()) return false;
    if (this.bloqueado()) { this.error.set(MENSAJE_CERRADO); return false; }
    if (!this.llegaAlMinimo()) return false;
    this.avisoRetirados.set('');
    this.error.set('');
    eventoIniciarPedido(this.cart.totalPen() + this.belleza.total(), this.cart.itemCount() + this.belleza.unidades());
    this.fase.set('datos');
    return true;
  }
  volverABolsa(): void { this.fase.set('bolsa'); this.error.set(''); }

  elegirDepartamento(d: string): void { this.departamento.set(d); this.agencia.set(null); }
  elegirAgencia(nombre: string): void { this.agencia.set(this.agencias().find((a) => a.nombre === nombre) ?? null); }

  /** '' si todo está bien. */
  revisar(): string {
    if (this.bloqueado()) return MENSAJE_CERRADO;
    if (!this.nombre().trim() || !this.celular().trim()) return 'Completa tu nombre y número de WhatsApp.';
    if (this.sumarAPedido() && !this.codigoExistente().trim()) return 'Ingresa el código de tu pedido anterior (ej. AS-0012).';
    if (this.entrega() === 'SHALOM') {
      if (!this.recibeNombre().trim() || !this.recibeDni().trim() || !this.recibeCelular().trim()) return 'Completa los datos para el envío por Shalom.';
      if (!this.agencia()) return 'Selecciona una agencia Shalom de la lista.';
    }
    return '';
  }

  /** Cuerpo de POST /orders. Mismas claves que siempre: no cambiar sin tocar el backend. */
  cuerpo(): OrderRequest {
    const a = this.agencia();
    const r: OrderRequest = {
      clientName: this.nombre().trim(), clientPhone: this.celular().trim(),
      channel: this.cart.catalogType() || 'CONSOLIDADO', deliveryMethod: this.entrega(),
      shippingName: this.recibeNombre().trim(), shippingDni: this.recibeDni().trim(), shippingPhone: this.recibeCelular().trim(),
      shippingAddress: a ? `Shalom ${a.nombre} - ${a.direccion}` : '',
      shippingDepartment: this.departamento(), shippingAgency: a?.nombre || '',
      items: this.cart.getOrderItems(), promotions: this.cart.getPromoLines(),
    };
    if (this.sumarAPedido() && this.codigoExistente().trim()) r.existingOrderCode = this.codigoExistente().trim().toUpperCase();
    return r;
  }

  /** La foto de la lista de reventa: el recorte propio si existe; si no, la remota. */
  private fotoReventa(p: Product): string | null {
    const src = this.catalogo.desdePerfume(p).imagen.src;
    return src.startsWith('contenido/img/perfumes/') ? new URL(src, document.baseURI).href : p.imageUrl;
  }

  confirmar(): void {
    if (this.enviando() || this.cart.isEmpty()) return;
    const falta = this.revisar();
    if (falta) { this.error.set(falta); return; }

    const items = this.cart.cartItems();
    const previo = {
      sumado: this.sumarAPedido(), canal: this.cart.catalogType() || ('CONSOLIDADO' as const), totalEnviado: this.cart.totalPen(), separacion: this.separacion(),
      belleza: this.belleza.vacia() ? null : this.belleza.cuenta(),
      lineas: [
        ...items.map((i) => ({
          nombre: `${i.product.brand} ${i.product.name} ${i.product.ml ? i.product.ml + 'ml' : ''}`.trim(),
          cantidad: i.quantity, subtotal: i.unitPricePen * i.quantity,
        })),
        ...this.cart.promoItems().map((p) => ({ nombre: `PROMO ${p.promo.name}`, cantidad: p.quantity, subtotal: p.promo.pricePen * p.quantity })),
      ],
      reventa: items.map((i) => ({
        brand: marcaVisible(i.product.brand), name: nombreVisible(i.product.name), ml: i.product.ml, imageUrl: this.fotoReventa(i.product), unitPen: i.unitPricePen,
      })),
    };
    this.enviando.set(true);
    this.error.set('');
    this.api.createOrder(this.cuerpo()).subscribe({
      next: (o) => {
        this.pedido.set({ ...previo, codigo: o.orderCode, totalPedido: o.totalPen, resto: previo.canal === 'STOCK' ? 0 : o.remainingPen });
        eventoPedidoCreado(o.totalPen);
        this.fase.set('listo');
        this.cart.clear();
        this.enviando.set(false);
      },
      error: (e) => {
        this.enviando.set(false);
        const mensaje = e?.error?.message || 'Error al crear el pedido. Intenta de nuevo.';
        if (!this.retirarNoDisponibles(e, mensaje)) this.error.set(mensaje);
      },
    });
  }

  /**
   * 400 con `unavailableProductIds`: quita esos perfumes (y packs que los traen) y dice qué sigue.
   * Vuelve a la bolsa si quedó vacía o por debajo del mínimo.
   */
  private retirarNoDisponibles(e: unknown, mensaje: string): boolean {
    const ids = unavailableIdsFrom(e);
    if (!ids.length) return false;
    const q = this.cart.removeUnavailable(ids);
    const n = q.items + q.promos;
    if (this.cart.isEmpty() || !this.llegaAlMinimo()) {
      this.error.set('');
      this.avisoRetirados.set(removedItemsNotice(mensaje, n, this.cart.isEmpty() ? 'empty' : 'add'));
      this.fase.set('bolsa');
    } else {
      this.avisoRetirados.set('');
      this.error.set(removedItemsNotice(mensaje, n, 'confirm'));
    }
    return true;
  }

  mensajeWhatsApp(): string {
    const p = this.pedido();
    if (!p) return '';
    const b = p.belleza;
    const s = (n: number) => `S/ ${n.toFixed(2)}`;
    const out = [
      `Hola, soy *${this.nombre().trim()}* (${this.celular().trim()})`,
      `Mi código de pedido${b ? ' de perfumes' : ''} es *${p.codigo}*`, '',
      `*Modalidad:* ${p.canal === 'STOCK' ? 'Entrega inmediata (stock)' : 'Por encargo (consolidado)'}`, '',
      b ? '*Perfumes:*' : '*Mi pedido:*', ...p.lineas.map((l) => `- ${l.nombre} x${l.cantidad}: ${s(l.subtotal)}`), '',
      `*Total${b ? ' perfumes' : ''}:* ${s(p.totalEnviado)}`,
    ];
    if (p.separacion > 0) out.push(`*Separación (adelanto):* ${s(p.separacion)}`);
    if (p.resto > 0) out.push(`*Resto por pagar:* ${s(p.resto)}`);
    if (b) out.push('', '*Belleza:*', ...lineasBolsa(b, s), '', `*Total belleza:* ${s(b.total)} (${resumenBolsa(b)})`, '', `*Total de todo el pedido:* ${s(p.totalEnviado + b.total)}`);
    out.push('');
    if (this.entrega() === 'SHALOM') {
      out.push('*Entrega:* Provincia (Shalom)', `DNI: ${this.recibeDni().trim()}`, `Nombre: ${this.recibeNombre().trim()}`,
        `Destino: ${[this.departamento(), this.agencia()?.nombre].filter(Boolean).join(' - ')}`, `Teléfono: ${this.recibeCelular().trim()}`);
    } else out.push('*Entrega:* Lima (coordinar)');
    out.push('', 'Quiero coordinar el pago. Gracias.');
    return out.join('\n');
  }
  /** Un solo mensaje. Si lleva belleza, queda anotada como enviada: la bolsa pregunta «¿Ya enviaste el mensaje?». */
  enviarWhatsApp(): void {
    const p = this.pedido();
    if (!p) return;
    window.open(waLink(this.mensajeWhatsApp()), '_blank');
    if (p.belleza) this.belleza.anotarEnvio(p.codigo, p.belleza.renglones.map((r) => [r.producto.slug, r.cantidad]));
  }

  /**
   * Lista de reventa con fotos y precio + S/ 30 por perfume (como siempre). exceljs/jspdf se descargan recién aquí.
   * `generando()` trae el avance.
   */
  async descargarLista(formato: 'excel' | 'pdf'): Promise<Resultado> {
    const p = this.pedido();
    if (!p?.reventa.length || this.generando()) return { ok: false, mensaje: '' };
    this.generando.set({ hechos: 0, total: p.reventa.length });
    const base = {
      subtitle: `Pedido ${p.codigo}`,
      rows: p.reventa.map(({ unitPen, ...r }) => ({ ...r, sellPen: Math.round(unitPen) + SUGERIDO_REVENTA })),
      onProgress: (hechos: number, total: number) => this.generando.set({ hechos, total }),
    };
    try {
      if (formato === 'excel') {
        const { downloadResellerExcel } = await import('../../shared/reseller-excel.util');
        await downloadResellerExcel({ ...base, title: 'Lista de precios', filename: `lista-${p.codigo || 'pedido'}.xlsx`, withImages: true });
      } else {
        const { downloadResellerPdf } = await import('../../shared/reseller-pdf.util');
        await downloadResellerPdf({ ...base, title: 'Catálogo de precios', filename: `catalogo-${p.codigo || 'pedido'}.pdf` });
      }
      return { ok: true, mensaje: 'Listo, revisa tus descargas.' };
    } catch {
      return { ok: false, mensaje: 'No pudimos crear el archivo. Intenta otra vez.' };
    } finally { this.generando.set(null); }
  }

  /** Vuelve a empezar después de «listo». */
  terminar(): void { this.pedido.set(null); this.fase.set('bolsa'); }
}
