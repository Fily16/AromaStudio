import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationSkipped, Router, RouterLink } from '@angular/router';
import { CartItem, PromoCartItem } from '../../../models/api.models';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { CondicionesService, QueSePaga } from '../../nucleo/condiciones.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { precioEn } from '../../nucleo/cuenta-bolsa';
import { EnvioService } from '../../nucleo/envio.service';
import { Avance, RenglonBolsa } from '../../nucleo/modelos';
import { PedidoStore } from '../../nucleo/pedido.store';
import { RegaloService } from '../../nucleo/regalo.service';
import { montosEnteros, plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, CantidadComponent, CompromisosComponent, DestinoComponent, EnvioYPagoComponent, MediosPagoComponent, RedesComponent, TarjetaProductoComponent, usarSeo, ClientesComponent } from '../../ui';
import { PrimerosComponent } from '../servicio-comun/primeros.component';
import { DatosPedidoComponent } from './datos-pedido.component';
import { PedidoListoComponent } from './pedido-listo.component';
import { CompaneroComponent } from './companero.component';
import { RenglonComponent } from './renglon.component';

type Grupo = 'belleza' | 'perfumes' | 'packs';
/** Lo último que se quitó: su lugar en la lista y cómo devolverlo igual que estaba. */
interface Quitado { grupo: Grupo; indice: number; nombre: string; devolver: () => boolean }

/** /cart: lo que lleva, cuánto cuesta y UN solo botón (`bolsa.cierre()`). Después vienen los datos y el pedido registrado. */
@Component({
  selector: 'n-carrito',
  imports: [NgTemplateOutlet, RouterLink, BarraCompraComponent, BotonComponent, CantidadComponent, ClientesComponent, CompaneroComponent, CompromisosComponent, DatosPedidoComponent, DestinoComponent, EnvioYPagoComponent, MediosPagoComponent, PedidoListoComponent, PrimerosComponent, RedesComponent, RenglonComponent, TarjetaProductoComponent],
  providers: [PedidoStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carrito.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './carrito.component.css'],
})
export class CarritoComponent {
  protected readonly s = inject(PedidoStore);
  protected readonly bolsa = inject(BolsaService);
  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly b = this.bolsa.belleza;
  protected readonly memoria = this.bolsa.memoria;
  protected readonly cierre = this.bolsa.cierre;
  protected readonly soles = soles;
  protected readonly plural = plural;

  protected sec(id: string) { return this.contenido.seccion('bolsa', id); }
  protected destino = (e: Parameters<ContenidoService['destino']>[0]) => this.contenido.destino(e);

  protected readonly hayPerfumes = computed(() => !this.s.cart.isEmpty());
  protected readonly dos = computed(() => !this.b.vacia() && this.hayPerfumes());
  protected readonly quitado = signal<Quitado | null>(null);
  /** Dijo «Sí, ya lo envié» tras un pedido sin código. */
  protected readonly enviado = signal(false);
  protected readonly barra = signal(false);
  protected readonly encargo = computed(() => this.hayPerfumes() && !this.s.esStock());
  protected readonly quePaga = computed<QueSePaga>(() => (!this.encargo() || this.cierre()?.soloBelleza ? 'stock' : this.b.vacia() ? 'encargo' : 'mixto'));
  /** Cuándo llega, si lleva perfumes por encargo. Sin ellos ya lo dice `n-destino`. */
  protected readonly entrega = computed(() => {
    const t = this.sec('cierre').textos;
    if (!this.encargo()) return '';
    return this.dos() ? `${t['entrega']} ${t['entrega_encargo']}` : t['entrega_solo_encargo'];
  });
  protected readonly condiciones = inject(CondicionesService);
  protected readonly regalo = inject(RegaloService);
  protected readonly empaque = computed(() => this.contenido.t('regalo_empaque'));
  /** Barra de abajo, a provincia: «Ahora, S/ 20». */
  protected ahora(total: number) { return montosEnteros(this.contenido.t('adelanto_barra', '', { envio: this.condiciones.partes(total).envio })); }
  protected readonly envio = inject(EnvioService);
  /** Barra de abajo: el total ya con el envío, solo si se sabe el monto exacto. */
  protected conEnvio(total: number) { const c = this.envio.costo(); return !this.condiciones.gratis() && !!c?.clase && c.clase !== 'desde' ? this.envio.sumadoA(total) : ''; }
  protected readonly dudas = computed(() => this.contenido.t('dudas'));
  /** El envío y el pago van antes del botón. Lo que el dueño todavía no confirmó: sin texto no se pinta. */
  protected readonly masDatos = computed(() => {
    const t = this.sec('cierre').textos;
    return [['Entrega', this.entrega()], ['Medios de pago', t['medios_pago']], ['Cambios', t['cambios']], ['Comprobante', t['comprobante']]]
      .filter(([, x]) => x).map(([titulo, texto]) => ({ titulo, texto }));
  });

  constructor() {
    usarSeo('bolsa');
    this.observarBoton();
    // El ícono de la bolsa apunta a esta misma página: desde «Tus datos» regresa a la bolsa, sin perder lo escrito.
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationSkipped && this.s.fase() === 'datos' && !this.s.enviando()) this.s.volverABolsa();
    });
    let fase = this.s.fase();
    effect(() => {
      const f = this.s.fase();
      // Pasó a datos, el pedido se registró, o un perfume dejó de venderse y hubo que volver a la bolsa.
      if (f !== fase) { fase = f; this.quitado.set(null); this.alTitulo(); }
    });
  }

  /* ── Renglones ── */
  protected precioNormal(r: RenglonBolsa) { return precioEn(r.producto, 1); }
  protected fijarBelleza(r: RenglonBolsa, n: number, indice: number) {
    if (n === 0) { this.quitarBelleza(r, indice); return; }
    const antes = this.b.tramo(), res = this.b.fijar(r.producto.slug, n);
    if (!res.ok || this.b.tramo() !== antes) this.avisos.mostrar(res);
  }
  protected quitarBelleza(r: RenglonBolsa, indice: number) {
    const { slug, nombreCorto } = r.producto, n = r.cantidad, antes = this.b.tramo(), res = this.b.fijar(slug, 0);
    if (!this.b.vacia() && this.b.tramo() !== antes) this.avisos.mostrar(res);
    this.anotar({ grupo: 'belleza', indice, nombre: nombreCorto, devolver: () => this.b.fijar(slug, n).ok });
  }
  protected cambiarPerfume(i: CartItem, delta: 1 | -1, indice: number) {
    if (i.quantity + delta < 1) this.quitarPerfume(i, indice);
    else this.avisos.mostrar(this.s.cambiarCantidad(i.product.id, delta));
  }
  protected fijarPerfume(i: CartItem, n: number, indice: number) {
    if (n === 0) this.quitarPerfume(i, indice); else this.s.fijarCantidad(i.product.id, n);
  }
  protected quitarPerfume(i: CartItem, indice: number) {
    const canal = this.s.cart.catalogType() ?? 'CONSOLIDADO';
    this.s.quitar(i.product.id);
    this.anotar({ grupo: 'perfumes', indice, nombre: this.catalogo.desdePerfume(i.product).nombreCorto, devolver: () => this.s.cart.addItem(i.product, i.quantity, canal, i.unitPricePen) });
  }
  protected cambiarPack(l: PromoCartItem, delta: 1 | -1, indice: number) {
    if (l.quantity + delta < 1) this.quitarPack(l, indice);
    else this.avisos.mostrar(this.s.cambiarCantidadPromo(l.promo.id, delta));
  }
  protected quitarPack(l: PromoCartItem, indice: number) {
    this.s.quitarPromo(l.promo.id);
    this.anotar({ grupo: 'packs', indice, nombre: l.promo.name, devolver: () => this.s.cart.addPromo(l.promo, l.quantity) });
  }
  private anotar(q: Quitado) { this.quitado.set(q); this.enfocar('[data-deshacer]'); }
  protected deshacer() {
    const q = this.quitado();
    if (!q) return;
    if (!q.devolver()) this.avisos.mostrar({ ok: false, mensaje: `No pudimos devolver ${q.nombre} a tu bolsa.` });
    this.quitado.set(null);
    this.enfocar('h1');
  }

  /* ── Cierre ── */
  protected sumar(a: Avance) {
    this.avisos.mostrar(this.b.agregarAvance());
    // El recuadro desaparece: el foco no se queda en el aire.
    if (this.b.avance() !== a) this.enfocar('h1');
  }
  protected cerrar() { this.s.continuar(); }
  /** Se envió por WhatsApp sin código: la tienda no respondió. */
  protected sinCodigo() { this.enviado.set(true); this.alTitulo(); }

  private enfocar(selector: string) { setTimeout(() => this.host.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })); }
  private alTitulo() {
    setTimeout(() => { this.host.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); if (typeof scrollTo === 'function') scrollTo({ top: 0 }); });
  }

  /** La barra de abajo aparece solo mientras el botón principal no se ve entero porque queda más abajo. También en computadora. */
  private observarBoton() {
    let io: IntersectionObserver | undefined;
    afterRenderEffect(() => {
      const hay = this.s.fase() === 'bolsa' && !!this.cierre();
      untracked(() => {
        io?.disconnect();
        const el = hay ? this.host.querySelector('[data-principal]') : null;
        if (!el || typeof IntersectionObserver !== 'function') { this.barra.set(false); return; }
        io = new IntersectionObserver(([e]) => this.barra.set(e.intersectionRatio < .95 && e.boundingClientRect.top > 0 && e.boundingClientRect.bottom > innerHeight - 1), { threshold: [0, .95] });
        io.observe(el);
      });
    });
    inject(DestroyRef).onDestroy(() => io?.disconnect());
  }
}
