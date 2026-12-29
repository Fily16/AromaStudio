import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoBuscar, eventoVerPagina } from '../../nucleo/eventos';
import { Disponibilidad, FILTROS_VACIOS, OrdenCatalogo } from '../../nucleo/filtros';
import { BotonComponent, FiltrosActivosComponent, PanelFiltrosComponent, TarjetaProductoComponent, usarSeo } from '../../ui';
import { hoyPrimero } from './partes/estante';
import { FranjaPerfumesComponent } from './partes/franja-perfumes.component';
import { PanelPerfumesComponent } from './partes/panel-perfumes.component';
import { PacksComponent } from './partes/packs.component';

const TANDA = 24;

/** Todos los productos: filtros, orden y la lista. Primero belleza y después perfumes, que se piden distinto. */
@Component({
  selector: 'n-catalogo',
  imports: [
    BotonComponent, FiltrosActivosComponent, FranjaPerfumesComponent, PacksComponent, PanelFiltrosComponent, PanelPerfumesComponent, RouterLink,
    TarjetaProductoComponent,
  ],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogo.component.html',
  styleUrl: './catalogo.component.css',
})
export class CatalogoComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly lista = inject(ListadoCatalogo);
  private contenido = inject(ContenidoService);
  protected readonly f = this.lista.filtros;

  protected readonly cabecera = computed(() => this.contenido.seccion('catalogo', 'cabecera'));
  protected readonly textos = computed(() => this.contenido.seccion('catalogo', 'resultados').textos);
  protected readonly editar = computed(() => this.contenido.seccion('catalogo', 'editar-pedido'));

  protected readonly filtrosAbiertos = signal(false);
  private readonly tandaB = signal(1);
  private readonly tandaP = signal(1);

  protected readonly orden: { valor: OrdenCatalogo; texto: string }[] = [
    { valor: 'relevancia', texto: 'Destacados' }, { valor: 'precio-asc', texto: 'Precio: de menor a mayor' }, { valor: 'precio-desc', texto: 'Precio: de mayor a menor' },
    { valor: 'nuevos', texto: 'Novedades' }, { valor: 'nombre', texto: 'Nombre, de la A a la Z' },
  ];

  /* La belleza y los perfumes se piden distinto: nunca se mezclan en la lista, tampoco al ordenar. */
  private readonly todaBelleza = computed(() => this.lista.resultados().filter((v) => v.tipo === 'belleza'));
  private readonly todosPerfumes = computed(() => hoyPrimero(this.lista.resultados().filter((v) => v.tipo === 'perfume'), this.catalogo.encargoAbierto()));
  protected readonly belleza = computed(() => this.todaBelleza().slice(0, TANDA * this.tandaB()));
  protected readonly perfumes = computed(() => this.todosPerfumes().slice(0, TANDA * this.tandaP()));
  protected readonly quedanB = computed(() => this.todaBelleza().length - this.belleza().length);
  protected readonly quedanP = computed(() => this.todosPerfumes().length - this.perfumes().length);

  /** Sin filtros ni orden no hace falta decir cuántos hay. */
  protected readonly paseando = computed(() => !this.lista.activos() && !this.f().texto.trim() && this.f().orden === 'relevancia');

  /** ¿Los filtros puestos dejan fuera a los perfumes por definición? (un paso, un ingrediente, solo belleza…) */
  private readonly soloBelleza = computed(() => {
    const f = this.f();
    return f.tipo === 'belleza' || !!f.pasos.length || !!f.ingredientes.length || !!f.texturas.length
      || (!!f.categorias.length && !f.categorias.includes('perfumes'));
  });
  protected readonly verPerfumes = computed(() =>
    !this.lista.verPromociones() && !this.soloBelleza() && (this.todosPerfumes().length > 0 || this.catalogo.estadoPerfumes() !== 'listo'));
  protected readonly vacio = computed(() =>
    !this.lista.verPromociones() && !this.lista.total() && (this.soloBelleza() || this.catalogo.estadoPerfumes() === 'listo'));
  protected readonly esqueletos = Array.from({ length: 8 }, (_, i) => i);

  protected readonly enPerfumes = computed(() => { const f = this.f(); return f.tipo === 'perfume' || (f.categorias.length === 1 && f.categorias[0] === 'perfumes'); });

  /** Desde aquí empiezan los que solo se podrán encargar cuando abra (-1 si no hay corte). */
  protected readonly corte = computed(() => {
    if (this.catalogo.encargoAbierto()) return -1;
    return this.perfumes().findIndex((v) => v.estado === 'encargo-cerrado');
  });
  protected readonly textosPerfumes = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos);

  private barra = viewChild<ElementRef<HTMLElement>>('barra');
  private espera: ReturnType<typeof setTimeout> | undefined;
  private esperaEvento: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    usarSeo('catalogo');
    this.lista.conectarUrl();
    eventoVerPagina('Catálogo');
    let primera = true;
    effect(() => {
      this.f();
      if (primera) { primera = false; return; }
      untracked(() => {
        this.tandaB.set(1);
        this.tandaP.set(1);
        this.alInicio();
      });
    });
  }

  /** Si ya bajó por la lista, un filtro nuevo lo devuelve al primer resultado (la barra queda arriba). */
  private alInicio() {
    const el = this.barra()?.nativeElement;
    if (!el || typeof scrollTo !== 'function') return;
    const arriba = el.offsetTop - parseFloat(getComputedStyle(el).top || '0');
    if (scrollY > arriba + 40) scrollTo({ top: arriba, behavior: 'instant' });
  }

  protected entrega(d: Disponibilidad) { this.lista.cambiar(d === 'todas' ? { disponibilidad: d } : { disponibilidad: d, tipo: 'perfume', categorias: [] }); }
  protected ordenar(ev: Event) { this.lista.cambiar({ orden: (ev.target as HTMLSelectElement).value as OrdenCatalogo }); }
  protected masBelleza() { this.tandaB.update((n) => n + 1); }
  protected masPerfumes() { this.tandaP.update((n) => n + 1); }
  protected limpiar() { this.lista.cambiar(FILTROS_VACIOS); }
  protected destino(i: number) { return this.contenido.destino(this.editar().acciones[i]); }

  /** Búsqueda dentro del catálogo: filtra al dejar de escribir y avisa a los píxeles una sola vez. */
  protected escribir(ev: Event) {
    const texto = (ev.target as HTMLInputElement).value;
    clearTimeout(this.espera);
    clearTimeout(this.esperaEvento);
    this.espera = setTimeout(() => this.lista.cambiar({ texto }), 220);
    this.esperaEvento = setTimeout(() => eventoBuscar(texto), 900);
  }
}
