import { Injectable, WritableSignal, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { timeout } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { CartService } from '../../services/cart.service';
import { Order, OrderRequest, Product } from '../../models/api.models';
import { SHALOM_AGENCIES, ShalomAgency } from '../../data/shalom-agencies';
import { distritoEscrito } from '../../data/distritos-lima';
import { removedItemsNotice, unavailableIdsFrom } from '../../shared/unavailable-items.util';
import { waLink } from '../../shared/whatsapp.util';
import { recordarAgencia } from './agencias';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { BolsaService } from './bolsa.service';
import { Borrador, BorradorPedidoService } from './borrador-pedido.service';
import { CatalogoService } from './catalogo.service';
import { anotarPaso } from './camino';
import { CondicionesService, QueSePaga, envioGratis } from './condiciones.service';
import { ContenidoService } from './contenido.service';
import { EnvioService, PROVINCIA, valido } from './envio.service';
import { MemoriaPedidoService } from './memoria-pedido.service';
import { PerfumesService } from './perfumes.service';
import { RegaloService } from './regalo.service';
import { Resultado } from './modelos';
import { MINIMO_ENCARGO, SEPARACION_POR_UNIDAD, SUGERIDO_REVENTA, marcaVisible, nombreVisible } from './perfumes';
import { eventoIniciarPedido, eventoPedidoCreado } from './eventos';
import { Renglon } from './cuenta-bolsa';
import {
  Intento, PedidoCompleto, PedidoGuardado, conPreciosDelServidor, datosRecordados, envioDelServidor, guardarPedido, intentoPara, marcarDudoso, mensajePedido, olvidarDatos, olvidarIntento, olvidarPedido,
  pedidoGuardado, recordarDatos,
} from './pedido-guardado';

export type FasePedido = 'bolsa' | 'datos' | 'listo';

/** El backend responde exactamente lo mismo. */
export const MENSAJE_CERRADO = 'El consolidado está cerrado. Espera la apertura del próximo.';
/** Pasado esto se ofrece salir por WhatsApp. El servidor puede tardar en despertar; reintentar no duplica. */
export const ESPERA_MS = 25_000;

/**
 * Un solo pedido, de belleza, perfumes o los dos: bolsa → datos → listo. Se registra en `POST /orders`, que devuelve el
 * código, y se coordina por WhatsApp. El precio de la belleza lo pone el servidor. Por página: `providers: [PedidoStore]`.
 */
@Injectable()
export class PedidoStore {
  private api = inject(ApiService);
  private datos = inject(PerfumesService);
  private catalogo = inject(CatalogoService);
  readonly cart = inject(CartService);
  private memoria = inject(MemoriaPedidoService);
  private belleza = inject(BolsaBellezaService);
  private bolsa = inject(BolsaService);
  private contenido = inject(ContenidoService);

  private envio = inject(EnvioService);
  private borrador = inject(BorradorPedidoService);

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
  readonly separacion = computed(() => (this.esStock() || this.soloBelleza() ? 0 : this.unidades() * SEPARACION_POR_UNIDAD));
  /** Encargo con el consolidado cerrado: no se puede enviar. El stock y los packs nunca se bloquean. */
  readonly bloqueado = computed(() => this.cart.catalogType() === 'CONSOLIDADO' && !this.datos.encargoAbierto());
  /** Los perfumes de la bolsa se pueden pedir ya. */
  private readonly vanPerfumes = computed(() => !this.cart.isEmpty() && !this.bloqueado() && this.llegaAlMinimo());
  /** Lo que se registra ahora es solo belleza: sin encargo, separación ni mínimo. */
  readonly soloBelleza = computed(() => !this.belleza.vacia() && !this.vanPerfumes());
  readonly puedeContinuar = computed(() => this.vanPerfumes() || this.soloBelleza());
  /** Por qué los perfumes se quedan en la bolsa mientras la belleza se pide; '' si no se queda nada. */
  readonly perfumesEsperan = computed(() => {
    const c = this.bolsa.cierre();
    return c?.soloBelleza ? c.falta : '';
  });
  /** Lo que se registra ahora. Totales sin envío. */
  readonly ahora = computed(() => {
    const belleza = this.belleza.total(), perfumes = this.vanPerfumes() ? this.cart.totalPen() : 0;
    return { belleza, perfumes, total: belleza + perfumes, unidades: this.belleza.unidades() + (this.vanPerfumes() ? this.cart.itemCount() : 0) };
  });
  /** Solo con separación: lo que queda por pagar después de ella. */
  readonly resto = computed(() => (this.separacion() ? this.ahora().total - this.separacion() : 0));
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
  /** '' = todavía no dijo a dónde va: no se da nada por elegido. */
  readonly entrega = signal<'LIMA' | 'SHALOM' | ''>('');
  /** Solo con entrega en Lima: el costo de inDrive depende de él. Viaja en `shippingAddress`. */
  readonly distrito = signal('');
  /** Recibe otra persona. Se cambia con `cambiarQuienRecibe()`, que vacía los datos de la anterior. */
  readonly recibeOtro = signal(false);
  /** Nombre y celular solo cuentan con `recibeOtro()`. El DNI es de quien recibe y no se guarda en el navegador. */
  readonly recibeNombre = signal('');
  readonly recibeDni = signal('');
  readonly recibeCelular = signal('');
  readonly sumarAPedido = signal(false);
  readonly codigoExistente = signal('');
  readonly departamento = signal('');
  readonly agencia = signal<ShalomAgency | null>(null);
  /** Lo recibe otra persona: viaja en el mensaje. */
  private regalo = inject(RegaloService);
  /** Lo que se registra ahora, según cómo se paga. */
  readonly quePaga = computed<QueSePaga>(() => (!this.vanPerfumes() || this.esStock() ? 'stock' : this.belleza.vacia() ? 'encargo' : 'mixto'));
  /**
   * Elegido en «¿Cómo quieres pagar?». En Lima lo primero es pagar al recibir: no cuesta más ni compromete a nada. Si es un
   * regalo, antes: a quien lo recibe no se le cobra.
   */
  readonly pagoElegido = linkedSignal<'recibir' | 'antes'>(() => (this.regalo.es() ? 'antes' : 'recibir'));
  /** Va a un distrito con tarifa y no es solo por encargo: es lo mismo que comprueba el servidor. */
  readonly puedePagarAlRecibir = computed(() => this.entrega() === 'LIMA' && this.quePaga() !== 'encargo' && this.envio.alRecibir(valido(this.distrito())));
  readonly pagaAlRecibir = computed(() => this.puedePagarAlRecibir() && this.pagoElegido() === 'recibir');
  private condiciones = inject(CondicionesService);
  /** El DNI se pide por WhatsApp al coordinar (siempre, o solo si es para otra persona): el servidor no lo exige. */
  readonly sinDni = computed(() => this.contenido.palanca('sinSalir') || (this.contenido.palanca('regalo') && this.recibeOtro()));
  /** Si se pide después, lo que se haya escrito antes de marcar el regalo es de otra persona: no va. */
  private dni = computed(() => (this.sinDni() ? '' : this.recibeDni().trim()));
  /** A provincia, con todo en stock: paga el envío al pedir y el resto cuando llega. */
  readonly conAdelanto = computed(() => this.entrega() === 'SHALOM' && this.quePaga() === 'stock' && this.condiciones.conAdelanto());
  /** Soles del empaque de regalo que pidió; 0 si no. */
  readonly empaque = this.regalo.monto;
  /** El envío de esta belleza lo paga la tienda. */
  readonly envioGratis = computed(() => this.entrega() === 'LIMA' && envioGratis(this.envio.costoDe(valido(this.distrito())), this.ahora().belleza));
  readonly agencias = computed(() => (this.departamento() ? SHALOM_AGENCIES.filter((a) => a.departamento === this.departamento()) : []));

  readonly enviando = signal(false);
  /** Algo por corregir: un dato, o lo que respondió el servidor (400). */
  readonly error = signal('');
  /** Sin respuesta útil (red, 5xx o tiempo agotado): ofrecer reintentar (`confirmar()`) o `enviarSinCodigo()`. */
  readonly sinRegistro = signal(false);
  /** Con `sinRegistro()`: el pedido pudo quedar registrado igual. */
  readonly pudoRegistrarse = signal(false);
  /** WhatsApp ya se abrió sin código: preguntar si envió el mensaje (`terminarSinCodigo()`). */
  readonly sinCodigoAbierto = signal(false);
  /** Si los perfumes iban en el pedido al pasar a datos. */
  private ibanPerfumes: boolean | null = null;

  /** Lo escrito, como se conserva durante la visita (`BorradorPedidoService`). */
  private readonly escrito = computed<Borrador>(() => ({
    nombre: this.nombre(), celular: this.celular(), entrega: this.entrega(), distrito: this.distrito(), departamento: this.departamento(), agencia: this.agencia()?.nombre ?? '',
    recibeOtro: this.recibeOtro(), recibeNombre: this.recibeNombre(), recibeCelular: this.recibeCelular(), recibeDni: this.recibeDni(),
    sumarAPedido: this.sumarAPedido(), codigoExistente: this.codigoExistente(), regalo: this.regalo.es(), empaque: this.regalo.empaque(), tarjeta: this.regalo.tarjeta(), pago: this.pagoElegido(),
    enDatos: this.fase() === 'datos', ibanPerfumes: !!this.ibanPerfumes,
  }));
  /** Lo último guardado, o con lo que se empezó: solo se guarda si cambia. */
  private sinCambios = '';

  /* ── Listo ── */
  readonly pedido = signal<PedidoGuardado | null>(null);
  readonly generando = signal<{ hechos: number; total: number } | null>(null);

  constructor() {
    const d = datosRecordados(), b = this.borrador.borrador();
    if (b) this.retomar(b);
    else if (d) {
      this.nombre.set(d.nombre); this.celular.set(d.celular); this.entrega.set(d.entrega === 'SHALOM' || d.distrito ? d.entrega : ''); this.departamento.set(d.departamento);
      this.agencia.set(d.agencia); this.distrito.set(d.distrito);
      const otro = !!d.recibeNombre && (d.recibeNombre !== d.nombre || d.recibeCelular !== d.celular);
      if (otro) { this.recibeOtro.set(true); this.recibeNombre.set(d.recibeNombre); this.recibeCelular.set(d.recibeCelular); }
    }
    // «¿A dónde te lo enviamos?» y «Tus datos» son la misma respuesta: lo que cambia en un lado pasa al otro.
    let antes = '';
    const rellenar = () => {
      const d = this.envio.destino(), borrado = !d && !!antes;
      antes = d;
      if (d === PROVINCIA) this.entrega.set('SHALOM');
      else if (d) { this.entrega.set('LIMA'); if (valido(this.distrito()) !== d) this.distrito.set(d); }
      else if (borrado && (this.entrega() === 'SHALOM' || valido(this.distrito()))) { this.entrega.set(''); this.distrito.set(''); }
    };
    rellenar();
    effect(() => { this.envio.destino(); untracked(rellenar); });
    effect(() => { const d = this.entrega() === 'SHALOM' ? PROVINCIA : valido(this.distrito()); untracked(() => this.envio.elegir(d)); });
    // «Es un regalo» y va por Shalom: lo recoge esa persona, con su nombre y su DNI. Lo puede desmarcar.
    effect(() => { if (this.regalo.es() && this.entrega() === 'SHALOM') untracked(() => this.cambiarQuienRecibe(true)); });
    const previo = pedidoGuardado(this.bolsa.unidades(), (slug) => this.contenido.producto(slug));
    if (previo) { this.pedido.set(previo); this.fase.set('listo'); }
    // Salió desde «Tus datos» y volvió con la misma bolsa: sigue ahí. Si los perfumes todavía no cargan, se espera.
    let volver = !previo && this.borrador.enDatos();
    const aDatos = () => {
      if (!volver) return;
      if (!this.borrador.enDatos() || this.fase() !== 'bolsa') { volver = false; return; }
      if (!this.puedeContinuar() || this.vanPerfumes() !== !!b?.ibanPerfumes) return;
      volver = false; this.ibanPerfumes = this.vanPerfumes(); this.fase.set('datos');
    };
    aDatos();
    if (volver) effect(() => { this.borrador.enDatos(); this.fase(); this.puedeContinuar(); this.vanPerfumes(); untracked(aDatos); });
    this.sinCambios = JSON.stringify(this.escrito());
    effect(() => {
      const x = this.escrito(), j = JSON.stringify(x);
      // Con el pedido registrado ya no hay nada que conservar. Mientras espera a los perfumes, no se olvida que estaba en datos.
      if (j !== this.sinCambios && this.fase() !== 'listo' && !volver) untracked(() => { this.sinCambios = j; this.borrador.guardar(x); });
    });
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

  /** Lo que escribió antes de salir de la página. */
  private retomar(b: Borrador): void {
    for (const k of ['nombre', 'celular', 'entrega', 'distrito', 'recibeOtro', 'recibeNombre', 'recibeCelular', 'recibeDni', 'sumarAPedido', 'codigoExistente', 'departamento'] as const) (this[k] as WritableSignal<unknown>).set(b[k]);
    this.agencia.set(b.agencia ? recordarAgencia(SHALOM_AGENCIES, b.agencia, b.departamento) : null);
    // Si marcó o quitó «Es un regalo» después, manda eso.
    if (b.regalo === this.regalo.es()) this.pagoElegido.set(b.pago);
  }
  private olvidarBorrador(): void { this.borrador.borrar(); this.sinCambios = JSON.stringify(this.escrito()); }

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

  /** Bolsa → datos, también con solo belleza. Devuelve false (y deja el motivo en `error`) si todavía no se puede. */
  continuar(): boolean {
    if (!this.puedeContinuar()) {
      if (this.bloqueado()) this.error.set(MENSAJE_CERRADO);
      return false;
    }
    this.avisoRetirados.set('');
    this.limpiarFallo();
    this.ibanPerfumes = this.vanPerfumes();
    eventoIniciarPedido(this.ahora().total, this.ahora().unidades);
    this.fase.set('datos');
    return true;
  }
  volverABolsa(): void { this.fase.set('bolsa'); this.limpiarFallo(); }
  private limpiarFallo(): void { this.error.set(''); this.sinRegistro.set(false); this.pudoRegistrarse.set(false); this.sinCodigoAbierto.set(false); }

  elegirDepartamento(d: string): void { this.departamento.set(d); this.agencia.set(null); }
  elegirAgencia(nombre: string): void { this.agencia.set(this.agencias().find((a) => a.nombre === nombre) ?? null); }

  /** El DNI, nombre y celular son de una persona: si cambia quién recibe, no pueden pasar a la otra. */
  cambiarQuienRecibe(otro: boolean): void {
    if (otro === this.recibeOtro()) return;
    this.recibeOtro.set(otro);
    for (const x of [this.recibeDni, this.recibeNombre, this.recibeCelular]) x.set('');
  }

  /** '' si todo está bien. */
  revisar(): string {
    if (!this.puedeContinuar()) return this.bloqueado() ? MENSAJE_CERRADO : 'Tu bolsa no tiene nada para pedir ahora.';
    if (!this.nombre().trim() || !this.celular().trim()) return 'Completa tu nombre y número de WhatsApp.';
    if (this.sumarAPedido() && !this.codigoExistente().trim()) return 'Ingresa el código de tu pedido anterior (ej. AS-0012).';
    if (!this.entrega() || (this.entrega() === 'LIMA' && !this.distrito().trim())) return 'Elige a dónde te lo enviamos.';
    if (this.entrega() === 'SHALOM') {
      // En el orden de la pantalla: el foco va al primero que falta.
      if (!this.agencia()) return 'Elige tu agencia Shalom, o toca «No veo mi agencia».';
      if (this.recibeOtro() && (!this.recibeNombre().trim() || !this.recibeCelular().trim())) return 'Escribe el nombre y el celular de quien recibe.';
      if (!this.sinDni() && !this.recibeDni().trim()) return this.recibeOtro() ? 'Escribe el DNI de quien recibe.' : 'Escribe tu DNI.';
    }
    return '';
  }
  private recibe() {
    return this.recibeOtro() ? { nombre: this.recibeNombre().trim(), celular: this.recibeCelular().trim() }
      : { nombre: this.nombre().trim(), celular: this.celular().trim() };
  }

  /** Cuerpo de POST /orders. Mismas claves que siempre; la belleza va sin precio, lo pone el servidor. */
  cuerpo(): OrderRequest {
    const shalom = this.entrega() === 'SHALOM', a = shalom ? this.agencia() : null, conPerfumes = this.vanPerfumes(), quien = this.recibe();
    const r: OrderRequest = {
      clientName: this.nombre().trim(), clientPhone: this.celular().trim(),
      channel: conPerfumes ? this.cart.catalogType() || 'CONSOLIDADO' : 'STOCK', deliveryMethod: this.entrega(),
      shippingName: shalom ? quien.nombre : '', shippingDni: shalom ? this.dni() : '', shippingPhone: shalom ? quien.celular : '',
      shippingAddress: a ? `Shalom ${[a.nombre, a.direccion].filter(Boolean).join(' - ')}`.slice(0, 255) : shalom ? '' : distritoEscrito(this.distrito()),
      shippingDepartment: a?.departamento ?? '', shippingAgency: a?.nombre ?? '',
      items: conPerfumes ? this.cart.getOrderItems() : [], promotions: conPerfumes ? this.cart.getPromoLines() : [],
    };
    if (!this.belleza.vacia()) r.beautyItems = this.belleza.renglones().map((x) => ({ slug: x.producto.slug, quantity: x.cantidad }));
    // Solo se dice cuando hubo de dónde elegir: a provincia siempre es antes.
    if (this.puedePagarAlRecibir()) r.payOnDelivery = this.pagaAlRecibir();
    if (this.sumarAPedido() && this.codigoExistente().trim()) r.existingOrderCode = this.codigoExistente().trim().toUpperCase();
    return r;
  }

  /** La foto de la lista de reventa: el recorte propio si existe; si no, la remota. */
  private fotoReventa(p: Product): string | null {
    const src = this.catalogo.desdePerfume(p).imagen.src;
    return src.startsWith('contenido/img/perfumes/') ? new URL(src, document.baseURI).href : p.imageUrl;
  }

  /** Con precio fijo, el pedido lleva el monto de su envío. No si es gratis o se suma a otro: el de ese se sabe cuando responde el servidor. */
  private envioFijo(): Pick<PedidoGuardado, 'envio'> {
    const c = this.envio.costoDe(this.entrega() === 'SHALOM' ? PROVINCIA : valido(this.distrito()));
    return c?.clase && !this.envioGratis() && !this.sumarAPedido() ? { envio: { monto: c.desde, ...(c.clase === 'desde' ? { desde: true } : {}) } } : {};
  }

  /** Copia fija de lo que se va a pedir, con los precios que muestra la bolsa. */
  private foto(): PedidoGuardado {
    const conPerfumes = this.vanPerfumes(), items = conPerfumes ? this.cart.cartItems() : [], quien = this.recibe(), shalom = this.entrega() === 'SHALOM';
    return {
      codigo: '', sumado: this.sumarAPedido(), canal: conPerfumes ? this.cart.catalogType() || 'CONSOLIDADO' : null,
      totalPedido: this.ahora().total, totalEnviado: this.ahora().perfumes, separacion: this.separacion(), resto: this.resto(),
      belleza: this.belleza.vacia() ? null : this.belleza.cuenta(),
      lineas: [
        ...items.map((i) => ({
          nombre: `${i.product.brand} ${i.product.name} ${i.product.ml ? i.product.ml + 'ml' : ''}`.trim(),
          cantidad: i.quantity, subtotal: i.unitPricePen * i.quantity,
        })),
        ...(conPerfumes ? this.cart.promoItems() : []).map((p) => ({ nombre: `PROMO ${p.promo.name}`, cantidad: p.quantity, subtotal: p.promo.pricePen * p.quantity })),
      ],
      reventa: items.map((i) => ({
        brand: marcaVisible(i.product.brand), name: nombreVisible(i.product.name), ml: i.product.ml, imageUrl: this.fotoReventa(i.product), unitPen: i.unitPricePen,
      })),
      cliente: { nombre: this.nombre().trim(), celular: this.celular().trim() },
      entrega: { tipo: this.entrega() || 'LIMA', nombre: shalom ? quien.nombre : '', telefono: shalom ? quien.celular : '',
        destino: shalom ? [this.agencia()?.departamento, this.agencia()?.nombre].filter(Boolean).join(' - ') : distritoEscrito(this.distrito()) },
      cambioPrecio: false, cambioDatos: false, intentoPrevio: false, alRecibir: this.pagaAlRecibir(), envioGratis: this.envioGratis(), regalo: this.regalo.es(), ...this.envioFijo(),
      ...(shalom && this.sinDni() ? { dniDespues: true } : {}), ...(this.conAdelanto() ? { adelanto: true } : {}), ...(this.empaque() ? { empaque: { monto: this.empaque(), tarjeta: this.regalo.tarjeta().trim() } } : {}),
    };
  }

  /** Registra el pedido. Reintentar lo mismo usa la misma clave: el servidor devuelve ese pedido, no crea otro. */
  confirmar(): void {
    if (this.enviando() || this.fase() === 'listo') return;
    const falta = this.revisar();
    if (falta) { this.error.set(falta); return; }
    const van = this.vanPerfumes();
    if (this.ibanPerfumes !== null && this.ibanPerfumes !== van) {
      // Cambió mientras llenaba sus datos (cerró el encargo, o recién cargaron): que lo sepa antes de registrar otra cosa.
      this.ibanPerfumes = van;
      this.error.set(van ? 'Ya están los perfumes de tu bolsa. Revisa el total y vuelve a tocar «Confirmar pedido».'
        : `${this.perfumesEsperan() || MENSAJE_CERRADO} Tus perfumes se quedan en la bolsa. Para pedir solo la belleza, vuelve a tocar «Confirmar pedido».`);
      return;
    }
    const cuerpo = this.cuerpo(), foto = this.foto();
    const intento = intentoPara(JSON.stringify([
      cuerpo.channel, cuerpo.existingOrderCode ?? '', cuerpo.items.map((i) => [i.productId, i.quantity]), cuerpo.promotions, cuerpo.beautyItems,
    ]));
    recordarDatos({
      nombre: foto.cliente.nombre, celular: foto.cliente.celular, entrega: foto.entrega.tipo, departamento: this.departamento(), agencia: this.agencia(),
      recibeNombre: this.recibeNombre().trim(), recibeCelular: this.recibeCelular().trim(), distrito: distritoEscrito(this.distrito()),
    });
    this.limpiarFallo();
    this.enviando.set(true);
    this.api.createOrder({ ...cuerpo, requestKey: intento.clave }).pipe(timeout(ESPERA_MS)).subscribe({
      next: (o) => { this.enviando.set(false); this.registrado(o, foto, intento); },
      error: (e) => { this.enviando.set(false); this.fallo(e, intento); },
    });
  }

  /** El pedido entero después de sumarle algo. `falta`: belleza que un servidor viejo no contó. */
  private completo(o: Order, foto: PedidoGuardado, falta: number): PedidoCompleto {
    const total = o.totalPen + falta, belleza = (o.beautyItems ?? []).reduce((s, x) => s + x.subtotalPen, falta), encargo = (o.channel ?? foto.canal) === 'CONSOLIDADO';
    const separacion = encargo ? o.depositAmountPen ?? o.totalPen - o.remainingPen : 0;
    const enPack = (id: number | null) => Math.max(1, this.datos.promociones().find((x) => x.id === id)?.items.length ?? 1);
    return {
      total, belleza, separacion, encargo: encargo && (separacion > 0 || !!o.items?.length),
      unidades: [...(o.items ?? []), ...(o.beautyItems ?? [])].reduce((s, x) => s + x.quantity, 0) + (o.promos ?? []).reduce((s, x) => s + x.quantity * enPack(x.promotionId), 0),
    };
  }
  /** El envío del pedido registrado: el del servidor o, si no lo manda, el de su destino con todo lo que lleva. */
  private envioDe(o: Order, foto: PedidoGuardado, completo?: PedidoCompleto): Pick<PedidoGuardado, 'envio'> {
    const suyo = envioDelServidor(o);
    if (o.freeShipping ?? foto.envioGratis) return { envio: undefined };
    if (suyo) return { envio: { monto: suyo } };
    if (!completo) return { envio: foto.envio };
    const c = this.envio.costoDe(foto.entrega.tipo === 'SHALOM' ? PROVINCIA : valido(foto.entrega.destino), completo.unidades);
    return { envio: c?.clase ? { monto: c.desde, ...(c.clase === 'desde' ? { desde: true } : {}) } : undefined };
  }

  private registrado(o: Order, foto: PedidoGuardado, intento: Intento): void {
    const belleza = foto.belleza && conPreciosDelServidor(foto.belleza, o.beautyItems);
    // Un servidor que todavía no conoce la belleza responde solo con el total de los perfumes.
    const bellezaCobrada = foto.belleza && o.beautyItems?.length ? belleza!.total : 0;
    const cobrado = o.totalPen - bellezaCobrada, distinto = !foto.sumado && Math.abs(cobrado - foto.totalEnviado) > 0.005;
    const completo = foto.sumado ? this.completo(o, foto, (belleza?.total ?? 0) - bellezaCobrada) : undefined;
    const p: PedidoGuardado = {
      ...foto, completo, belleza, codigo: o.orderCode, totalPedido: o.totalPen, totalEnviado: distinto ? cobrado : foto.totalEnviado,
      // Al sumar, el servidor conserva cómo se pagaba si ahora no se dijo.
      alRecibir: foto.sumado ? o.payOnDelivery ?? foto.alRecibir : foto.alRecibir,
      resto: completo ? (completo.encargo ? completo.total - completo.separacion : 0) : foto.canal === 'CONSOLIDADO' ? o.remainingPen + (belleza?.total ?? 0) - bellezaCobrada : 0,
      cambioPrecio: distinto || (!foto.sumado && !!belleza && Math.abs(belleza.total - foto.belleza!.total) > 0.005),
      // Un intento anterior sin respuesta pudo quedar con la otra forma de pago: el mensaje lleva la de ahora.
      cambioDatos: intento.dudoso && (!!o.detailsChanged || (o.payOnDelivery !== undefined && o.payOnDelivery !== foto.alRecibir)),
      envioGratis: o.freeShipping ?? foto.envioGratis, ...this.envioDe(o, foto, completo),
      intentoPrevio: intento.previo,
    };
    this.vaciarPedido(p);
    guardarPedido(p, this.bolsa.unidades());
    this.pedido.set(p);
    // Al sumar a un pedido, la venta es solo lo agregado: el resto ya se contó.
    eventoPedidoCreado(foto.sumado ? foto.totalEnviado + (belleza?.total ?? 0) : o.totalPen);
    this.sumarAPedido.set(false); this.codigoExistente.set(''); this.regalo.terminar();
    this.fase.set('listo');
    this.olvidarBorrador();
  }

  /** Saca de la bolsa lo que ya se pidió. Los perfumes que no iban se quedan. */
  private vaciarPedido(p: PedidoGuardado): void {
    if (p.belleza) this.belleza.registrado(p.codigo, p.belleza.renglones.map((r): Renglon => [r.producto.slug, r.cantidad]));
    if (p.canal) this.cart.clear();
    olvidarIntento();
  }

  private fallo(e: unknown, intento: Intento): void {
    const { status, error } = e as { status?: number; error?: { message?: string } };
    if (status && status >= 400 && status < 500 && status !== 408) {
      const mensaje = error?.message || 'No pudimos registrar tu pedido. Revisa tus datos e inténtalo otra vez.';
      if (!this.retirarNoDisponibles(e, mensaje)) this.error.set(mensaje);
      return;
    }
    // 500 y 503 los responde el servidor cuando NO guardó nada; con lo demás no se sabe.
    const pudo = status !== 500 && status !== 503;
    if (pudo) marcarDudoso(intento);
    this.pudoRegistrarse.set(pudo || intento.dudoso);
    this.sinRegistro.set(true);
  }

  /** WhatsApp con todo el pedido, sin código. No vacía nada: la persona puede volver sin haberlo enviado. */
  enviarSinCodigo(): void {
    if (this.enviando() || !this.sinRegistro()) return;
    anotarPaso('whatsapp');
    window.open(waLink(mensajePedido({ ...this.foto(), codigo: this.sumarAPedido() ? this.codigoExistente().trim().toUpperCase() : '' }, this.dni(), this.pudoRegistrarse() ? 'pudo-registrarse' : 'no-registrado')), '_blank');
    this.sinCodigoAbierto.set(true);
  }
  /** «Sí, ya lo envié»: el pedido queda en manos de WhatsApp y la bolsa se vacía. */
  terminarSinCodigo(): void {
    if (!this.sinCodigoAbierto()) return;
    this.vaciarPedido(this.foto());
    this.volverABolsa();
    this.recibeDni.set(''); this.sumarAPedido.set(false); this.codigoExistente.set('');
    this.olvidarBorrador();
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
    return p ? mensajePedido(p, this.dni()) : '';
  }
  /** Un solo mensaje, con el código. Se puede abrir las veces que haga falta. */
  enviarWhatsApp(): void {
    if (!this.pedido()) return;
    anotarPaso('whatsapp');
    window.open(waLink(this.mensajeWhatsApp()), '_blank');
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
  terminar(): void { olvidarPedido(); this.pedido.set(null); this.recibeDni.set(''); this.fase.set('bolsa'); this.olvidarBorrador(); }

  /** Borra de este navegador lo que se recuerda del cliente. */
  olvidarDatos(): void {
    olvidarDatos();
    for (const x of [this.nombre, this.celular, this.recibeNombre, this.recibeDni, this.recibeCelular, this.departamento, this.distrito]) x.set('');
    this.entrega.set(''); this.agencia.set(null); this.recibeOtro.set(false); this.envio.elegir('');
    this.olvidarBorrador();
  }
}
