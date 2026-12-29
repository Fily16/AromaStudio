import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { plural } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent, MigasComponent, TarjetaProductoComponent, TonoDirective, usarSeo } from '../../ui';

const POR_TANDA = 24;

/** La paleta: una franja por producto, en su color; el nombre de la marca encima, de lado a lado. */
@Component({
  selector: 'n-marca',
  imports: [BotonComponent, ImagenComponent, MigasComponent, RouterLink, TarjetaProductoComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as m) {
      <section class="cabeza">
        <div class="alto n-marco"><n-migas [pasos]="[{ texto: 'Marcas', ruta: '/marcas' }, { texto: m.nombre }]" /></div>
        <h1 [style.--letras]="letras()">{{ m.nombre }}</h1>
        <div class="paleta">
          @for (v of franjas(); track v.clave) {
            <a [routerLink]="v.ruta" [nTono]="v.tono" [attr.aria-label]="v.nombreCorto"><n-imagen [imagen]="v.imagen" alt="" prioridad apoyo="50% 100%" /><span aria-hidden="true">{{ v.nombreCorto }}</span></a>
          }
        </div>
        <p class="n-marco n-cuerpo">{{ m.texto || plural(m.total, 'producto', 'productos') + ' en la tienda.' }}</p>
      </section>
      <div class="n-estante">@for (v of lista().slice(0, hasta()); track v.clave) { <n-tarjeta [producto]="v" /> }</div>
      @if (lista().length > hasta()) { <div class="n-marco mas"><button nBoton="linea" type="button" (click)="hasta.set(hasta() + tanda)">Ver más</button><span>{{ hasta() }} de {{ lista().length }}</span></div> }
      @if (s('otras').visible) {
        <section class="otras n-marco"><h2 class="n-t3">{{ s('otras').titulo }}</h2>
          <p class="n-t2">@for (o of otras(); track o.slug) { <a [routerLink]="['/marca', o.slug]">{{ o.nombre }}</a>{{ $last ? '.' : ', ' }} }</p>
        </section>
      }
    } @else if (!cargando()) {
      <div class="n-marco falta"><h1 class="n-t1">No tenemos esa marca</h1><p class="n-cuerpo">Puede que el enlace sea antiguo o que ya no la tengamos.</p><a nBoton routerLink="/marcas">Ver marcas</a></div>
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
  protected readonly franjas = computed(() => this.lista().slice(0, 6));
  protected readonly letras = computed(() => Math.max(5, this.actual()?.nombre.length ?? 8));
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
