import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { Order, OrderRequest, Product } from '../../models/api.models';
import { applyUnavailableToEdit, editRemovalNotice, unavailableIdsFrom } from '../../shared/unavailable-items.util';
import { Resultado } from './modelos';
import { PerfumesService } from './perfumes.service';
import { CatalogoService } from './catalogo.service';
import { SEPARACION_POR_UNIDAD } from './perfumes';
import { normalizar } from './texto';

export interface LineaEdicion { productId: number; product: Product; quantity: number; unitPrice: number }

/**
 * «Mi pedido»: el cliente busca su pedido con código + celular; ve todo y cambia los perfumes
 * (GET /orders/code/:code, PUT /orders/edit-by-client). Por página: `providers: [EditarPedidoStore]`.
 */
@Injectable()
export class EditarPedidoStore {
  private api = inject(ApiService);
  private datos = inject(PerfumesService);
  private catalogo = inject(CatalogoService);

  readonly paso = signal<'buscar' | 'editar' | 'listo'>('buscar');
  readonly codigo = signal('');
  readonly celular = signal('');
  readonly pedido = signal<Order | null>(null);
  readonly lineas = signal<LineaEdicion[]>([]);
  readonly error = signal('');
  /** El código escrito no existe: además del error se ofrece WhatsApp. */
  readonly noExiste = signal(false);
  readonly cargando = signal(false);
  readonly mensaje = signal('');
  private readonly unidadesAntes = signal(0);

  readonly unidades = computed(() => this.lineas().reduce((s, l) => s + l.quantity, 0));
  /** Packs y belleza no se editan aquí, pero el backend los suma al total y nunca los toca. */
  readonly packs = computed(() => this.pedido()?.promos ?? []);
  readonly belleza = computed(() => this.pedido()?.beautyItems ?? []);
  /** Sin perfumes, el pedido sigue si le quedan packs o belleza: es la regla del servidor. */
  readonly vacio = computed(() => !this.lineas().length && !this.packs().length && !this.belleza().length);
  readonly total = computed(() =>
    this.lineas().reduce((s, l) => s + l.quantity * l.unitPrice, 0) + [...this.packs(), ...this.belleza()].reduce((s, x) => s + x.subtotalPen, 0));
  /** Pedido de entrega inmediata: precio de stock, con tope de unidades y sin separación. */
  readonly esStock = computed(() => this.pedido()?.channel === 'STOCK');
  /** Pedido por encargo con el consolidado cerrado: el backend ya no acepta cambios. */
  readonly bloqueado = computed(() => !!this.pedido() && !this.esStock() && !this.datos.encargoAbierto());
  readonly separacion = computed(() => (this.esStock() ? 0 : this.unidades() * SEPARACION_POR_UNIDAD));
  readonly unidadesNuevas = computed(() => Math.max(0, this.unidades() - this.unidadesAntes()));
  readonly separacionExtra = computed(() => (this.esStock() ? 0 : this.unidadesNuevas() * SEPARACION_POR_UNIDAD));
  readonly resto = computed(() => this.total() - this.separacion());

  /** Selector de perfumes: 'agregar' suma una línea; 'cambiar' reemplaza la de `indiceCambio`. */
  readonly selector = signal<'agregar' | 'cambiar' | null>(null);
  readonly indiceCambio = signal<number | null>(null);
  readonly busqueda = signal('');
  readonly opciones = computed(() => {
    const cambia = this.selector() === 'cambiar' ? this.indiceCambio() : null;
    const en = new Set(this.lineas().filter((_, i) => i !== cambia).map((l) => l.productId));
    const palabras = normalizar(this.busqueda()).split(' ').filter(Boolean);
    return this.datos.perfumes()
      .filter((p) => !en.has(p.id) && this.precioDe(p) !== null && palabras.every((w) => normalizar(`${p.brand} ${p.name}`).includes(w)))
      .map((p) => this.catalogo.desdePerfume(p));
  });

  constructor() { this.datos.cargar(); this.datos.cargarStock(true); }

  buscar(): void {
    const codigo = this.codigo().trim().toUpperCase();
    const celular = this.celular().replace(/\s+/g, '');
    this.noExiste.set(false);
    if (!codigo || !celular) { this.error.set('Ingresa tu código de pedido y número de celular.'); return; }
    if (this.cargando()) return;
    this.error.set('');
    this.cargando.set(true);
    this.api.getOrderByCode(codigo, celular).subscribe({
      next: (o) => {
        this.cargando.set(false);
        // El servidor ya comparó el celular y no lo devuelve; uno anterior lo manda y se compara aquí.
        if (o.clientPhone && o.clientPhone.replace(/\s+/g, '') !== celular) { this.error.set('El número de celular no coincide con este pedido.'); return; }
        this.pedido.set(o);
        this.unidadesAntes.set(o.items.reduce((s, i) => s + i.quantity, 0));
        this.lineas.set(o.items.map((i) => ({ productId: i.product.id, product: i.product, quantity: i.quantity, unitPrice: i.unitPricePen })));
        this.paso.set('editar');
      },
      error: (e) => {
        this.cargando.set(false);
        // Código o celular equivocados: 404 (500 en un servidor anterior).
        const noExiste = e?.status === 404 || e?.status === 500;
        this.noExiste.set(noExiste);
        this.error.set(noExiste ? 'No encontramos un pedido con ese código y ese celular.'
          : e?.status === 429 ? e.error?.message || 'Demasiados intentos. Espera una hora o escríbenos por WhatsApp.'
          : e?.status === 0 ? 'No pudimos buscar tu pedido. Revisa tu conexión e intenta otra vez.'
          : 'No pudimos buscar tu pedido. Intenta otra vez en un momento.');
      },
    });
  }

  /** Lo que cobrará el backend por agregar este perfume a ESTE pedido. null = no se puede agregar. */
  precioDe(p: Product): number | null {
    if (!this.esStock()) return p.wholesalePricePen ?? null;
    return this.datos.stockDe(p.id) > 0 ? p.stockPricePen ?? null : null;
  }

  /** Unidades máximas de una línea: lo que ya tenía o el stock de hoy, lo que sea mayor. */
  private topeDe(l: LineaEdicion): number {
    if (!this.esStock()) return Infinity;
    const antes = this.pedido()?.items.find((i) => i.product.id === l.productId)?.quantity ?? 0;
    return Math.max(antes, this.datos.stockDe(l.productId));
  }

  cambiarCantidad(i: number, delta: number): Resultado {
    const linea = this.lineas()[i];
    if (!linea) return { ok: false, motivo: 'no-disponible', mensaje: '' };
    if (delta > 0 && linea.quantity >= this.topeDe(linea)) return { ok: false, motivo: 'sin-stock', mensaje: 'No hay más unidades en stock.' };
    this.lineas.update((l) => l.map((x, k) => (k === i ? { ...x, quantity: Math.min(this.topeDe(x), Math.max(1, x.quantity + delta)) } : x)));
    return { ok: true, mensaje: '' };
  }
  quitar(i: number): void { this.lineas.update((l) => l.filter((_, k) => k !== i)); }
  abrirAgregar(): void { this.selector.set('agregar'); this.indiceCambio.set(null); this.busqueda.set(''); }
  abrirCambio(i: number): void { this.selector.set('cambiar'); this.indiceCambio.set(i); this.busqueda.set(''); }
  cerrarSelector(): void { this.selector.set(null); this.indiceCambio.set(null); this.busqueda.set(''); }

  /** Aplica el perfume elegido en el selector, al precio del canal del pedido. */
  elegir(p: Product): void {
    const unitPrice = this.precioDe(p) ?? 0;
    const i = this.indiceCambio();
    if (this.selector() === 'cambiar' && i !== null) {
      this.lineas.update((l) => l.map((x, k) => (k === i ? { ...x, productId: p.id, product: p, unitPrice } : x)));
      this.cerrarSelector();
    } else if (!this.lineas().some((l) => l.productId === p.id)) {
      this.lineas.update((l) => [...l, { productId: p.id, product: p, quantity: 1, unitPrice }]);
    }
  }

  guardar(): void {
    const o = this.pedido();
    if (!o || this.cargando()) return;
    if (this.vacio()) { this.error.set('El pedido debe tener al menos un producto.'); return; }
    this.error.set('');
    this.cargando.set(true);
    const cuerpo: OrderRequest = {
      clientName: o.clientName, clientPhone: this.celular().replace(/\s+/g, ''), existingOrderCode: this.codigo().trim().toUpperCase(),
      items: this.lineas().map((l) => ({ productId: l.productId, quantity: l.quantity, unitPricePen: l.unitPrice })),
    };
    this.api.editOrderByClient(cuerpo).subscribe({
      next: (r) => {
        const n = this.unidadesNuevas();
        this.mensaje.set(n > 0 && !this.esStock()
          ? `Pedido actualizado. Debes pagar S/ ${this.separacionExtra().toFixed(2)} adicional de adelanto por ${n === 1 ? 'la unidad nueva' : `las ${n} unidades nuevas`}. Tu pedido quedará pendiente hasta que verifiquemos ese adelanto.`
          : this.esStock() ? 'Pedido actualizado. El pago se coordina por WhatsApp.' : 'Pedido actualizado correctamente. No hay adelanto adicional.');
        this.pedido.set(r);
        this.paso.set('listo');
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(this.retirarNoDisponibles(e, e?.error?.message || 'Error al guardar los cambios.'));
        this.cargando.set(false);
      },
    });
  }

  /** Los agregados no disponibles se quitan; los que ya estaban vuelven a la cantidad que tenían. */
  private retirarNoDisponibles(e: unknown, mensaje: string): string {
    const ids = unavailableIdsFrom(e);
    if (!ids.length) return mensaje;
    const antes = new Map<number, number>();
    for (const it of this.pedido()?.items ?? []) {
      if (it.product?.id != null) antes.set(it.product.id, (antes.get(it.product.id) ?? 0) + (it.quantity || 0));
    }
    const r = applyUnavailableToEdit(this.lineas(), antes, ids);
    this.lineas.set(r.items);
    return editRemovalNotice(mensaje, r);
  }

  reiniciar(): void {
    this.paso.set('buscar'); this.codigo.set(''); this.celular.set(''); this.pedido.set(null);
    this.lineas.set([]); this.error.set(''); this.noExiste.set(false); this.mensaje.set(''); this.cerrarSelector();
  }
}
