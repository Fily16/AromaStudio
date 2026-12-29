import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { openWhatsApp } from '../../shared/whatsapp.util';
import { CajaGuardada, CajaVista, DatosCliente, LineaCaja, ProductoBelleza, Resultado, TamanoCaja } from './modelos';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { eventoAgregar, eventoIniciarPedido } from './eventos';
import { plural, soles } from './texto';

const CLAVE = 'nurevia_cajas_v1';
export const TAMANOS: TamanoCaja[] = [6, 12];
/** Tope sano para que el mensaje de WhatsApp siga siendo legible. */
export const MAX_CAJAS = 10;

const r2 = (n: number): number => Math.round(n * 100) / 100;
const precioEn = (p: ProductoBelleza, t: TamanoCaja): number => (t === 12 ? p.precios.caja12 : p.precios.caja6);

/**
 * Cálculo puro de una caja: agrupa repetidos, suma y ahorro real contra el precio de la caja de 6.
 * Regla única de precio: el de 12 se gana al completar las 12; antes se cuenta el de 6.
 */
export function verCaja(c: CajaGuardada, producto: (slug: string) => ProductoBelleza | null, nombre = 'Caja'): CajaVista {
  const espacios = c.espacios.map((s) => (s ? producto(s) : null));
  const llenos = espacios.filter(Boolean).length;
  const tarifa: TamanoCaja = c.tamano === 12 && llenos === 12 ? 12 : 6;
  const lineas: LineaCaja[] = [];
  let ahorro = 0, ahorroPosible = 0;
  for (const p of espacios) {
    if (!p) continue;
    const precioUnidad = precioEn(p, tarifa);
    const l = lineas.find((x) => x.producto.slug === p.slug);
    if (l) { l.cantidad++; l.subtotal += precioUnidad; } else lineas.push({ producto: p, cantidad: 1, precioUnidad, subtotal: precioUnidad });
    const dif = p.precios.caja6 - p.precios.caja12;
    if (tarifa === 12) ahorro += dif; else ahorroPosible += dif;
  }
  const total = lineas.reduce((s, l) => s + l.subtotal, 0);
  return {
    id: c.id, nombre, tamano: c.tamano, espacios, lineas, llenos, faltan: c.tamano - llenos,
    completa: llenos === c.tamano, vacia: llenos === 0, tarifa, total,
    precioPromedio: llenos ? r2(total / llenos) : null, ahorro, ahorroPosible,
    promedioCon12: ahorroPosible > 0 ? r2((total - ahorroPosible) / llenos) : null,
  };
}

/** Mensaje completo y legible. Las cajas vacías no se mencionan; las incompletas se dicen tal cual. */
export function mensajeCajas(cajas: CajaVista[], datos: DatosCliente = {}): string {
  const con = cajas.filter((c) => !c.vacia);
  // Sin saltos ni asteriscos: el nombre no puede romper el formato del mensaje.
  const limpio = (t?: string) => (t ?? '').replace(/[*_~`\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const nombre = limpio(datos.nombre), ciudad = limpio(datos.ciudad);
  const saludo = `Hola, Nurevia.${nombre ? ` Soy ${nombre}${ciudad ? `, de ${ciudad}` : ''}.` : ciudad ? ` Escribo desde ${ciudad}.` : ''}`;
  const out = [`${saludo} Quiero pedir ${con.length === 1 ? 'esta caja' : `estas ${con.length} cajas`}:`];
  con.forEach((c, i) => {
    out.push('', `*${con.length > 1 ? `Caja ${i + 1}: ` : ''}Caja de ${c.tamano}*${c.completa ? '' : ` (${c.llenos} de ${c.tamano}, me ${c.faltan === 1 ? 'falta' : 'faltan'} ${c.faltan}${c.tamano === 12 ? '; precio de caja de 6 hasta completarla' : ''})`}`);
    for (const l of c.lineas) {
      const p = l.producto;
      out.push(`- ${l.cantidad} x ${p.marca} ${p.nombreCorto}${p.tamano ? ` (${p.tamano})` : ''}: ${soles(l.precioUnidad)} c/u = ${soles(l.subtotal)}`);
    }
    if (con.length > 1) out.push(`Total de esta caja: ${soles(c.total)}`);
  });
  const unidades = con.reduce((s, c) => s + c.llenos, 0);
  out.push('', `*Total: ${soles(con.reduce((s, c) => s + c.total, 0))}* (${plural(unidades, 'unidad', 'unidades')})`);
  out.push('', '¿Me confirman disponibilidad, pago y entrega?');
  return out.join('\n');
}

/**
 * Cajas de belleza de 6 o 12, surtibles. Se guardan en el navegador y se piden por WhatsApp:
 * nunca pasan por el backend. Siempre hay una caja «activa», que es donde se agrega.
 */
@Injectable({ providedIn: 'root' })
export class CajaService {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);

  private readonly guardadas = signal<CajaGuardada[]>([nueva(6)]);
  private readonly activaId = signal('');

  private readonly disponibles = computed(() => new Map(this.catalogo.paraCaja().map((v) => [v.belleza!.slug, v.belleza!])));
  private readonly buscarProducto = (slug: string) => this.disponibles().get(slug) ?? null;

  readonly cajas = computed<CajaVista[]>(() =>
    this.guardadas().map((c, i) => verCaja(c, this.buscarProducto, `Caja ${i + 1}`)));
  readonly activa = computed<CajaVista>(() => this.cajas().find((c) => c.id === this.activaId()) ?? this.cajas()[0]);

  /* Atajos de la caja activa */
  readonly tamano = computed(() => this.activa().tamano);
  readonly espacios = computed(() => this.activa().espacios);
  readonly llenos = computed(() => this.activa().llenos);
  readonly faltan = computed(() => this.activa().faltan);
  readonly completa = computed(() => this.activa().completa);
  readonly total = computed(() => this.activa().total);
  readonly ahorro = computed(() => this.activa().ahorro);
  /** `frasePrecio()` de la caja activa. */
  readonly frase = computed(() => this.frasePrecio(this.activa()));

  /* Todas las cajas */
  readonly conProductos = computed(() => this.cajas().filter((c) => !c.vacia));
  readonly unidades = computed(() => this.cajas().reduce((s, c) => s + c.llenos, 0));
  readonly totalPedido = computed(() => this.cajas().reduce((s, c) => s + c.total, 0));
  readonly ahorroPedido = computed(() => this.cajas().reduce((s, c) => s + c.ahorro, 0));
  /** Solo se pide con todas las cajas usadas completas: el precio publicado es por caja completa. */
  readonly puedePedir = computed(() => this.conProductos().length > 0 && this.conProductos().every((c) => c.completa));
  /** Qué falta para pedir, listo para mostrar ('' si ya se puede). */
  readonly pendiente = computed(() => {
    if (this.puedePedir()) return '';
    const inc = this.conProductos().filter((c) => !c.completa);
    if (!inc.length) return 'Agrega productos a tu caja.';
    const c = inc[0];
    const donde = this.conProductos().length > 1 ? ` en la ${c.nombre}` : '';
    return `Te ${c.faltan === 1 ? 'falta' : 'faltan'} ${plural(c.faltan, 'producto', 'productos')}${donde}.`;
  });
  /** Dos cajas de 6 completas que costarían menos como una de 12. null si no aplica. */
  readonly sugerenciaUnir = computed<{ ids: [string, string]; ahorro: number } | null>(() => {
    const seis = this.cajas().filter((c) => c.tamano === 6 && c.completa);
    if (seis.length < 2) return null;
    return { ids: [seis[0].id, seis[1].id], ahorro: seis[0].ahorroPosible + seis[1].ahorroPosible };
  });
  /** Aviso si algún producto guardado ya no está a la venta (se quita solo). */
  readonly avisoRetirados = signal('');

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(CLAVE, () => this.leer());
    // Productos retirados del catálogo: se liberan sus espacios y se avisa.
    effect(() => {
      const hay = this.disponibles();
      if (!hay.size) return;
      untracked(() => {
        const n = this.guardadas().reduce((s, c) => s + c.espacios.filter((x) => x && !hay.has(x)).length, 0);
        if (!n) return;
        this.fijar(this.guardadas().map((c) => ({ ...c, espacios: c.espacios.map((x) => (x && hay.has(x) ? x : null)) })));
        this.avisoRetirados.set(`Quitamos ${plural(n, 'producto que ya no está disponible', 'productos que ya no están disponibles')} en tu caja.`);
      });
    });
  }

  /**
   * La frase que va AL LADO del precio de una caja: cuánto baja al completar 12 o cuánto ya se ahorra.
   * '' si no hay nada que decir. Se edita en `tienda.json → textos` (`caja_baja_12`, `caja_pasar_12`,
   * `caja_ahorro` y sus versiones `_corta`); admite {monto}, {promedio} y {faltan}.
   */
  frasePrecio(c: CajaVista, corta = false): string {
    const monto = c.ahorro || c.ahorroPosible;
    if (monto <= 0) return '';
    const [clave, respaldo] = c.ahorro
      ? ['caja_ahorro', corta ? 'Ahorras {monto}' : 'Ahorras {monto} frente a la caja de 6.']
      : c.tamano === 12
        ? ['caja_baja_12', corta ? 'Con las 12, baja {monto}' : 'Completa las 12 y lo que llevas baja {monto}.']
        : ['caja_pasar_12', corta ? 'En caja de 12, baja {monto}' : 'En una caja de 12 completa, lo que llevas baja {monto}.'];
    return this.contenido.t(corta ? `${clave}_corta` : clave, respaldo,
      { monto: soles(monto), promedio: soles(c.promedioCon12 ?? c.precioPromedio ?? 0), faltan: 12 - c.llenos });
  }

  cantidadDe(slug: string): number {
    return this.guardadas().reduce((s, c) => s + c.espacios.filter((x) => x === slug).length, 0);
  }

  /** ¿Se puede poner en una caja? (visible y no manejado por el backend). */
  admite(slug: string): boolean { return this.disponibles().has(slug); }

  /**
   * Agrega a la caja activa, en el primer espacio libre (o en `espacio` si está vacío).
   * Si no entran todas las unidades no agrega ninguna: `motivo: 'caja-llena' | 'no-cabe'`.
   */
  agregar(slug: string, cantidad = 1, espacio?: number): Resultado {
    const p = this.buscarProducto(slug);
    if (!p) return { ok: false, motivo: 'no-disponible', mensaje: 'Este producto no se vende por caja en este momento.' };
    const n = Math.max(1, Math.floor(cantidad));
    const c = this.guardadas().find((x) => x.id === this.activa().id)!;
    const libres = c.espacios.filter((x) => !x).length;
    if (!libres) {
      return {
        ok: false, motivo: 'caja-llena',
        mensaje: c.tamano === 6 ? 'Tu caja de 6 está llena. Pásala a 12 o abre otra caja.' : 'Tu caja de 12 está llena. Abre otra caja para seguir.',
      };
    }
    if (n > libres) return { ok: false, motivo: 'no-cabe', mensaje: `Solo ${libres === 1 ? 'queda 1 espacio' : `quedan ${libres} espacios`} en tu caja.` };
    const espacios = [...c.espacios];
    let faltan = n;
    if (espacio != null && espacio >= 0 && espacio < espacios.length && !espacios[espacio]) { espacios[espacio] = slug; faltan--; }
    for (let i = 0; i < espacios.length && faltan > 0; i++) if (!espacios[i]) { espacios[i] = slug; faltan--; }
    this.cambiar(c.id, { espacios });
    eventoAgregar({ id: p.slug, nombre: `${p.marca} - ${p.nombre}`, precio: precioEn(p, this.activa().tarifa) }, n);
    const quedan = this.activa().faltan;
    return { ok: true, mensaje: quedan ? `Agregado. Te ${quedan === 1 ? 'falta' : 'faltan'} ${quedan} para completar tu caja.` : 'Tu caja está completa.' };
  }

  /** Agrega varios de una vez (ej. la rutina). Los que no entren se informan en el mensaje. */
  agregarVarios(slugs: string[]): Resultado {
    let puestos = 0;
    for (const s of slugs) if (this.agregar(s).ok) puestos++;
    if (puestos === slugs.length) return { ok: true, mensaje: `${plural(puestos, 'producto agregado', 'productos agregados')} a tu caja.` };
    return { ok: false, motivo: 'no-cabe', mensaje: `Agregamos ${puestos} de ${slugs.length}: no hay más espacio en esta caja.` };
  }

  /** Quita una unidad de la caja activa (la última que se puso). */
  quitar(slug: string, cajaId = this.activa().id): void {
    const c = this.guardadas().find((x) => x.id === cajaId);
    const i = c?.espacios.lastIndexOf(slug) ?? -1;
    if (i >= 0) this.quitarEspacio(i, cajaId);
  }

  quitarEspacio(indice: number, cajaId = this.activa().id): void {
    const c = this.guardadas().find((x) => x.id === cajaId);
    if (!c || !c.espacios[indice]) return;
    this.cambiar(cajaId, { espacios: c.espacios.map((x, i) => (i === indice ? null : x)) });
  }

  /** Mueve dentro de la caja; si el destino está ocupado, se intercambian. */
  mover(desde: number, hasta: number, cajaId = this.activa().id): void {
    const c = this.guardadas().find((x) => x.id === cajaId);
    if (!c || !c.espacios[desde] || hasta < 0 || hasta >= c.espacios.length || desde === hasta) return;
    const e = [...c.espacios];
    [e[desde], e[hasta]] = [e[hasta], e[desde]];
    this.cambiar(cajaId, { espacios: e });
  }

  /** 6→12 siempre se puede. 12→6 solo si lo que hay entra en 6 (no se borra nada del cliente). */
  cambiarTamano(tamano: TamanoCaja, cajaId = this.activa().id): Resultado {
    const c = this.guardadas().find((x) => x.id === cajaId);
    if (!c || c.tamano === tamano) return { ok: true, mensaje: '' };
    const puestos = c.espacios.filter((x): x is string => !!x);
    if (puestos.length > tamano) {
      const sobran = puestos.length - tamano;
      return { ok: false, motivo: 'no-cabe', mensaje: `Para pasar a caja de ${tamano}, quita ${plural(sobran, 'producto', 'productos')}.` };
    }
    const espacios = tamano > c.tamano ? [...c.espacios, ...vacios(tamano - c.tamano)] : [...puestos, ...vacios(tamano - puestos.length)];
    this.cambiar(cajaId, { tamano, espacios });
    return { ok: true, mensaje: `Ahora es una caja de ${tamano}.` };
  }

  /** Abre otra caja y la deja activa. */
  nuevaCaja(tamano: TamanoCaja = 6): Resultado {
    const vacia = this.cajas().find((c) => c.vacia);
    if (vacia) { this.activar(vacia.id); return this.cambiarTamano(tamano, vacia.id); }
    if (this.guardadas().length >= MAX_CAJAS) {
      return { ok: false, motivo: 'tope', mensaje: `Puedes armar hasta ${MAX_CAJAS} cajas por pedido. Si necesitas más, escríbenos.` };
    }
    const c = nueva(tamano);
    this.fijar([...this.guardadas(), c], c.id);
    return { ok: true, mensaje: `Abriste otra caja de ${tamano}.` };
  }

  activar(cajaId: string): void {
    if (this.guardadas().some((c) => c.id === cajaId)) this.fijar(this.guardadas(), cajaId);
  }

  /** Une dos cajas de 6 en una de 12 (ver `sugerenciaUnir`). */
  unir(a: string, b: string): void {
    const ca = this.guardadas().find((c) => c.id === a), cb = this.guardadas().find((c) => c.id === b);
    if (!ca || !cb || a === b || ca.tamano !== 6 || cb.tamano !== 6) return;
    const una: CajaGuardada = { id: ca.id, tamano: 12, espacios: [...ca.espacios, ...cb.espacios] };
    this.fijar(this.guardadas().filter((c) => c.id !== b).map((c) => (c.id === a ? una : c)), a);
  }

  vaciar(cajaId = this.activa().id): void {
    const c = this.guardadas().find((x) => x.id === cajaId);
    if (c) this.cambiar(cajaId, { espacios: vacios(c.tamano) });
  }

  eliminar(cajaId: string): void {
    const quedan = this.guardadas().filter((c) => c.id !== cajaId);
    this.fijar(quedan.length ? quedan : [nueva(6)]);
  }

  /** Empieza de cero (después de pedir, si el cliente quiere). */
  reiniciar(): void { this.fijar([nueva(6)]); }

  mensajeWhatsApp(datos: DatosCliente = {}): string { return mensajeCajas(this.cajas(), datos); }

  /**
   * Abre WhatsApp con el pedido. NO vacía las cajas: el cliente puede volver sin haber enviado el mensaje.
   * Llamar directo desde el clic (si no, el navegador bloquea la ventana).
   */
  pedirPorWhatsApp(datos: DatosCliente = {}): Resultado {
    if (!this.puedePedir()) return { ok: false, motivo: 'no-cabe', mensaje: this.pendiente() };
    eventoIniciarPedido(this.totalPedido(), this.unidades());
    openWhatsApp(this.mensajeWhatsApp(datos), { content_type: 'product', content_name: 'Caja Nurevia', value: this.totalPedido(), currency: 'PEN' });
    return { ok: true, mensaje: 'Abrimos WhatsApp con tu pedido. Envía el mensaje para confirmarlo.' };
  }

  /* ── Guardado ── */

  private cambiar(id: string, parcial: Partial<CajaGuardada>): void {
    this.fijar(this.guardadas().map((c) => (c.id === id ? { ...c, ...parcial } : c)));
  }

  private fijar(cajas: CajaGuardada[], activa = this.activaId()): void {
    this.guardadas.set(cajas);
    this.activaId.set(cajas.some((c) => c.id === activa) ? activa : cajas[0].id);
    guardar(CLAVE, { cajas, activa: this.activaId() });
  }

  private leer(): void {
    const g = leerGuardado(CLAVE) as { cajas?: unknown; activa?: unknown } | null;
    const cajas = (Array.isArray(g?.cajas) ? g.cajas : []).map(sanear).filter((c): c is CajaGuardada => !!c).slice(0, MAX_CAJAS)
      // Dos cajas con el mismo id (dato dañado): la repetida recibe uno nuevo, sin perder lo que tiene.
      .map((c, i, todas) => (todas.findIndex((x) => x.id === c.id) < i ? { ...c, id: nueva(6).id } : c));
    if (!cajas.length) cajas.push(nueva(6));
    this.guardadas.set(cajas);
    this.activaId.set(cajas.find((c) => c.id === g?.activa)?.id ?? cajas[0].id);
  }
}

function vacios(n: number): null[] { return Array.from({ length: n }, () => null); }

let contador = 0;
function nueva(tamano: TamanoCaja): CajaGuardada {
  return { id: `c${Date.now().toString(36)}${(contador++).toString(36)}`, tamano, espacios: vacios(tamano) };
}

/** Lo guardado puede venir de otra versión o estar dañado. */
function sanear(v: unknown): CajaGuardada | null {
  const c = v as Partial<CajaGuardada> | null;
  if (!c || typeof c.id !== 'string' || (c.tamano !== 6 && c.tamano !== 12) || !Array.isArray(c.espacios)) return null;
  const e = c.espacios.slice(0, c.tamano).map((x) => (typeof x === 'string' && x ? x : null));
  return { id: c.id, tamano: c.tamano, espacios: [...e, ...vacios(c.tamano - e.length)] };
}
