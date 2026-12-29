import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { plural } from '../../nucleo/texto';
import { BotonComponent, MigasComponent, TarjetaProductoComponent, usarSeo } from '../../ui';

const POR_TANDA = 24;

/** Productos de una marca. */
@Component({
  selector: 'n-marca',
  imports: [BotonComponent, MigasComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as m) {
      <header class="cabeza n-marco">
        <n-migas [pasos]="[{ texto: 'Productos', ruta: '/catalogo' }, { texto: m.nombre }]" />
        <h1 class="n-t2">{{ m.nombre }}</h1>
        <p class="n-cuerpo">{{ m.texto || plural(m.total, 'producto', 'productos') + ' en la tienda.' }}</p>
      </header>
      <div class="n-estante">@for (v of lista().slice(0, hasta()); track v.clave) { <n-tarjeta [producto]="v" /> }</div>
      @if (lista().length > hasta()) { <div class="n-marco mas"><button nBoton="linea" type="button" (click)="hasta.set(hasta() + tanda)">Ver más</button><span>{{ hasta() }} de {{ lista().length }}</span></div> }
      @if (s('otras').visible) {
        <section class="otras n-marco"><h2 class="n-t3">{{ s('otras').titulo }}</h2>
          <ul>@for (o of otras(); track o.slug) { <li><a [routerLink]="['/marca', o.slug]">{{ o.nombre }}</a></li> }</ul>
        </section>
      }
    } @else if (!cargando()) {
      <div class="n-marco falta"><h1 class="n-t2">No tenemos esa marca</h1><p class="n-cuerpo">Puede que el enlace sea antiguo o que ya no la tengamos.</p><a nBoton routerLink="/catalogo">Ver productos</a></div>
    } @else { <div class="falta" aria-busy="true"></div> }
  `,
  styleUrl: './marca.component.css',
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
