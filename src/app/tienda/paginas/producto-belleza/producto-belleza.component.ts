import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerProducto } from '../../nucleo/eventos';
import { TamanoCaja, VistaProducto } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { waLink } from '../../../shared/whatsapp.util';
import { EscenaComponent, PreferenciasService, usarPrevia } from '../../movimiento';
import {
  AgregarComponent, AvisosService, BarraCompraComponent, BotonComponent, CompararComponent, FavoritoComponent, ImagenComponent, MigasComponent,
  SelectorCajaComponent, TarjetaProductoComponent, TonoDirective, tonoLegible, usarEncabezado, usarSeo,
} from '../../ui';
import { claseTitulo, enlazarIngredientes, fotoTextura, porDentro } from '../materia/materia';
import { TexturaRenderService } from '../materia/textura-render.service';
import { rectVisible, volar } from '../arma-tu-caja/vuelo';

/** Ficha de belleza: el color del envase ocupa la pantalla y todo lo de comprar cabe en la primera vista. */
@Component({
  selector: 'n-producto-belleza',
  imports: [AgregarComponent, BarraCompraComponent, BotonComponent, CompararComponent, EscenaComponent, FavoritoComponent, ImagenComponent, MigasComponent, RouterLink, SelectorCajaComponent, TarjetaProductoComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './producto-belleza.component.html',
  styleUrl: './producto-belleza.component.css',
})
export class ProductoBellezaComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly caja = inject(CajaService);
  private avisos = inject(AvisosService);
  private texturas = inject(TexturaRenderService);
  protected readonly pref = inject(PreferenciasService);
  private botonEl = viewChild<string, ElementRef<HTMLElement>>('comprar', { read: ElementRef });
  private envaseEl = viewChild<string, ElementRef<HTMLElement>>('envase', { read: ElementRef });

  protected readonly soles = soles;
  protected readonly legible = tonoLegible;
  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly v = computed(() => this.catalogo.bellezaPorSlug(this.slug()));
  protected readonly b = computed(() => this.v()?.belleza ?? null);

  protected s(id: string) { return this.contenido.seccion('producto', id); }
  protected t(clave: string, respaldo: string) { return this.s('compra').textos[clave] || respaldo; }

  /* ── Compra ── */
  protected readonly tamano = linkedSignal<TamanoCaja>(() => { this.slug(); return untracked(() => this.caja.tamano()); });
  protected readonly migas = computed(() => { const v = this.v(); return v ? [{ texto: v.categoriaNombre, ruta: ['/categoria', v.categoria] }, { texto: v.nombreCorto }] : []; });
  protected readonly dato = computed(() => this.b()?.datos[0] ?? '');
  protected readonly titulo = computed(() => claseTitulo(this.v()?.nombreCorto ?? ''));
  protected readonly precioElegido = computed(() => { const p = this.b()?.precios; return p ? (this.tamano() === 12 ? p.caja12 : p.caja6) : 0; });
  protected readonly dentro = computed(() => { const v = this.v(); return v ? this.bolsa.cantidadDe(v) : 0; });
  protected readonly consulta = computed(() => { const v = this.v(); return v ? waLink(`Hola, Nurevia. Quiero consultar el precio de una unidad de ${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}.`) : ''; });
  protected readonly botonALaVista = signal(true);

  /* ── Por dentro ── */
  protected readonly textura = computed(() => this.catalogo.textura(this.b()?.textura ?? ''));
  protected readonly render = computed(() => { const t = this.b()?.textura; return t ? this.texturas.escena(t) : null; });
  
  protected readonly carpeta = computed(() => this.texturas.carpeta(this.b()?.textura ?? ''));
  protected readonly foto = computed(() => { const b = this.b(); return b ? fotoTextura(b) : null; });

  protected readonly dentroDe = computed(() => { const b = this.b(); return b ? porDentro(b, this.render()?.fondo) : ''; });
  /** Las fotos que no se vieron ya arriba (la de frente repite el escenario). */
  protected readonly galeria = computed(() => {
    const b = this.b();
    return b ? b.galeria.filter((g) => !/de frente/i.test(g.alt) && !(this.dentroDe() === 'foto' && g === this.foto())).slice(0, 4) : [];
  });

  /* ── Ficha ── */
  protected readonly ingredientes = computed(() => { const b = this.b(); return b ? enlazarIngredientes(b, this.catalogo.ingredientes()) : []; });
  protected readonly senalado = signal<string | null>(null);
  protected readonly macro = computed(() => { const i = this.senalado() ? this.catalogo.ingrediente(this.senalado()!) : null; return i?.imagen ?? null; });
  protected readonly pieles = computed(() => (this.b()?.piel ?? []).map((x) => (x === 'todo tipo' ? 'Todo tipo de piel' : `Piel ${x}`)));

  /* ── Rutina y parecidos ── */
  protected readonly rutina = computed(() => {
    const v = this.v();
    if (!v) return [];
    const otros = this.catalogo.complementos(v);
    return this.catalogo.pasos().map((p) => ({ paso: p, actual: p.slug === v.belleza!.paso, vista: p.slug === v.belleza!.paso ? v : otros.find((o) => o.belleza!.paso === p.slug) ?? null }))
      .filter((x) => x.vista);
  });
  protected readonly parecidos = computed(() => { const v = this.v(); return v ? this.catalogo.similares(v, 4) : []; });

  constructor() {
    usarPrevia();
    usarSeo('producto', () => { const p = this.v(); return p ? `${p.marca} ${p.nombreCorto}` : ''; }, () => { const b = this.b(); return b ? `compartir/${b.slug}.jpg` : null; });
    const tema = usarEncabezado({ tono: this.v()?.tono ?? null });
    effect(() => tema({ tono: this.v()?.tono ?? null }));
    effect(() => { const t = this.b()?.textura; if (t) this.texturas.pedir(t); });
    // Un solo evento por producto visto, aunque los datos se refresquen.
    let visto = '';
    effect(() => {
      const v = this.v();
      if (v && v.clave !== visto) { visto = v.clave; eventoVerProducto({ id: v.belleza!.slug, nombre: `${v.marca} - ${v.nombre}`, precio: v.precio.valor }); }
    });
    // La barra de abajo aparece cuando el botón principal ya quedó arriba.
    let io: IntersectionObserver | null = null;
    inject(DestroyRef).onDestroy(() => io?.disconnect());
    afterNextRender(() => {
      if (typeof IntersectionObserver !== 'function') return;
      io = new IntersectionObserver(([e]) => this.botonALaVista.set(e.isIntersecting || e.boundingClientRect.top > 0));
      const el = this.botonEl()?.nativeElement;
      if (el) io.observe(el);
    });
  }

  protected agregar() {
    const v = this.v();
    if (!v) return;
    // El tamaño elegido aquí es el de la caja, siempre que no deje nada afuera.
    if (v.estado === 'caja' && this.tamano() !== this.caja.tamano()) {
      const c = this.caja.cambiarTamano(this.tamano());
      if (!c.ok) { this.avisos.mostrar(c, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' }); this.tamano.set(this.caja.tamano()); return; }
    }
    const r = this.bolsa.agregar(v);
    this.avisos.mostrar(r, v.estado === 'caja' ? { texto: 'Ver mi caja', ruta: '/arma-tu-caja' } : { texto: 'Ver pedido', ruta: '/cart' });
    if (r.ok) this.volarACaja();
  }
  /** El envase va del escenario a la caja del encabezado. */
  private volarACaja() {
    const img = this.envaseEl()?.nativeElement.querySelector('img');
    const caja = document.querySelector('n-encabezado .bolsa n-planta')?.getBoundingClientRect();
    if (!img || !caja?.width) return;
    const desde = rectVisible(img, true);
    if (desde.top + desde.height < 0) return;
    void volar(img.currentSrc, desde, { left: caja.left + caja.width / 2 - 8, top: caja.top, width: 16, height: 26 }, 640);
  }

  protected ponerRutina() {
    const slugs = this.rutina().map((x) => x.vista!).filter((x) => x.estado === 'caja' && !this.bolsa.cantidadDe(x)).map((x) => x.belleza!.slug);
    if (!slugs.length) { this.avisos.mostrar({ ok: true, mensaje: 'Ya tienes estos productos en tu caja.' }, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' }); return; }
    this.avisos.mostrar(this.caja.agregarVarios(slugs), { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
  protected ponerUno(v: VistaProducto) { this.avisos.mostrar(this.bolsa.agregar(v), { texto: 'Ver mi caja', ruta: '/arma-tu-caja' }); }

  /** El envase acompaña al cursor, apenas. */
  protected inclinar(ev: PointerEvent, el: HTMLElement) {
    if (ev.pointerType !== 'mouse' || this.pref.quieto()) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--gx', (((ev.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
    el.style.setProperty('--gy', (((ev.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
  }
  protected soltar(el: HTMLElement) { el.style.setProperty('--gx', '0'); el.style.setProperty('--gy', '0'); }
}
