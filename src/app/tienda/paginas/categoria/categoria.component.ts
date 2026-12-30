import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { Disponibilidad, rangoRegalo } from '../../nucleo/filtros';
import { NO_SE, PielService, rangoPiel } from '../../nucleo/piel.service';
import { RegaloService } from '../../nucleo/regalo.service';
import { RutinasService } from '../../nucleo/rutinas';
import { alternar, plural } from '../../nucleo/texto';
import { BotonComponent, ConfianzaComponent, FiltrosActivosComponent, MigasComponent, PanelFiltrosComponent, PielPuestaComponent, PromocionesPerfumesComponent, TarjetaProductoComponent, usarSeo } from '../../ui';
import { BarraListaComponent } from '../catalogo/partes/barra-lista.component';
import { CompararComponent } from '../catalogo/partes/comparar.component';
import { hoyPrimero } from '../catalogo/partes/estante';
import { FranjaPerfumesComponent } from '../catalogo/partes/franja-perfumes.component';
import { ListaBellezaComponent } from '../catalogo/partes/lista-belleza.component';
import { ListaPerfumesComponent } from '../catalogo/partes/lista-perfumes.component';
import { PacksComponent } from '../catalogo/partes/packs.component';
import { RutinaComponent } from '../rutinas/partes/rutina.component';

/** Categoría: nombre, cuántos hay y su lista. En Perfumes, además, cómo se piden hoy y las promociones. */
@Component({
  selector: 'n-categoria',
  imports: [
    BarraListaComponent, BotonComponent, CompararComponent, ConfianzaComponent, FiltrosActivosComponent, FranjaPerfumesComponent, ListaBellezaComponent, ListaPerfumesComponent, MigasComponent,
    PacksComponent, PanelFiltrosComponent, PielPuestaComponent, PromocionesPerfumesComponent, RouterLink, RutinaComponent, TarjetaProductoComponent,
  ],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categoria.component.html',
  styleUrls: ['../catalogo/listas.css', './categoria.component.css'],
})
export class CategoriaComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly lista = inject(ListadoCatalogo);
  private contenido = inject(ContenidoService);
  protected readonly regalo = inject(RegaloService);
  /** Para quién es, solo si hay de los dos en la lista de hoy. */
  protected readonly generos = computed(() => {
    const hay = new Set(this.catalogo.perfumes().map((v) => v.perfume?.category));
    return ([['women', 'para_ella'], ['men', 'para_el']] as const).filter(([g]) => hay.has(g)).map(([valor, k]) => ({ valor, texto: this.contenido.t(k) }));
  });
  protected readonly regaloTexto = computed(() => this.contenido.t('regalo_desde_perfumes'));

  protected readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly actual = computed(() => this.catalogo.categoria(this.slug()));
  protected readonly dePerfumes = computed(() => this.slug() === 'perfumes');
  protected readonly textos = computed(() => this.contenido.seccion('categoria', 'productos').textos);
  protected readonly otrasSeccion = computed(() => this.contenido.seccion('categoria', 'otras'));
  protected readonly otras = computed(() => this.catalogo.categorias().filter((c) => c.slug !== this.slug()));
  protected readonly migas = computed(() => [{ texto: 'Productos', ruta: '/catalogo' }, { texto: this.actual()?.nombre ?? '' }]);

  private rutinas = inject(RutinasService);
  private piel = inject(PielService);
  /** Después de la lista, con qué se usa. Con una piel puesta ya salió la suya dentro de la lista larga. */
  protected readonly rutina = computed(() => (this.dePerfumes() ? null : this.rutinas.deCategoria(this.slug(), this.piel.piel())));
  /** Quien eligió su piel busca productos sueltos: la rutina va resumida. */
  protected readonly conPiel = computed(() => !!this.piel.piel());
  /** Con la piel elegida, esa misma rutina ya va resumida dentro de la lista. */
  protected readonly rutinaEnLista = computed(() => !this.lista.activos() && !!this.rutina() && this.rutinas.enLista(this.piel.piel(), this.slug())?.slug === this.rutina()!.slug);
  protected readonly tituloRutina = computed(() => this.rutinas.t('en_categoria'));

  /** Categoría corta (menos de 6): cuatro más, uno de cada otra categoría, que sirvan a esa piel. Rotulados aparte; no cuentan en «4 productos». */
  protected readonly deOtras = computed(() => {
    const c = this.slug(), piel = this.piel.piel() ?? NO_SE, ya = new Set(this.rutina()?.piezas.map((x) => x.v.clave));
    if (this.dePerfumes() || this.lista.activos() || this.lista.total() >= 6) return [];
    const posibles = this.catalogo.belleza().filter((v) => v.categoria !== c && !ya.has(v.clave) && v.accion.tipo === 'agregar');
    return alternar([...posibles].sort((a, b) => rangoPiel(a.belleza, piel) - rangoPiel(b.belleza, piel) || (a.precio.valor ?? 0) - (b.precio.valor ?? 0)), (v) => v.categoria).slice(0, 4);
  });

  /** Se ordena todo antes de cortar por tandas: si no, lo de hoy quedaría repartido. */
  protected readonly productos = computed(() => (this.dePerfumes()
    ? hoyPrimero(this.lista.resultados(), this.catalogo.encargoAbierto())
    : this.lista.resultados()).slice(0, this.lista.mostrados().length));
  protected readonly cuantos = computed(() => {
    const n = this.lista.verPromociones() ? this.catalogo.promociones().length : this.lista.total();
    if (!n) return '';
    return this.lista.verPromociones() ? plural(n, 'promoción', 'promociones') : this.dePerfumes() ? plural(n, 'perfume', 'perfumes') : plural(n, 'producto', 'productos');
  });

  /** El único filtro es el de entrega, que ya se ve marcado en su botón: no se repite como etiqueta. */
  protected readonly soloEntrega = computed(() => this.dePerfumes() && this.lista.activos() === 1 && this.lista.filtros().disponibilidad !== 'todas');

  /** Se dice que van primero los que sirven a cualquier piel, solo si hay de los dos. */
  protected readonly regaloPrimero = computed(() => {
    const l = this.lista.regaloPrimero() ? this.lista.resultados() : [], r = l.map((v) => (v.belleza ? rangoRegalo(v.belleza) : 0));
    return r[0] === 0 && r.at(-1)! > 0 ? this.contenido.t('regalo_primero') : '';
  });
  protected readonly filtrosAbiertos = signal(false);
  /** «¿Cuál elegir?»: cerrado al llegar a cada categoría. Solo belleza: sus fichas dicen piel y en qué se diferencian. */
  protected readonly comparando = linkedSignal(() => { this.slug(); return false; });
  protected readonly comparables = computed(() => (this.dePerfumes() ? [] : this.lista.resultados().filter((v) => v.belleza?.distinto)));

  constructor() {
    usarSeo('categoria', () => this.actual()?.nombre ?? '');
    this.lista.conectarUrl();
    effect(() => {
      const s = this.slug();
      untracked(() => {
        this.lista.base.set(s === 'perfumes' ? { tipo: 'perfume', categorias: [] } : { categorias: [s] });
        const n = this.actual()?.nombre;
        if (n) eventoVerPagina(n);
        if (s === 'perfumes') this.regalo.vioPerfumes.set(true);
      });
    });
  }

  protected entrega(d: Disponibilidad) { this.lista.cambiar({ disponibilidad: d }); }
}
