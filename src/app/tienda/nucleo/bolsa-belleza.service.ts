import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { openWhatsApp, waLink } from '../../shared/whatsapp.util';
import { alCambiarEnOtraPestana, borrarGuardado, guardar, leerGuardado } from './almacen';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { MAX_UNIDADES, Renglon, TRAMOS, calcularBolsa, mensajeBolsa, precioEn, renglonesDeCajas, sanearRenglones, tramoDe } from './cuenta-bolsa';
import { eventoAgregar, eventoIniciarPedido } from './eventos';
import { Avance, CuentaBolsa, DatosCliente, FilaEscala, ProductoBelleza, Resultado, UltimoPedido } from './modelos';
import { plural, soles } from './texto';

export const CLAVE_BOLSA = 'nurevia_bolsa_v1';
export const CLAVE_ENVIO = 'nurevia_ultimo_pedido_v1';
/** Versión anterior, por cajas: se lee una vez, se pasa a renglones y se borra. */
export const CLAVE_CAJAS = 'nurevia_cajas_v1';

interface Envio { fecha: number; renglones: Renglon[]; /** Código con el que quedó registrado; falta si salió solo por WhatsApp. */ codigo?: string }
interface Envios { /** WhatsApp ya se abrió, falta saber si lo envió. */ abierto: Envio | null; ultimo: Envio | null }

/**
 * Bolsa de belleza: renglones de producto y cantidad, desde 1 unidad. Se guarda en el navegador; `PedidoStore` la
 * registra con el resto del pedido. Las páginas la usan desde `BolsaService` (`bolsa.agregar(v)`, `bolsa.belleza.total()`…).
 */
@Injectable({ providedIn: 'root' })
export class BolsaBellezaService {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);

  private readonly guardados = signal<Renglon[]>([]);
  private readonly envios = signal<Envios>({ abierto: null, ultimo: null });

  private readonly enVenta = computed(() => new Map(this.catalogo.paraBolsa().map((v) => [v.belleza!.slug, v.belleza!])));
  private readonly buscar = (slug: string): ProductoBelleza | null => this.enVenta().get(slug) ?? null;
  /** El cálculo completo, por si se necesita una copia fija (ver PedidoStore). */
  readonly cuenta = computed<CuentaBolsa>(() => calcularBolsa(this.guardados(), this.buscar));

  readonly renglones = computed(() => this.cuenta().renglones);
  readonly unidades = computed(() => this.cuenta().unidades);
  readonly vacia = computed(() => this.unidades() === 0);
  /** Precio que rige hoy para todas las unidades: el de 1, el de 6 o el de 12. */
  readonly tramo = computed(() => this.cuenta().tramo);
  readonly total = computed(() => this.cuenta().total);
  readonly sinRebaja = computed(() => this.cuenta().sinRebaja);
  readonly ahorro = computed(() => this.cuenta().ahorro);
  readonly fraseAhorro = computed(() => (this.ahorro() > 0 ? this.contenido.t('bolsa_ahorro', 'Ahorras {monto}', { monto: soles(this.ahorro()) }) : ''));
  /** Solo con 4, 5, 10 y 11 unidades: qué pasa si suma las que faltan, con los dos totales reales. */
  readonly avance = computed<(Avance & { titulo: string; detalle: string }) | null>(() => {
    const a = this.cuenta().avance;
    if (!a) return null;
    const valores = {
      n: a.faltan, meta: a.meta, hoy: soles(a.hoy.total), a: a.hoy.unidades, con: soles(a.con.total), b: a.con.unidades,
      producto: a.referencia.nombreCorto,
    };
    return {
      ...a,
      titulo: this.contenido.t('avance_titulo', 'Con {n} más, todo baja al precio de {meta}.', valores),
      detalle: this.contenido.t('avance_detalle', 'Hoy pagas {hoy} por {a}. Con {n} más de {producto} pagarías {con} por {b}.', valores),
    };
  });
  /** Algo guardado ya no se vende, o su precio ahora se consulta. Se quita solo y se dice aquí. */
  readonly avisoRetirados = signal('');

  /** WhatsApp ya se abrió con ESTA bolsa: preguntar si envió el mensaje. Si cambia algo, deja de valer. */
  readonly porConfirmar = computed(() => {
    const a = this.envios().abierto;
    return !!a && !this.vacia() && firma(a.renglones) === firma(this.guardados());
  });
  /** Último pedido enviado. Si se abrió WhatsApp y no se sabe si lo envió, es ese, con `confirmado: false`. */
  readonly ultimo = computed<UltimoPedido | null>(() => {
    const { abierto, ultimo } = this.envios(), u = abierto ?? ultimo;
    if (!u) return null;
    const { renglones, unidades, total } = calcularBolsa(u.renglones, this.buscar);
    return { fecha: new Date(u.fecha), confirmado: !abierto, codigo: u.codigo ?? '', renglones, unidades, total, faltan: u.renglones.length - renglones.length };
  });

  constructor() {
    this.migrar();
    this.leer();
    alCambiarEnOtraPestana(CLAVE_BOLSA, () => this.leer());
    alCambiarEnOtraPestana(CLAVE_ENVIO, () => this.leer());
    // Solo con el catálogo publicado ya leído: la copia compilada puede no conocer un producto nuevo.
    effect(() => {
      if (this.contenido.estado() !== 'listo') return;
      const hay = this.enVenta(), fuera = this.guardados().filter(([s]) => !hay.has(s)).map(([s]) => s);
      if (hay.size && fuera.length) untracked(() => this.retirar(fuera));
    });
  }

  cantidadDe(slug: string): number { return this.guardados().find(([s]) => s === slug)?.[1] ?? 0; }

  /** Las tres filas de la ficha. `sumar`: lo que marca el «− 1 +» y todavía no se agregó. */
  escala(p: ProductoBelleza, sumar = 0): FilaEscala[] {
    if (p.venta !== 'directa') return [];
    const vigente = tramoDe(this.unidades() + Math.max(0, sumar));
    return TRAMOS.map((desde) => ({
      desde, etiqueta: this.contenido.t(`precio_desde_${desde}`, desde === 1 ? 'llevando de 1 a 5' : `c/u desde ${desde} surtidas`),
      precio: precioEn(p, desde), texto: soles(precioEn(p, desde)), vigente: desde === vigente,
    }));
  }

  agregar(slug: string, cantidad = 1): Resultado {
    const n = Number.isFinite(cantidad) ? Math.max(1, Math.floor(cantidad)) : 1;
    return this.fijar(slug, this.cantidadDe(slug) + n);
  }
  /** Una unidad de cada uno (ej. «Agregar todos» en favoritos). */
  agregarVarios(slugs: string[]): Resultado {
    const puestos = slugs.filter((s) => this.agregar(s).ok).length;
    return puestos === slugs.length
      ? { ok: true, mensaje: `${plural(puestos, 'producto agregado', 'productos agregados')} a tu bolsa.` }
      : { ok: false, motivo: 'no-cabe', mensaje: `Agregamos ${puestos} de ${slugs.length} a tu bolsa.` };
  }

  /** Deja exactamente esa cantidad; 0 lo quita. Si no se puede, no cambia nada y dice por qué. */
  fijar(slug: string, cantidad: number): Resultado {
    if (!Number.isFinite(cantidad)) return { ok: false, motivo: 'no-disponible', mensaje: 'Escribe una cantidad.' };
    const n = Math.max(0, Math.floor(cantidad)), antes = this.cantidadDe(slug);
    const p = this.buscar(slug);
    if (n > antes) {
      if (!p) return this.rechazo(slug);
      if (this.unidades() - antes + n > MAX_UNIDADES) {
        return { ok: false, motivo: 'tope', mensaje: `Por aquí puedes pedir hasta ${MAX_UNIDADES} unidades. Si necesitas más, escríbenos por WhatsApp.` };
      }
    }
    if (n === antes) return { ok: true, mensaje: '' };
    const tramoAntes = this.tramo();
    this.poner(antes ? this.guardados().flatMap((r): Renglon[] => (r[0] !== slug ? [r] : n ? [[slug, n]] : [])) : [...this.guardados(), [slug, n]]);
    const tramo = this.tramo();
    if (n < antes) {
      return { ok: true, mensaje: tramo < tramoAntes && !this.vacia() ? `Con menos de ${tramoAntes} vuelve el precio ${tramo === 1 ? 'de 1 a 5' : `de ${tramo}`}.` : n ? '' : 'Quitado de tu bolsa.' };
    }
    eventoAgregar({ id: slug, nombre: `${p!.marca} - ${p!.nombre}`, precio: precioEn(p!, tramo) }, n - antes);
    return { ok: true, mensaje: `Agregaste ${p!.nombreCorto}.${tramo > tramoAntes ? ` Todo tu pedido bajó al precio de ${tramo}.` : ''}` };
  }

  quitar(slug: string): void { this.fijar(slug, 0); }
  vaciar(): void { this.poner([]); }

  /** Suma las unidades que faltan para el siguiente precio, del producto con el que se hizo la cuenta. */
  agregarAvance(): Resultado {
    const a = this.avance();
    return a ? this.agregar(a.referencia.slug, a.faltan) : { ok: false, motivo: 'no-disponible', mensaje: '' };
  }

  /* ── Pedido ── */

  mensajeWhatsApp(datos: DatosCliente = {}): string { return mensajeBolsa(this.cuenta(), datos); }

  /**
   * Abre WhatsApp con el pedido escrito. NO vacía la bolsa: la persona puede volver sin haber enviado el mensaje.
   * Llamar directo desde el clic (si no, el navegador bloquea la ventana).
   */
  pedirPorWhatsApp(datos: DatosCliente = {}): Resultado {
    if (this.vacia()) return { ok: false, motivo: 'vacia', mensaje: 'Tu bolsa está vacía.' };
    eventoIniciarPedido(this.total(), this.unidades());
    openWhatsApp(this.mensajeWhatsApp(datos), { content_type: 'product', content_name: 'Pedido de belleza', value: this.total(), currency: 'PEN' });
    this.anotarEnvio();
    return { ok: true, mensaje: 'Abrimos WhatsApp con tu pedido. Envía el mensaje para confirmarlo.' };
  }
  /** WhatsApp se abrió con esta bolsa. Con `codigo` si fue en el mensaje del pedido de perfumes (lo llama PedidoStore). */
  anotarEnvio(codigo = '', renglones: Renglon[] = this.guardados()): void {
    this.anotar({ ...this.envios(), abierto: { fecha: Date.now(), renglones, ...(codigo ? { codigo } : {}) } });
  }
  /** «Sí, ya lo envié»: queda como último pedido y la bolsa se vacía. */
  confirmarEnvio(): void {
    const { abierto } = this.envios();
    if (!abierto || !this.porConfirmar()) return;
    this.anotar({ abierto: null, ultimo: abierto });
    this.vaciar();
  }
  /** El pedido salió: queda como último (con su código, si se registró) y la bolsa se vacía. */
  registrado(codigo: string, renglones: Renglon[]): void {
    this.anotar({ abierto: null, ultimo: { fecha: Date.now(), renglones, ...(codigo ? { codigo } : {}) } });
    this.vaciar();
  }
  /** «Todavía no». */
  descartarEnvio(): void { this.anotar({ ...this.envios(), abierto: null }); }

  /** «Preguntar por WhatsApp» en Mi pedido: el mensaje ya dice qué pedido es. '' si no hay ninguno. */
  enlaceUltimo(): string {
    const u = this.ultimo();
    if (!u) return '';
    const fecha = `${u.fecha.getDate()}/${u.fecha.getMonth() + 1}`;
    return waLink([`Hola, Nurevia. Tengo una consulta sobre mi pedido ${u.codigo || 'de belleza'} del ${fecha}.`,
      ...(u.renglones.length ? ['', ...u.renglones.map((r) => `- ${r.cantidad} x ${r.producto.marca} ${r.producto.nombreCorto}`)] : [])].join('\n'));
  }

  /** Deja en la bolsa al menos lo del último pedido, con los precios de hoy. Repetir el toque no duplica nada. */
  repetirUltimo(): Resultado {
    const u = this.ultimo();
    if (!u?.renglones.length) return { ok: false, motivo: 'no-disponible', mensaje: 'Lo de tu último pedido ya no está a la venta.' };
    let falto = u.faltan;
    for (const r of u.renglones) if (!this.fijar(r.producto.slug, Math.max(r.cantidad, this.cantidadDe(r.producto.slug))).ok) falto++;
    return falto
      ? { ok: true, mensaje: `Tu último pedido está en la bolsa, menos ${plural(falto, 'producto', 'productos')} que hoy no se ${falto === 1 ? 'puede' : 'pueden'} agregar.` }
      : { ok: true, mensaje: 'Tu último pedido está en la bolsa, con los precios de hoy.' };
  }

  /* ── Guardado ── */

  private rechazo(slug: string): Resultado {
    return this.contenido.producto(slug)?.venta === 'consultar'
      ? { ok: false, motivo: 'consultar', mensaje: 'El precio de este producto se consulta por WhatsApp.' }
      : { ok: false, motivo: 'no-disponible', mensaje: 'Este producto no está disponible.' };
  }

  private poner(r: Renglon[]): void { this.guardados.set(r); guardar(CLAVE_BOLSA, { renglones: r }); }
  private anotar(e: Envios): void { this.envios.set(e); guardar(CLAVE_ENVIO, e); }

  private retirar(slugs: string[]): void {
    const consultar = slugs.map((s) => this.contenido.producto(s)).filter((p) => p?.venta === 'consultar').map((p) => p!.nombreCorto);
    const otros = slugs.length - consultar.length;
    this.poner(this.guardados().filter(([s]) => !slugs.includes(s)));
    this.avisoRetirados.set([
      otros ? `Quitamos ${plural(otros, 'producto que ya no está disponible', 'productos que ya no están disponibles')}.` : '',
      ...consultar.map((n) => `${n} se quitó de tu bolsa: su precio se consulta por WhatsApp.`),
    ].filter(Boolean).join(' '));
  }

  private migrar(): void {
    const viejos = renglonesDeCajas(leerGuardado(CLAVE_CAJAS));
    borrarGuardado(CLAVE_CAJAS);
    if (viejos.length) guardar(CLAVE_BOLSA, { renglones: sanearRenglones([...leerRenglones(leerGuardado(CLAVE_BOLSA)), ...viejos]) });
  }

  private leer(): void {
    this.guardados.set(leerRenglones(leerGuardado(CLAVE_BOLSA)));
    const e = leerGuardado(CLAVE_ENVIO) as Partial<Record<keyof Envios, unknown>> | null;
    this.envios.set({ abierto: leerEnvio(e?.abierto), ultimo: leerEnvio(e?.ultimo) });
  }
}

const firma = (r: Renglon[]): string => r.map((x) => x.join('×')).sort().join('|');
const leerRenglones = (v: unknown): Renglon[] => sanearRenglones((v as { renglones?: unknown } | null)?.renglones);
function leerEnvio(v: unknown): Envio | null {
  const e = v as Partial<Envio> | null, renglones = leerRenglones(v);
  return renglones.length && typeof e?.fecha === 'number' && e.fecha > 0 && e.fecha < 4e12 ? { fecha: e.fecha, renglones, ...(typeof e.codigo === 'string' && /^[A-Z0-9-]{1,20}$/i.test(e.codigo) ? { codigo: e.codigo } : {}) } : null;
}
