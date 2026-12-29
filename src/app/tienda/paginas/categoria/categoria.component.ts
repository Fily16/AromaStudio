import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { Disponibilidad, OrdenCatalogo } from '../../nucleo/filtros';
import { VistaProducto } from '../../nucleo/modelos';
import { ViajaDirective } from '../../movimiento';
import {
  AgregarComponent, AvisosService, BotonComponent, FavoritoComponent, CompararComponent, FiltrosActivosComponent, ImagenComponent, MigasComponent, PanelFiltrosComponent,
  tintaSobre, tonoLegible, usarEncabezado, usarSeo,
} from '../../ui';
import { BandejaCajaComponent } from '../catalogo/partes/bandeja-caja.component';
import { CambiaCajaComponent } from '../catalogo/partes/cambia-caja.component';
import { altoEnRepisa, conPrecioDeCaja, hoyPrimero, sinFondo } from '../catalogo/partes/estante';
import { EstanteVivoComponent } from '../catalogo/partes/estante-vivo.component';
import { PanelPerfumesComponent } from '../catalogo/partes/panel-perfumes.component';
import { FranjaPerfumesComponent } from '../catalogo/partes/franja-perfumes.component';

/** Categoría: la repisa. Todos los envases parados en la misma tabla, con su etiqueta de precio en el canto, como en una tienda. */
@Component({
  selector: 'n-categoria',
  imports: [
    AgregarComponent, BandejaCajaComponent, BotonComponent, CambiaCajaComponent, CompararComponent, EstanteVivoComponent, FavoritoComponent, FiltrosActivosComponent,
    FranjaPerfumesComponent, PanelPerfumesComponent, ImagenComponent, MigasComponent, PanelFiltrosComponent, RouterLink, ViajaDirective,
  ],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categoria.component.html',
  styleUrl: './categoria.component.css',
})
export class CategoriaComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly lista = inject(ListadoCatalogo);
  protected readonly bolsa = inject(BolsaService);
  private contenido = inject(ContenidoService);
  private caja = inject(CajaService);
  private avisos = inject(AvisosService);

  protected readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly actual = computed(() => this.catalogo.categoria(this.slug()));
  protected readonly dePerfumes = computed(() => this.slug() === 'perfumes');
  protected readonly textos = computed(() => this.contenido.seccion('categoria', 'productos').textos);
  protected readonly otrasSeccion = computed(() => this.contenido.seccion('categoria', 'otras'));
  protected readonly otras = computed(() => this.catalogo.categorias().filter((c) => c.slug !== this.slug()).map((c) => ({
    ...c, tono: tonoLegible(this.catalogo.productos().find((v) => v.categoria === c.slug)?.tono ?? '#EAE3DB'),
  })));

  /** Los envases de la repisa. En perfumes, solo los que tienen foto recortada: los demás están abajo. */
  protected readonly repisa = computed<VistaProducto[]>(() => {
    const t = this.caja.tamano();
    const todos = this.catalogo.productos().filter((v) => v.categoria === this.slug());
    if (!this.dePerfumes()) return todos.map((v) => conPrecioDeCaja(v, t));
    const fuera = this.contenido.tienda().perfumes.noDestacar;
    return [...this.catalogo.destacadosPerfumes(), ...todos.filter((v) => !fuera.includes(v.perfume?.id ?? 0))]
      .filter((v, i, l) => sinFondo(v) && l.findIndex((x) => x.clave === v.clave) === i).slice(0, 12);
  });
  /** El envase señalado (computadora) o centrado (celular). Vuelve al primero al cambiar de categoría. */
  protected readonly indice = linkedSignal({ source: this.slug, computation: () => 0 });
  protected readonly activo = computed(() => this.repisa()[Math.min(this.indice(), this.repisa().length - 1)] ?? null);
  protected readonly tono = computed(() => tonoLegible(this.dePerfumes() ? '#E3D8CB' : this.activo()?.tono ?? '#EAE3DB'));
  protected readonly letra = computed(() => tintaSobre(this.tono()));
  protected readonly migas = computed(() => [{ texto: 'Catálogo', ruta: '/catalogo' }, { texto: this.actual()?.nombre ?? '' }]);

  /** Se ordena todo antes de cortar por tandas: si no, lo de hoy quedaría repartido. */
  protected readonly perfumes = computed(() => hoyPrimero(this.lista.resultados(), this.catalogo.encargoAbierto()).slice(0, this.lista.mostrados().length));

  protected readonly filtrosAbiertos = signal(false);
  protected readonly orden: { valor: OrdenCatalogo; texto: string }[] = [
    { valor: 'relevancia', texto: 'Destacados' }, { valor: 'precio-asc', texto: 'Precio: de menor a mayor' }, { valor: 'precio-desc', texto: 'Precio: de mayor a menor' },
    { valor: 'nuevos', texto: 'Novedades' }, { valor: 'nombre', texto: 'Nombre, de la A a la Z' },
  ];

  private tabla = viewChild<ElementRef<HTMLElement>>('tabla');
  private cuadro = 0;
  protected readonly desliza = signal(false);

  constructor() {
    const tema = usarEncabezado({});
    usarSeo('categoria', () => this.actual()?.nombre ?? '');
    this.lista.conectarUrl();
    effect(() => {
      const s = this.slug();
      untracked(() => {
        this.lista.base.set(s === 'perfumes' ? { tipo: 'perfume', categorias: [] } : { categorias: [s] });
        this.tabla()?.nativeElement.scrollTo({ left: 0 });
        const n = this.actual()?.nombre;
        if (n) eventoVerPagina(n);
      });
    });
    effect(() => tema({ tono: this.actual() ? this.tono() : null }));

    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const mirar = () => { const el = this.tabla()?.nativeElement; if (el) this.desliza.set(el.scrollWidth > el.clientWidth + 4); };
      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(mirar) : null;
      const el = this.tabla()?.nativeElement;
      if (el) ro?.observe(el);
      mirar();
      salir.onDestroy(() => { ro?.disconnect(); cancelAnimationFrame(this.cuadro); });
    });
    effect(() => { this.repisa(); setTimeout(() => { const el = this.tabla()?.nativeElement; if (el) this.desliza.set(el.scrollWidth > el.clientWidth + 4); }); });
  }

  protected alto(v: VistaProducto) { return altoEnRepisa(v.imagen); }
  protected senalar(i: number) { if (matchMedia('(min-width: 701px)').matches) this.indice.set(i); }

  /** Celular: el envase del centro manda. */
  protected alDeslizar() {
    this.cuadro ||= requestAnimationFrame(() => {
      this.cuadro = 0;
      const el = this.tabla()?.nativeElement;
      if (!el || matchMedia('(min-width: 701px)').matches) return;
      const c = el.scrollLeft + el.clientWidth / 2;
      const li = [...el.querySelectorAll<HTMLElement>('li')];
      let mejor = 0;
      li.forEach((x, i) => { if (Math.abs(x.offsetLeft + x.offsetWidth / 2 - c) < Math.abs(li[mejor].offsetLeft + li[mejor].offsetWidth / 2 - c)) mejor = i; });
      if (mejor !== this.indice()) this.indice.set(mejor);
    });
  }
  protected mover(d: number) {
    const el = this.tabla()?.nativeElement;
    el?.scrollBy({ left: d * Math.max(200, el.clientWidth * (el.clientWidth < 701 ? 0.62 : 0.5)), behavior: 'smooth' });
  }

  protected agregar(v: VistaProducto) {
    this.avisos.mostrar(this.bolsa.agregar(v), v.estado === 'caja' ? { texto: 'Ver mi caja', ruta: '/arma-tu-caja' } : { texto: 'Ver pedido', ruta: '/cart' });
  }
  protected ordenar(ev: Event) { this.lista.cambiar({ orden: (ev.target as HTMLSelectElement).value as OrdenCatalogo }); }
  protected entrega(d: Disponibilidad) { this.lista.cambiar({ disponibilidad: d }); }
}
