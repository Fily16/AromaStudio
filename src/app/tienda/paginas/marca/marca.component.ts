import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { plural } from '../../nucleo/texto';
import { BotonComponent, ConfianzaComponent, MigasComponent, TarjetaProductoComponent, usarSeo } from '../../ui';

const POR_TANDA = 24;

/** Productos de una marca. */
@Component({
  selector: 'n-marca',
  imports: [BotonComponent, ConfianzaComponent, MigasComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as m) {
      <div class="cabeza n-marco">
        <n-migas [pasos]="[{ texto: 'Productos', ruta: '/catalogo' }, { texto: m.nombre }]" />
        <h1 class="n-t1">{{ m.nombre }}</h1>
        <p class="cuantos">{{ plural(m.total, 'producto', 'productos') }}</p>
        @if (m.texto) { <p class="sobre">{{ m.texto }}</p> }
      </div>
      <n-confianza class="n-marco" [stock]="!m.belleza" />
      <h2 class="n-solo-lector">Productos</h2>
      <div class="n-estante lista">@for (v of lista().slice(0, hasta()); track v.clave; let i = $index) { <n-tarjeta [producto]="v" [prioridad]="i < 4" /> }</div>
      @if (lista().length > hasta()) { <div class="mas"><span class="n-nota">Viste {{ hasta() }} de {{ lista().length }}</span><button nBoton="linea" type="button" (click)="hasta.set(hasta() + tanda)">Ver más</button></div> }
      @if (s('otras').visible) {
        <nav class="otras n-bloque n-marco" [attr.aria-label]="s('otras').titulo"><h2 class="n-t3">{{ s('otras').titulo }}</h2>
          <ul>@for (o of otras(); track o.slug) { <li><a [routerLink]="['/marca', o.slug]">{{ o.nombre }}</a></li> }</ul>
        </nav>
      }
    } @else if (!cargando()) {
      <section class="n-marco nada"><h1 class="n-t1">No tenemos esa marca</h1><p class="n-cuerpo">Puede que el enlace sea antiguo o que ya no la tengamos.</p><a nBoton routerLink="/catalogo">Ver productos</a></section>
    } @else { <div class="espera" aria-busy="true"></div> }
  `,
  styleUrls: ['../catalogo/listas.css', './marca.component.css'],
})
export class MarcaComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly tanda = POR_TANDA;
  protected readonly plural = plural;
  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly cargando = computed(() => this.catalogo.estadoPerfumes() === 'cargando');
  protected readonly actual = computed(() => this.catalogo.marca(this.slug()));
  protected readonly lista = computed(() => this.catalogo.productos().filter((v) => v.marcaSlug === this.slug()));
  protected readonly hasta = linkedSignal(() => { this.slug(); return POR_TANDA; });
  protected readonly otras = computed(() => {
    const m = this.actual();
    return this.catalogo.marcas().filter((o) => o.slug !== m?.slug && (m?.belleza ? o.belleza : o.perfumes)).slice(0, 12);
  });
  protected s(id: string) { return this.contenido.seccion('marca', id); }
  constructor() {
    usarSeo('marca', () => this.actual()?.nombre ?? '');
    let vista = '';
    effect(() => { const m = this.actual(); if (m && m.slug !== vista) { vista = m.slug; eventoVerPagina(m.nombre); } });
  }
}
