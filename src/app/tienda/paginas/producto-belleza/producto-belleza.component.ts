import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerProducto } from '../../nucleo/eventos';
import { VistosService } from '../../nucleo/vistos.service';
import {
  AvisosService, BarraCompraComponent, BotonComponent, FavoritoComponent, ImagenComponent, MigasComponent, TarjetaProductoComponent, usarSeo,
} from '../../ui';
import { enlazarIngredientes } from './ingredientes';

/** Ficha de belleza: foto, qué es, para qué sirve, los tres precios y agregar. Debajo, lo que dice la ficha. */
@Component({
  selector: 'n-producto-belleza',
  imports: [BarraCompraComponent, BotonComponent, FavoritoComponent, ImagenComponent, MigasComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './producto-belleza.component.html',
  styleUrl: './producto-belleza.component.css',
})
export class ProductoBellezaComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly bolsa = inject(BolsaService);
  private vistos = inject(VistosService);
  private avisos = inject(AvisosService);
  private compraEl = viewChild<string, ElementRef<HTMLElement>>('comprar', { read: ElementRef });

  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly v = computed(() => this.catalogo.bellezaPorSlug(this.slug()));
  protected readonly b = computed(() => this.v()?.belleza ?? null);

  protected s(id: string) { return this.contenido.seccion('producto', id); }
  protected t(clave: string, respaldo = '') { return this.s('compra').textos[clave] || respaldo; }

  protected readonly migas = computed(() => { const v = this.v(); return v ? [{ texto: v.categoriaNombre, ruta: ['/categoria', v.categoria] }, { texto: v.nombreCorto }] : []; });
  /** Foto principal y, después, las oficiales. */
  protected readonly fotos = computed(() => { const v = this.v(), b = this.b(); return v && b ? [v.foto ?? v.imagen, ...b.galeria] : []; });
  protected readonly foto = linkedSignal(() => { this.slug(); return 0; });

  protected readonly dentro = computed(() => { const v = this.v(); return v ? this.bolsa.cantidadDe(v) : 0; });
  /** Los tres precios. Sin nada en la bolsa, «tu precio» es el que tendría al agregar esta unidad. */
  protected readonly escala = computed(() => { const b = this.b(); return b ? this.bolsa.belleza.escala(b, this.dentro() ? 0 : 1) : []; });
  protected readonly consulta = computed(() => { const v = this.v(); return v ? this.bolsa.enlaceConsulta(v) : ''; });
  protected readonly compraALaVista = signal(true);

  protected readonly ingredientes = computed(() => { const b = this.b(); return b ? enlazarIngredientes(b, this.catalogo.ingredientes()) : []; });
  protected readonly pieles = computed(() => (this.b()?.piel ?? []).map((x) => (x === 'todo tipo' ? 'Todo tipo de piel' : `Piel ${x}`)));
  protected readonly combina = computed(() => { const v = this.v(); return v ? this.catalogo.complementos(v) : []; });
  protected readonly parecidos = computed(() => { const v = this.v(); return v ? this.catalogo.similares(v, 4) : []; });
  protected readonly recientes = computed(() => this.vistos.otros(this.v()?.clave, 4));

  constructor() {
    usarSeo('producto', () => { const p = this.v(); return p ? `${p.marca} ${p.nombreCorto}` : ''; }, () => { const b = this.b(); return b ? `compartir/${b.slug}.jpg` : null; });
    // Un solo evento por producto visto, aunque los datos se refresquen.
    let visto = '';
    effect(() => {
      const v = this.v();
      if (v && v.clave !== visto) {
        visto = v.clave;
        this.vistos.registrar(v.clave);
        eventoVerProducto({ id: v.belleza!.slug, nombre: `${v.marca} - ${v.nombre}`, precio: v.precio.valor });
      }
    });
    // La barra de abajo aparece cuando el botón principal ya quedó arriba.
    let io: IntersectionObserver | null = null;
    inject(DestroyRef).onDestroy(() => io?.disconnect());
    afterNextRender(() => {
      const el = this.compraEl()?.nativeElement;
      if (!el || typeof IntersectionObserver !== 'function') return;
      io = new IntersectionObserver(([e]) => this.compraALaVista.set(e.isIntersecting || e.boundingClientRect.top > 0));
      io.observe(el);
    });
  }

  protected agregar() {
    const v = this.v();
    if (v) this.avisos.mostrar(this.bolsa.agregar(v), { texto: 'Ver bolsa', ruta: '/cart' });
  }
  protected fijar(n: number) {
    const b = this.b();
    if (!b) return;
    const r = this.bolsa.belleza.fijar(b.slug, n);
    if (!r.ok) this.avisos.mostrar(r);
  }
}
