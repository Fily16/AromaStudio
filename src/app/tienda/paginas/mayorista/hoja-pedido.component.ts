import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { guardar, leerGuardado } from '../../nucleo/almacen';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { MAX_UNIDADES, mensajeBolsa, precioEn, surtido } from '../../nucleo/cuenta-bolsa';
import { eventoIniciarPedido } from '../../nucleo/eventos';
import { GananciaService } from '../../nucleo/ganancia.service';
import { ProductoBelleza } from '../../nucleo/modelos';
import { leerPrecio, plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, HojaDirective, ImagenComponent } from '../../ui';
import { txt } from '../servicio-comun/textos';
import { CampoPrecioComponent } from './campo-precio.component';
import { Cantidades, cuentaDe, cuentas, leerCantidad, listaDeVenta, rellenarPrecios } from './hoja';

const CLAVE = 'nurevia_hoja_v1';

/**
 * «Haz tus cuentas»: la hoja de pedido viva. Se ponen cantidades, el precio baja solo desde 6 y desde 12 en total,
 * y con el precio de venta de la persona muestra lo que invierte, vende y le queda.
 */
@Component({
  selector: 'n-hoja-pedido',
  imports: [BarraCompraComponent, BotonComponent, CampoPrecioComponent, HojaDirective, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hoja-pedido.component.html',
  styleUrl: './hoja-pedido.component.css',
})
export class HojaPedidoComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private bolsa = inject(BolsaBellezaService);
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
      pon: txt(s, 'pon', 'Pon tus precios'), vacia: txt(s, 'vacia', 'Escribe cantidades y aquí verás tu cuenta.'), ejemplo: txt(s, 'ejemplo', 'Probar con 12 distintos'),
      pedir: txt(s, 'pedir', 'Pedir por WhatsApp'), pasar: txt(s, 'pasar', 'Pasar a mi bolsa'), calculo: txt(s, 'calculo', 'Tu cálculo'),
      quieres: txt(s, 'quieres', '¿Cuánto quieres ganar por unidad?'), comoSeLlena: txt(s, 'como_se_llena', 'Escribe un número y llenamos tu precio de venta en todos.'),
      llenado: txt(s, 'llenado', 'Tu precio es lo que te cuesta más ese número. Puedes cambiar cada uno.'), miLista: txt(s, 'mi_lista', 'Ver mi lista de precios'),
      tituloLista: txt(s, 'titulo_lista', 'Lista de precios'), sinCosto: txt(s, 'sin_costo', 'Son tus precios de venta. Lo que te cuesta no sale.'),
    };
  });

  protected readonly cantidades = signal<Cantidades>(this.leer());
  private readonly productos = computed(() => this.catalogo.paraBolsa().map((v) => v.belleza!));
  protected readonly grupos = computed(() => this.catalogo.categorias()
    .map((c) => ({ slug: c.slug, nombre: c.nombre, productos: this.productos().filter((p) => p.categoria === c.slug) }))
    .filter((c) => c.productos.length));
  private readonly bolsaHoja = computed(() => cuentaDe(this.cantidades(), this.productos()));
  private readonly cuenta = computed(() => cuentas(this.bolsaHoja(), this.g.precios()));
  protected readonly total = computed(() => this.cuenta().total);
  /** Qué precio rige y cuánto falta para el siguiente. */
  protected readonly estado = computed(() => {
    const { unidades: n, tramo } = this.total();
    if (!n) return '';
    if (tramo === 12) return 'Tienes el mejor precio.';
    const meta = tramo === 1 ? 6 : 12;
    return `Con ${meta - n} más, todo baja al precio desde ${meta}.`;
  });
  protected readonly faltaPrecio = computed(() => {
    const n = this.total().sinPrecio;
    if (!n) return '';
    return n === Object.keys(this.cuenta().filas).length ? this.t().falta : `Falta tu precio en ${plural(n, 'producto', 'productos')}.`;
  });
  /** Lo de la hoja se suma a la bolsa; nunca reemplaza lo que ya había. */
  protected readonly sumaA = computed(() => (this.bolsa.unidades() ? `Se suma a ${plural(this.bolsa.unidades(), 'producto que ya tienes', 'productos que ya tienes')} en tu bolsa.` : ''));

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
    // Si cambia la cantidad total puede cambiar lo que cuesta cada unidad: los precios llenados siguen dejando lo que se pidió.
    effect(() => { this.total().tramo; if (this.margen() !== null) untracked(() => this.aplicar()); });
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
    const r = rellenarPrecios(this.productos(), this.total().tramo, margen, this.g.precios(), this.puestos, todos);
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
  protected readonly unidadDe = (p: ProductoBelleza) => precioEn(p, 1);

  /** Agrega un producto desde la portada (6 unidades: ya con el primer precio rebajado) y lleva la vista a su fila. */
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

  /** Mismo mensaje que la bolsa; la hoja no se borra por si no llegan a enviarlo. */
  protected pedir() {
    const { inversion, unidades } = this.total();
    if (!unidades) return;
    eventoIniciarPedido(inversion, unidades);
    openWhatsApp(mensajeBolsa(this.bolsaHoja()), { content_type: 'product', content_name: 'Hoja mayorista', value: inversion, currency: 'PEN' });
    this.avisos.mostrar({ ok: true, mensaje: 'Abrimos WhatsApp con tu pedido. Envía el mensaje para confirmarlo.' });
  }
  /** Suma la hoja a la bolsa, sin tocar lo que ya estaba. Lo que pasó sale de la hoja. */
  protected pasar() {
    const ver = { texto: 'Ver bolsa', ruta: '/cart' };
    for (const { producto, cantidad } of this.bolsaHoja().renglones) {
      const r = this.bolsa.agregar(producto.slug, cantidad);
      if (!r.ok) { this.avisos.mostrar(r, ver); return; }
      this.fijar({ ...this.cantidades(), [producto.slug]: 0 });
    }
    this.avisos.mostrar({ ok: true, mensaje: `Tu bolsa tiene ${plural(this.bolsa.unidades(), 'producto', 'productos')}.` }, ver);
  }
}
