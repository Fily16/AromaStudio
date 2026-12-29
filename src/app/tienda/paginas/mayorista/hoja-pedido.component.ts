import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { guardar, leerGuardado } from '../../nucleo/almacen';
import { CajaService, mensajeCajas } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoIniciarPedido } from '../../nucleo/eventos';
import { GananciaService } from '../../nucleo/ganancia.service';
import { ProductoBelleza } from '../../nucleo/modelos';
import { leerPrecio, plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, HojaDirective, ImagenComponent, PlantaCajaComponent } from '../../ui';
import { txt } from '../servicio-comun/textos';
import { CampoPrecioComponent } from './campo-precio.component';
import { Cantidades, MAX_UNIDADES, cuentas, leerCantidad, listaDeVenta, rellenarPrecios, repartir, surtido } from './hoja';

const CLAVE = 'nurevia_hoja_v1';

/**
 * «Haz tus cuentas»: la hoja de pedido viva. Se ponen cantidades, la página arma sola las cajas de 12 y de 6
 * que menos cuestan, y con el precio de venta de la persona muestra lo que invierte, vende y le queda.
 */
@Component({
  selector: 'n-hoja-pedido',
  imports: [BarraCompraComponent, BotonComponent, CampoPrecioComponent, HojaDirective, ImagenComponent, PlantaCajaComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hoja-pedido.component.html',
  styleUrl: './hoja-pedido.component.css',
})
export class HojaPedidoComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private caja = inject(CajaService);
  private avisos = inject(AvisosService);
  protected readonly g = inject(GananciaService);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private lista = viewChild<ElementRef<HTMLElement>>('lista');

  protected readonly soles = soles;
  protected readonly abs = Math.abs;
  protected readonly plural = plural;
  protected readonly s = computed(() => this.contenido.seccion('mayorista', 'simulador'));
  protected readonly t = computed(() => {
    const s = this.s();
    return {
      precio: txt(s, 'precio', 'Tu precio de venta'), inversion: txt(s, 'inversion', 'Inviertes'), ingreso: txt(s, 'ingreso', 'Vendes'),
      ganancia: txt(s, 'ganancia', 'Te queda'), falta: txt(s, 'falta', 'Escribe tu precio de venta para ver la ganancia.'), nota: txt(s, 'nota', ''),
      pon: txt(s, 'pon', 'Pon tus precios'), vacia: txt(s, 'vacia', 'Pon cantidades y aquí se arman tus cajas.'), ejemplo: txt(s, 'ejemplo', 'Probar con 12 distintos'),
      pedir: txt(s, 'pedir', 'Pedir por WhatsApp'), pasar: txt(s, 'pasar', 'Pasar a mi caja'), calculo: txt(s, 'calculo', 'Tu cálculo'),
      quieres: txt(s, 'quieres', '¿Cuánto quieres ganar por unidad?'), comoSeLlena: txt(s, 'como_se_llena', 'Escribe un número y llenamos tu precio de venta en todos.'),
      llenado: txt(s, 'llenado', 'Tu precio es lo que te cuesta más ese número. Puedes cambiar cada uno.'), miLista: txt(s, 'mi_lista', 'Ver mi lista de precios'),
      tituloLista: txt(s, 'titulo_lista', 'Lista de precios'), sinCosto: txt(s, 'sin_costo', 'Son tus precios de venta. Lo que te cuesta no sale.'),
    };
  });

  protected readonly cantidades = signal<Cantidades>(this.leer());
  private readonly productos = computed(() => this.catalogo.paraCaja().map((v) => v.belleza!));
  protected readonly grupos = computed(() => this.catalogo.categorias()
    .map((c) => ({ slug: c.slug, nombre: c.nombre, productos: this.productos().filter((p) => p.categoria === c.slug) }))
    .filter((c) => c.productos.length));
  protected readonly cajas = computed(() => repartir(this.cantidades(), this.productos()));
  private readonly cuenta = computed(() => cuentas(this.cajas(), this.g.precios()));
  protected readonly total = computed(() => this.cuenta().total);
  protected readonly lista6o12 = computed(() => this.total().unidades > 0 && this.total().faltan === 0);
  protected readonly estado = computed(() => {
    const t = this.total();
    if (!t.unidades) return '';
    return t.faltan ? `Te ${t.faltan === 1 ? 'falta' : 'faltan'} ${plural(t.faltan, 'unidad', 'unidades')} para cerrar ${this.cajas().length > 1 ? 'la última caja' : `la caja de ${this.cajas()[0].tamano}`}` : 'Todo entra en cajas completas';
  });
  protected readonly faltaPrecio = computed(() => {
    const n = this.total().sinPrecio;
    if (!n) return '';
    return n === Object.keys(this.cuenta().filas).length ? this.t().falta : `Falta tu precio en ${plural(n, 'producto', 'productos')}.`;
  });
  /** Cuánto baja al completar la caja de 12 (la misma frase que en «Arma tu caja»). */
  protected readonly baja = computed(() => { const c = this.cajas().at(-1); return c && c.tamano === 12 && !c.completa ? this.caja.frasePrecio(c) : ''; });
  /** Qué pasa con lo que ya hay en la caja: siempre se suma, nunca se reemplaza. */
  protected readonly sumaA = computed(() => {
    const n = this.caja.conProductos().length;
    return n ? `Se ${this.cajas().length === 1 ? 'suma' : 'suman'} a ${n === 1 ? 'la caja que ya tienes' : `las ${n} cajas que ya tienes`}. No reemplaza nada.` : 'Pasa a «Arma tu caja» y desde ahí la ajustas.';
  });

  /* ── Modo negocio ── */
  private readonly textoMargen = signal('');
  protected readonly margen = computed(() => leerPrecio(this.textoMargen()));
  protected readonly margenMal = computed(() => this.textoMargen().trim() !== '' && this.margen() === null);
  private puestos: Record<string, number> = {};
  protected readonly propios = signal<string[]>([]);
  protected readonly verLista = signal(false);
  protected readonly copiada = signal(false);
  protected readonly puedeCompartir = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  /** Con unidades en la hoja, la lista lleva esos productos; si no, todos los que tengan precio. */
  protected readonly paraClientes = computed(() => {
    const hay = this.total().unidades > 0, precios = this.g.precios();
    return this.productos().filter((p) => precios[p.slug] != null && (!hay || this.cantidad(p.slug) > 0));
  });

  /** Cifras muy largas se achican para no salirse del recibo. */
  protected readonly tamanoGanancia = computed(() => {
    const n = this.total().ganancia;
    const l = n == null ? 0 : soles(Math.abs(n)).length;
    return l > 9 ? `${Math.max(1.6, 32 / l)}rem` : null;
  });
  /** La barra de celular solo acompaña mientras se llena la hoja. */
  protected readonly enHoja = signal(false);

  constructor() {
    // Si cambian las cajas cambia lo que cuesta cada unidad: los precios llenados siguen dejando lo que se pidió.
    effect(() => { this.cajas(); if (this.margen() !== null) untracked(() => this.aplicar()); });
    // Un precio retocado a mano se reconoce al momento.
    effect(() => {
      const precios = this.g.precios();
      if (this.margen() === null) return;
      untracked(() => this.propios.set(this.productos().filter((p) => (precios[p.slug] ?? null) !== (this.puestos[p.slug] ?? null)).map((p) => p.slug)));
    });
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const l = this.lista()?.nativeElement;
      if (!l || typeof IntersectionObserver !== 'function') return;
      const io = new IntersectionObserver((e) => this.enHoja.set(e.at(-1)!.isIntersecting), { rootMargin: '-45% 0px -25% 0px' });
      io.observe(l);
      salir.onDestroy(() => io.disconnect());
    });
  }

  protected escribirMargen(t: string) { this.textoMargen.set(t); }
  /** Llena «tu precio de venta» con costo + margen. Los que la persona escribió a mano se respetan, salvo `todos`. */
  protected aplicar(todos = false) {
    const margen = this.margen();
    if (margen === null) return;
    const r = rellenarPrecios(this.productos(), this.cuenta().filas, margen, this.g.precios(), this.puestos, todos);
    this.puestos = r.puestos;
    this.propios.set(r.propios);
    this.g.precios.update((p) => ({ ...p, ...r.puestos }));
  }
  private textoLista() { return listaDeVenta(this.paraClientes(), this.g.precios(), this.t().tituloLista); }
  protected async compartirLista() {
    try { await navigator.share({ title: this.t().tituloLista, text: this.textoLista() }); }
    catch (e) { if ((e as Error)?.name !== 'AbortError') await this.copiarLista(); }
  }
  protected async copiarLista() {
    try { await navigator.clipboard.writeText(this.textoLista()); this.copiada.set(true); setTimeout(() => this.copiada.set(false), 2400); }
    catch { this.verLista.set(false); this.avisos.mostrar({ ok: false, mensaje: 'No se pudo copiar la lista. Prueba desde otro navegador.' }); }
  }

  protected fila(slug: string) { return this.cuenta().filas[slug] ?? null; }
  protected cantidad(slug: string) { return this.cantidades()[slug] ?? 0; }
  protected precioUnidad(p: ProductoBelleza) { return this.fila(p.slug)?.costoUnidad ?? null; }

  /** Agrega un producto desde la portada (6 unidades: una caja completa) y lleva la vista a su fila. */
  llevar(slug: string): void {
    if (!this.cantidad(slug)) this.poner(slug, 6);
    const f = this.el.querySelector<HTMLElement>(`[data-fila="${slug}"]`);
    f?.scrollIntoView({ block: 'center' });
    f?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
  }
  protected sumar(slug: string, d: number) { this.poner(slug, this.cantidad(slug) + d); }
  protected escribir(slug: string, campo: HTMLInputElement) {
    this.poner(slug, leerCantidad(campo.value));
    campo.value = String(this.cantidad(slug) || '');
  }
  private poner(slug: string, n: number) {
    const otros = this.total().unidades - this.cantidad(slug);
    const tope = Math.max(0, MAX_UNIDADES - otros);
    if (n > tope) this.avisos.mostrar({ ok: false, mensaje: `En esta hoja entran hasta ${MAX_UNIDADES} unidades. Para más, escríbenos por WhatsApp.` });
    this.fijar({ ...this.cantidades(), [slug]: Math.min(Math.max(0, n), tope) });
  }
  protected ejemplo() { this.fijar(Object.fromEntries(surtido(this.productos(), 12).map((p) => [p.slug, 1]))); }
  protected vaciar() { this.fijar({}); }
  private fijar(c: Cantidades) {
    const limpio = Object.fromEntries(Object.entries(c).filter(([, n]) => n > 0));
    this.cantidades.set(limpio);
    guardar(CLAVE, limpio);
  }
  private leer(): Cantidades {
    const g = leerGuardado(CLAVE);
    if (!g || typeof g !== 'object' || Array.isArray(g)) return {};
    return Object.fromEntries(Object.entries(g).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] > 0).map(([s, n]) => [s, leerCantidad(n)]));
  }

  /** Mismo mensaje y mismos eventos que «Arma tu caja»; la hoja no se borra por si no llegan a enviarlo. */
  protected pedir() {
    if (!this.lista6o12()) return;
    const { inversion, unidades } = this.total();
    eventoIniciarPedido(inversion, unidades);
    openWhatsApp(mensajeCajas(this.cajas()), { content_type: 'product', content_name: 'Hoja mayorista', value: inversion, currency: 'PEN' });
    this.avisos.mostrar({ ok: true, mensaje: 'Abrimos WhatsApp con tu pedido. Envía el mensaje para confirmarlo.' });
  }
  /** Suma las cajas de la hoja a las de «Arma tu caja», sin tocar las que ya estaban. */
  protected pasar() {
    const habia = this.caja.conProductos().length, pasan = this.cajas().length;
    for (const c of this.cajas()) {
      const r = this.caja.nuevaCaja(c.tamano);
      if (!r.ok) { this.avisos.mostrar(r, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' }); return; }
      for (const l of c.lineas) {
        this.caja.agregar(l.producto.slug, l.cantidad);
        this.restar(l.producto.slug, l.cantidad);
      }
    }
    this.avisos.mostrar({ ok: true, mensaje: habia ? `Sumamos ${plural(pasan, 'caja', 'cajas')} a lo que ya tenías. Ahora son ${this.caja.conProductos().length}.` : `${pasan === 1 ? 'Tu caja ya está' : `Tus ${pasan} cajas ya están`} en «Arma tu caja».` }, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
  private restar(slug: string, n: number) { this.fijar({ ...this.cantidades(), [slug]: this.cantidad(slug) - n }); }
}
