import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ProductoBelleza, Resultado, TamanoCaja, VistaProducto } from '../../nucleo/modelos';
import { plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, ImagenComponent, PAPEL, PlantaCajaComponent, TonoDirective, usarEncabezado, usarSeo } from '../../ui';
import { CajasArmadasService } from '../../nucleo/cajas-armadas.service';
import { PreferenciasService } from '../../movimiento';
import { ArmadasComponent } from './armadas.component';
import { BandejaComponent, Eleccion } from './bandeja.component';
import { CajasRenderService } from './cajas-render.service';
import { CajaVivaComponent } from './caja-viva.component';
import { CifraVivaComponent } from './cifra-viva.component';
import { seguir } from './arrastre';
import { antesDe, desde, mesaDe } from './cuenta';
import { compartirLamina, dibujarLamina } from './lamina';
import { golpe, rectVisible, volar } from './vuelo';

const PAUSA = 380;

/**
 * Arma tu caja: una sola mesa. Arriba la caja abierta, abajo la repisa con los envases.
 * Tocar un envase lo manda volando a su espacio; con ratón también se arrastra; con teclado, Enter y flechas.
 */
@Component({
  selector: 'n-arma-tu-caja',
  imports: [ArmadasComponent, BandejaComponent, BarraCompraComponent, BotonComponent, CajaVivaComponent, CifraVivaComponent, FormsModule, ImagenComponent, NgTemplateOutlet, PlantaCajaComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arma-tu-caja.component.html',
  styleUrl: './arma-tu-caja.component.css',
})
export class ArmaTuCajaComponent {
  protected readonly caja = inject(CajaService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private viva = viewChild.required(CajaVivaComponent);
  private armadas = inject(CajasArmadasService);
  private pref = inject(PreferenciasService);
  private render = inject(CajasRenderService);
  private mesaEl = viewChild.required<ElementRef<HTMLElement>>('mesa');

  protected readonly soles = soles;
  protected readonly plural = plural;
  protected readonly TAMANOS: TamanoCaja[] = [6, 12];
  protected readonly s = computed(() => this.contenido.seccion('caja', 'caja'));
  protected readonly sProductos = computed(() => this.contenido.seccion('caja', 'productos'));
  protected readonly sArmadas = computed(() => this.contenido.seccion('caja', 'armadas'));
  protected readonly cajaLista = computed(() => !!this.render.foto(this.caja.tamano()));
  protected readonly hayArmadas = computed(() => this.sArmadas().visible && this.armadas.cajas().length > 0);
  protected readonly sUnidad = computed(() => this.contenido.seccion('caja', 'unidad'));
  protected t(clave: string, respaldo: string) { return this.s().textos[clave] || respaldo; }
  protected destino = (e: Parameters<ContenidoService['destino']>[0]) => this.contenido.destino(e);

  /** La frase del núcleo, sin que «S/» quede separado de su monto al final de un renglón. */
  protected readonly frase = computed(() => this.caja.frase().replace(/S\/ /g, 'S/\u00a0'));
  protected readonly antes = computed(() => antesDe(this.caja.activa()));
  protected readonly desde = computed(() => desde(this.catalogo.paraCaja().map((v) => v.belleza!), this.caja.tamano()));

  /* ── Mesa: toma el color del último envase ── */
  private readonly ultimo = signal<string | undefined>(this.caja.espacios().filter(Boolean).at(-1)?.tono);
  protected readonly tono = computed(() => (this.caja.activa().vacia ? PAPEL : mesaDe(this.ultimo(), PAPEL)));
  /** Mancha que crece desde el espacio donde cayó. */
  protected readonly ola = signal<{ x: number; y: number; n: number } | null>(null);
  protected readonly mesaTono = signal(this.tono());
  /** Color de atrás: mientras la mancha crece sigue siendo el anterior. */
  protected readonly fondo = signal(this.tono());

  /* ── Vuelos y cierre ── */
  /** Cuánto se ve la caja llena antes de que baje la tapa (más si llegó ya armada: hay que alcanzar a verla). */
  private pausa = PAUSA;
  protected readonly enVuelo = signal<ReadonlySet<number>>(new Set());
  protected readonly sobre = signal<number | null>(null);
  protected readonly revisando = signal(false);
  protected readonly lista = signal(this.caja.completa());
  protected readonly cerrada = computed(() => this.caja.completa() && this.lista() && !this.revisando());
  protected readonly llena = signal(false);
  /** Lo que escucha el lector de pantalla. */
  protected readonly voz = signal('');
  protected readonly mesaALaVista = signal(true);

  protected nombre = '';
  protected ciudad = '';

  constructor() {
    usarSeo('caja');
    const tema = usarEncabezado({ tono: this.mesaTono() });
    effect(() => tema({ tono: this.mesaTono() }));
    // Sin ola (cambio de caja, vaciar): el color cambia directo.
    effect(() => { const t = this.tono(); untracked(() => { if (!this.ola()) { this.mesaTono.set(t); this.fondo.set(t); } }); });

    // La tapa espera a que aterrice el último envase.
    let reloj: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const completa = this.caja.completa(), quietos = !this.enVuelo().size;
      clearTimeout(reloj);
      if (!completa) { this.lista.set(false); this.revisando.set(false); return; }
      if (quietos && !untracked(this.lista)) {
        reloj = setTimeout(() => { this.lista.set(true); this.voz.set(`${this.t('completa', 'Tu caja está completa')}. ${this.resumenPrecio()}`); }, this.pausa);
        this.pausa = PAUSA;
      }
    });
    effect(() => { this.caja.activa().id; this.caja.faltan(); this.llena.set(false); });
    effect(() => { const a = this.caja.avisoRetirados(); if (a) this.avisos.mostrar({ ok: false, mensaje: a }); });

    // La imagen para compartir se deja lista al cerrar la caja: el menú del teléfono solo se abre pegado al toque.
    effect((limpiar) => {
      const c = this.caja.activa();
      if (!this.cerrada()) return;
      const id = setTimeout(() => void this.lamina(c).catch(() => null), 1600);
      limpiar(() => clearTimeout(id));
    });

    const salir = inject(DestroyRef);
    afterNextRender(() => {
      eventoVerPagina('Arma tu caja');
      const io = new IntersectionObserver(([e]) => this.mesaALaVista.set(e.isIntersecting), { rootMargin: '-35% 0px 0px 0px' });
      io.observe(this.mesaEl().nativeElement);
      salir.onDestroy(() => { io.disconnect(); clearTimeout(reloj); this.relojes.forEach(clearTimeout); });
    });
  }

  /* ── Agregar ── */

  protected elegir(e: Eleccion) { this.poner(e.vista.belleza!, e.img ? rectVisible(e.img, true) : null, e.img?.currentSrc ?? ''); }

  private poner(p: ProductoBelleza, desdeRect: { left: number; top: number; width: number; height: number } | null, src: string, espacio?: number, ms?: number): boolean {
    const antes = this.caja.espacios();
    const r = this.caja.agregar(p.slug, 1, espacio);
    if (!r.ok) { this.rechazar(r); return false; }
    const i = this.caja.espacios().findIndex((x, k) => x && !antes[k]);
    this.voz.set(`${p.nombreCorto}. ${r.mensaje}`);
    if (this.enVuelo().size === 0 && !this.mesaALaVista()) return true;
    this.enVuelo.update((s) => new Set(s).add(i));
    requestAnimationFrame(() => {
      const hasta = this.viva().rectDe(i);
      const llega = () => {
        this.enVuelo.update((s) => { const n = new Set(s); n.delete(i); return n; });
        if (this.caja.espacios()[i]?.slug === p.slug) this.pintarMesa(p.tono, hasta);
        golpe(this.viva().elemento(), [{ transform: 'none' }, { transform: 'translateY(5px) scale(.994)' }, { transform: 'none' }], 260);
      };
      if (!hasta || !desdeRect || !src) { llega(); return; }
      const alto = hasta.height * 0.82;
      const ancho = alto * (p.recorte.ancho / p.recorte.alto);
      const cabe = Math.min(1, (hasta.width * 0.9) / ancho);
      const meta = { width: ancho * cabe, height: alto * cabe, left: hasta.left + (hasta.width - ancho * cabe) / 2, top: hasta.top + (hasta.height - alto * cabe) / 2 };
      void volar(src, desdeRect, meta, ms).then(llega);
    });
    return true;
  }

  private rechazar(r: Resultado) {
    if (r.motivo === 'caja-llena') { this.llena.set(true); this.voz.set(r.mensaje); } else this.avisos.mostrar(r);
    golpe(this.viva().elemento(), [{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 240);
  }

  private pintarMesa(tono: string, en: DOMRect | null) {
    const nuevo = mesaDe(tono, PAPEL), anterior = this.mesaTono();
    if (nuevo === anterior || !en) { this.ultimo.set(tono); return; }
    const m = this.mesaEl().nativeElement.getBoundingClientRect();
    this.fondo.set(anterior);
    this.mesaTono.set(nuevo);
    this.ola.set({ x: en.left + en.width / 2 - m.left, y: en.top + en.height / 2 - m.top, n: (this.ola()?.n ?? 0) + 1 });
    this.ultimo.set(tono);
  }
  protected finOla() { this.fondo.set(this.mesaTono()); this.ola.set(null); }

  /* ── Quitar, mover, arrastrar ── */

  protected quitar(i: number, vuela = true) {
    const p = this.caja.espacios()[i];
    if (!p || this.enVuelo().has(i)) return;
    const img = this.viva().imagenDe(i);
    if (img && vuela) {
      const r = rectVisible(img);
      void volar(img.currentSrc, r, { left: r.left + r.width * 0.2, top: innerHeight + 40, width: r.width, height: r.height }, 420);
    }
    this.caja.quitarEspacio(i);
    const quedan = this.caja.espacios().filter(Boolean);
    this.ultimo.set(quedan.at(-1)?.tono);
    this.voz.set(`Quitaste ${p.nombreCorto}. ${this.caja.pendiente()}`);
  }

  protected mover(m: { de: number; a: number }) {
    this.caja.mover(m.de, m.a);
    this.voz.set(`Movido al espacio ${m.a + 1}.`);
  }

  protected agarrarDeRepisa(e: { vista: VistaProducto; ev: PointerEvent }) {
    const img = (e.ev.currentTarget as HTMLElement).querySelector('img');
    const p = e.vista.belleza!;
    seguir(e.ev, () => img && {
      src: img.currentSrc, alto: Math.max(150, img.clientHeight * 1.25),
      alMover: (x, y) => this.senalar(x, y, true),
      alSoltar: (x, y, rect) => { const i = this.viva().espacioEn(x, y); if (i !== null) this.poner(p, rect, img.currentSrc, i >= 0 ? i : undefined, 200); },
      alTerminar: () => this.sobre.set(null),
    });
  }

  protected agarrarDeCaja(e: { indice: number; ev: PointerEvent }) {
    const img = this.viva().imagenDe(e.indice);
    seguir(e.ev, () => img && {
      src: img.currentSrc, alto: img.clientHeight * 1.06,
      alMover: (x, y) => this.senalar(x, y, false),
      alSoltar: (x, y) => {
        const i = this.viva().espacioEn(x, y);
        if (i === null) this.quitar(e.indice, false); else if (i >= 0 && i !== e.indice) this.mover({ de: e.indice, a: i });
      },
      alTerminar: () => this.sobre.set(null),
    });
  }
  private senalar(x: number, y: number, soloVacios: boolean) {
    const i = this.viva().espacioEn(x, y);
    this.sobre.set(i !== null && i >= 0 && !(soloVacios && this.caja.espacios()[i]) ? i : null);
  }

  /* ── Tamaño, cajas y pedido ── */

  protected cambiarTamano(t: TamanoCaja, ev?: Event) {
    const r = this.caja.cambiarTamano(t);
    if (r.ok) { this.llena.set(false); this.voz.set(r.mensaje); return; }
    if (ev) (ev.target as HTMLInputElement).checked = false;
    this.avisos.mostrar(r);
  }
  protected otraCaja() {
    const r = this.caja.nuevaCaja(this.caja.tamano());
    if (!r.ok) this.avisos.mostrar(r); else this.voz.set(r.mensaje);
    this.ultimo.set(undefined);
    this.subir();
  }
  protected activar(id: string) { this.revisando.set(false); this.caja.activar(id); this.ultimo.set(this.caja.espacios().filter(Boolean).at(-1)?.tono); }
  protected unir() { const u = this.caja.sugerenciaUnir(); if (u) { this.caja.unir(...u.ids); this.subir(); } }
  protected subir() { this.mesaEl().nativeElement.scrollIntoView({ behavior: this.pref.quieto() ? 'instant' : 'smooth', block: 'start' }); }

  /* ── Cajas ya armadas ── */

  protected verArmadas() { document.getElementById('armadas')?.scrollIntoView({ behavior: this.pref.quieto() ? 'instant' : 'smooth', block: 'start' }); }
  /** Va a una caja vacía o nueva (la empezada no se toca) y los envases caen uno por uno. */
  protected ponerArmada(slug: string) {
    const otra = this.caja.conProductos().length > 0;
    const r = this.armadas.poner(slug);
    if (!r.ok) { this.avisos.mostrar(r); return; }
    this.pausa = 1500;
    const puestos = this.caja.espacios();
    const mensaje = `${r.mensaje}${otra ? ` ${this.sArmadas().textos['guardada'] || 'Tu otra caja sigue guardada, arriba la puedes abrir.'}` : ''}`;
    this.voz.set(mensaje);
    if (otra) this.avisos.mostrar({ ok: true, mensaje });
    this.subir();
    this.ultimo.set(puestos.at(-1)?.tono);
    if (this.pref.quieto()) return;
    this.enVuelo.set(new Set(puestos.keys()));
    puestos.forEach((_, i) => this.relojes.push(setTimeout(() => {
      this.enVuelo.update((s) => { const n = new Set(s); n.delete(i); return n; });
      golpe(this.viva().elemento(), [{ transform: 'none' }, { transform: 'translateY(4px)' }, { transform: 'none' }], 160);
    }, 520 + i * 120)));
  }
  private relojes: ReturnType<typeof setTimeout>[] = [];

  protected mas(slug: string) { const r = this.caja.agregar(slug); if (!r.ok) this.rechazarLista(r); else this.voz.set(r.mensaje); }
  private rechazarLista(r: Resultado) { this.avisos.mostrar(r); }

  protected pedir() {
    const r = this.caja.pedirPorWhatsApp({ nombre: this.nombre, ciudad: this.ciudad });
    this.avisos.mostrar(r);
    if (!r.ok) { const inc = this.caja.conProductos().find((c) => !c.completa); if (inc) { this.activar(inc.id); this.subir(); } }
  }
  /* ── Compartir ── */

  private hecha: { llave: string; imagen: Promise<Blob | null> } | null = null;
  protected readonly preparando = signal(false);
  private lamina(c = this.caja.activa()): Promise<Blob | null> {
    const llave = `${c.tamano}:${c.total}:${c.espacios.map((p) => p?.slug).join()}`;
    if (this.hecha?.llave !== llave) this.hecha = { llave, imagen: dibujarLamina(c, this.enlacePublico(), this.t('imagen_titulo', 'Mi caja de {n}').replace('{n}', `${c.tamano}`)) };
    return this.hecha.imagen;
  }
  /** Siempre la dirección pública, aunque la página se abra en local o en una vista previa. */
  private enlacePublico() { return this.t('compartir_enlace', 'aromastudiope.com/arma-tu-caja').replace(/^https?:\/\//, ''); }
  protected async compartir() {
    if (this.preparando()) return;
    this.preparando.set(true);
    try {
      const imagen = await this.lamina();
      if (!imagen) throw new Error('sin imagen');
      const r = await compartirLamina(imagen, this.t('compartir_texto', 'Esta es mi caja Nurevia. Arma la tuya en'), `https://${this.enlacePublico()}`);
      if (r === 'descargada') this.avisos.mostrar({ ok: true, mensaje: this.t('compartir_lista', 'Descargamos la imagen de tu caja, lista para tu historia.') });
    } catch { this.hecha = null; this.avisos.mostrar({ ok: false, mensaje: 'No pudimos crear la imagen. Inténtalo otra vez.' }); }
    this.preparando.set(false);
  }
  private resumenPrecio() { const c = this.caja.activa(); return c.precioPromedio === null ? '' : `${soles(c.precioPromedio)} cada una en promedio. Total ${soles(c.total)}. ${this.caja.frase()}`; }
}
