import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { Disponibilidad, OrdenCatalogo } from '../../nucleo/filtros';
import {
  BotonComponent, FiltrosActivosComponent, MigasComponent, PanelFiltrosComponent, TarjetaProductoComponent, usarSeo,
} from '../../ui';
import { hoyPrimero } from '../catalogo/partes/estante';
import { FranjaPerfumesComponent } from '../catalogo/partes/franja-perfumes.component';
import { PanelPerfumesComponent } from '../catalogo/partes/panel-perfumes.component';

/** Categoría: nombre, qué trae y su lista. En Perfumes, además, entrega o encargo, filtros y orden. */
@Component({
  selector: 'n-categoria',
  imports: [
    BotonComponent, FiltrosActivosComponent, FranjaPerfumesComponent, MigasComponent, PanelFiltrosComponent, PanelPerfumesComponent, RouterLink,
    TarjetaProductoComponent,
  ],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categoria.component.html',
  styleUrl: './categoria.component.css',
})
export class CategoriaComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly lista = inject(ListadoCatalogo);
  private contenido = inject(ContenidoService);

  protected readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly actual = computed(() => this.catalogo.categoria(this.slug()));
  protected readonly dePerfumes = computed(() => this.slug() === 'perfumes');
  protected readonly textos = computed(() => this.contenido.seccion('categoria', 'productos').textos);
  protected readonly textosPerfumes = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos);
  protected readonly otrasSeccion = computed(() => this.contenido.seccion('categoria', 'otras'));
  protected readonly otras = computed(() => this.catalogo.categorias().filter((c) => c.slug !== this.slug()));
  protected readonly migas = computed(() => [{ texto: 'Productos', ruta: '/catalogo' }, { texto: this.actual()?.nombre ?? '' }]);

  /** Se ordena todo antes de cortar por tandas: si no, lo de hoy quedaría repartido. */
  protected readonly productos = computed(() => (this.dePerfumes()
    ? hoyPrimero(this.lista.resultados(), this.catalogo.encargoAbierto())
    : this.lista.resultados()).slice(0, this.lista.mostrados().length));
  /** Desde aquí empiezan los que solo se podrán encargar cuando abra (-1 si no hay corte). */
  protected readonly corte = computed(() => (this.catalogo.encargoAbierto() ? -1 : this.productos().findIndex((v) => v.estado === 'encargo-cerrado')));

  protected readonly filtrosAbiertos = signal(false);
  protected readonly orden: { valor: OrdenCatalogo; texto: string }[] = [
    { valor: 'relevancia', texto: 'Destacados' }, { valor: 'precio-asc', texto: 'Precio: de menor a mayor' }, { valor: 'precio-desc', texto: 'Precio: de mayor a menor' },
    { valor: 'nuevos', texto: 'Novedades' }, { valor: 'nombre', texto: 'Nombre, de la A a la Z' },
  ];

  constructor() {
    usarSeo('categoria', () => this.actual()?.nombre ?? '');
    this.lista.conectarUrl();
    effect(() => {
      const s = this.slug();
      untracked(() => {
        this.lista.base.set(s === 'perfumes' ? { tipo: 'perfume', categorias: [] } : { categorias: [s] });
        const n = this.actual()?.nombre;
        if (n) eventoVerPagina(n);
      });
    });
  }

  protected ordenar(ev: Event) { this.lista.cambiar({ orden: (ev.target as HTMLSelectElement).value as OrdenCatalogo }); }
  protected entrega(d: Disponibilidad) { this.lista.cambiar({ disponibilidad: d }); }
}
