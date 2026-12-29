import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild, viewChildren } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { normalizar, plural } from '../../nucleo/texto';
import { ImagenComponent, TonoDirective, usarEncabezado, usarSeo } from '../../ui';

/**
 * El reverso de la caja: todos los ingredientes escritos de corrido, como en el envase real.
 * Al señalar uno (o al pasar por el centro de la pantalla en celular), se paran los envases que lo llevan.
 */
@Component({
  selector: 'n-ingredientes',
  imports: [ImagenComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="reverso">
      <header class="n-marco">
        <h1 class="n-t3">{{ cabeza().titulo }}</h1>
        <p class="n-chico">{{ cabeza().texto }}</p>
        <label class="busca"><span class="n-solo-lector">{{ cabeza().textos['buscar'] || 'Busca un ingrediente' }}</span>
          <input type="search" autocomplete="off" [placeholder]="cabeza().textos['buscar'] || 'Busca un ingrediente'" [value]="texto()" (input)="texto.set($any($event.target).value)" (keydown.enter)="ir()">
        </label>
      </header>
      <p class="n-solo-lector" role="status">{{ texto() ? (hallados().length ? plural(hallados().length, 'ingrediente encontrado', 'ingredientes encontrados') : 'Ningún ingrediente con ese nombre') : '' }}</p>
      <ul class="corrido n-marco" #lista (mouseleave)="senalado.set(null)">
        @for (i of ingredientes(); track i.slug) {
          <li [class.fuera]="texto() && !coincide(i.slug)" [class.va]="activo() === i.slug"><a #nombre [attr.data-slug]="i.slug" [routerLink]="['/ingrediente', i.slug]" (mouseenter)="senalado.set(i.slug)" (focus)="senalado.set(i.slug)" (blur)="senalado.set(null)">{{ i.nombre }}<small><span class="n-solo-lector">, en </span>{{ i.total }}<span class="pal"> {{ i.total === 1 ? 'producto' : 'productos' }}</span></small></a><span class="coma">{{ $last ? '.' : ', ' }}</span></li>
        }
      </ul>
      @if (texto() && !hallados().length) { <p class="n-marco n-cuerpo nada">Ningún producto de la tienda dice llevar «{{ texto() }}».</p> }
    <div class="fila" [class.eligiendo]="activo()" aria-hidden="true">
      @for (v of productos(); track v.clave) {
        <span [nTono]="v.tono" [class.lo-lleva]="llevan().has(v.clave)"><n-imagen [imagen]="v.imagen" alt="" apoyo="50% 100%" /></span>
      }
    </div>
    </section>
  `,
  styleUrl: './ingredientes.component.css',
})
export class IngredientesComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private router = inject(Router);
  private nombres = viewChildren<ElementRef<HTMLElement>>('nombre');

  protected readonly plural = plural;
  protected readonly cabeza = computed(() => this.contenido.seccion('ingredientes', 'cabecera'));
  protected readonly ingredientes = this.catalogo.ingredientes;
  protected readonly productos = this.catalogo.belleza;
  protected readonly texto = signal('');
  protected readonly senalado = signal<string | null>(null);
  private leyendo = signal<string | null>(null);

  protected readonly hallados = computed(() => {
    const t = normalizar(this.texto());
    return t ? this.ingredientes().filter((i) => [i.nombre, ...i.terminos].some((x) => normalizar(x).includes(t))) : [];
  });
  protected readonly activo = computed(() => this.senalado() ?? (this.texto() ? this.hallados()[0]?.slug ?? null : this.leyendo()));
  protected readonly llevan = computed(() => {
    const a = this.activo();
    return new Set(a ? this.productos().filter((v) => v.belleza!.ingredientesSlugs.includes(a)).map((v) => v.clave) : []);
  });
  protected coincide(slug: string) { return this.hallados().some((i) => i.slug === slug); }
  protected ir() { const i = this.hallados()[0]; if (i) void this.router.navigate(['/ingrediente', i.slug]); }

  constructor() {
    usarSeo('ingredientes');
    usarEncabezado({ tono: '#E3D8CB' });
    eventoVerPagina('Ingredientes');
    let cuadro = 0;
    const leer = () => {
      cuadro = 0;
      if (!matchMedia('(hover: none), (max-width: 860px)').matches) { this.leyendo.set(null); return; }
      const y = innerHeight * 0.4;
      let mejor: string | null = null, d = innerHeight * 0.3;
      for (const n of this.nombres()) {
        const r = n.nativeElement.getClientRects()[0];
        if (!r) continue;
        const lejos = Math.abs((r.top + r.bottom) / 2 - y);
        if (lejos < d) { d = lejos; mejor = n.nativeElement.dataset['slug'] ?? null; }
      }
      this.leyendo.set(mejor);
    };
    const pedir = () => { cuadro ||= requestAnimationFrame(leer); };
    afterNextRender(() => { addEventListener('scroll', pedir, { passive: true }); pedir(); });
    inject(DestroyRef).onDestroy(() => { removeEventListener('scroll', pedir); cancelAnimationFrame(cuadro); });
  }
}
