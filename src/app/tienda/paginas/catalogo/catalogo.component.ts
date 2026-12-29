import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoBuscar, eventoVerPagina } from '../../nucleo/eventos';
import { usarPrevia } from '../../movimiento';
import { TexturaRenderService } from '../materia/textura-render.service';
import { Disponibilidad, FILTROS_VACIOS, OrdenCatalogo } from '../../nucleo/filtros';
import { VistaProducto } from '../../nucleo/modelos';
import {
  BotonComponent, FiltrosActivosComponent, ImagenComponent, PanelFiltrosComponent, usarEncabezado, usarSeo,
} from '../../ui';
import { BandejaCajaComponent } from './partes/bandeja-caja.component';
import { CambiaCajaComponent } from './partes/cambia-caja.component';
import { altoEnRepisa, hoyPrimero } from './partes/estante';
import { elegirCasillas } from './partes/casillas';
import { CADA, CasillaDoble, EstanteVivoComponent } from './partes/estante-vivo.component';
import { FranjaPerfumesComponent } from './partes/franja-perfumes.component';
import { PanelPerfumesComponent } from './partes/panel-perfumes.component';
import { PacksComponent } from './partes/packs.component';

interface Repisa { slug: string; nombre: string; total: number; activa: boolean; tono: string; envases: VistaProducto[] }
const TANDA = 24;

/** Catálogo: el estante. Arriba se elige la repisa (categoría); los precios siguen a la caja de 6 o 12 que se está armando. */
@Component({
  selector: 'n-catalogo',
  imports: [
    BandejaCajaComponent, BotonComponent, CambiaCajaComponent, EstanteVivoComponent, FiltrosActivosComponent, FranjaPerfumesComponent, ImagenComponent,
    PacksComponent, PanelFiltrosComponent, PanelPerfumesComponent, RouterLink,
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
  private render = inject(TexturaRenderService);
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

  /* La belleza y los perfumes se piden distinto: nunca se mezclan en el estante, tampoco al ordenar. */
  private readonly todaBelleza = computed(() => this.lista.resultados().filter((v) => v.tipo === 'belleza'));
  private readonly todosPerfumes = computed(() => hoyPrimero(this.lista.resultados().filter((v) => v.tipo === 'perfume'), this.catalogo.encargoAbierto()));
  protected readonly belleza = computed(() => this.todaBelleza().slice(0, TANDA * this.tandaB()));
  protected readonly perfumes = computed(() => this.todosPerfumes().slice(0, TANDA * this.tandaP() - (this.paseando() ? TANDA / 2 : 0)));
  protected readonly quedanB = computed(() => this.todaBelleza().length - this.belleza().length);
  protected readonly quedanP = computed(() => this.todosPerfumes().length - this.perfumes().length);

  /** Sin filtros ni orden: el estante se puede recorrer con calma y lleva sus casillas de textura. */
  protected readonly paseando = computed(() => !this.lista.activos() && !this.f().texto.trim() && this.f().orden === 'relevancia');

  /** ¿Los filtros puestos dejan fuera a los perfumes por definición? (un paso, un ingrediente, solo belleza…) */
  private readonly soloBelleza = computed(() => {
    const f = this.f();
    return f.tipo === 'belleza' || !!f.pasos.length || !!f.ingredientes.length || !!f.texturas.length || !!f.pieles.length
      || (!!f.categorias.length && !f.categorias.includes('perfumes'));
  });
  protected readonly verPerfumes = computed(() =>
    !this.lista.verPromociones() && !this.soloBelleza() && (this.todosPerfumes().length > 0 || this.catalogo.estadoPerfumes() !== 'listo'));
  protected readonly vacio = computed(() =>
    !this.lista.verPromociones() && !this.lista.total() && (this.soloBelleza() || this.catalogo.estadoPerfumes() === 'listo'));
  protected readonly esqueletos = Array.from({ length: 8 }, (_, i) => i);

  protected readonly enPerfumes = computed(() => { const f = this.f(); return f.tipo === 'perfume' || (f.categorias.length === 1 && f.categorias[0] === 'perfumes'); });

  /** Una repisa por categoría, con un envase suyo parado encima. */
  protected readonly repisas = computed<Repisa[]>(() => {
    const f = this.f();
    const uno = (cat: string) => {
      const de = this.catalogo.productos().filter((v) => v.categoria === cat);
      return cat === 'perfumes' ? this.catalogo.destacadosPerfumes()[0] ?? de[0] : de[0];
    };
    const cats = this.catalogo.categorias().map((c) => {
      const v = uno(c.slug);
      return {
        slug: c.slug, nombre: c.nombre, total: c.total, tono: v?.tono ?? '#EAE3DB', envases: v ? [v] : [],
        activa: c.slug === 'perfumes' ? this.enPerfumes() : f.categorias.includes(c.slug),
      };
    });
    const b = this.catalogo.belleza();
    const todo: Repisa = {
      slug: '', nombre: 'Todo', total: this.catalogo.productos().length, tono: '#BFE3B4', activa: !f.categorias.length && f.tipo === 'todo',
      envases: [b[0], b[14] ?? b[2], b[5] ?? b[1]].filter(Boolean),
    };
    return [todo, ...cats];
  });

  /** Entre los productos: portadas de categoría y macros 3D de textura (solo los renders que ya existen). */
  protected readonly dobles = computed<CasillaDoble[]>(() => {
    if (!this.paseando()) return [];
    const ps = this.belleza();
    const cats = this.catalogo.categorias(), texs = this.catalogo.texturas();
    const lugares = Array.from({ length: Math.floor((ps.length - 1) / CADA) }, (_, i) => CADA * (i + 1));
    return elegirCasillas(ps, lugares, new Set(cats.filter((c) => c.imagen?.src).map((c) => c.slug)), new Set(texs.filter((t) => this.render.fijo(t.slug)).map((t) => t.slug)))
      .map((e): CasillaDoble => {
        const tono = ps[e.vecino].tono;
        if (e.tipo === 'categoria') { const c = cats.find((x) => x.slug === e.slug)!; return { ...e, nombre: c.nombre, texto: c.texto, total: c.total, tono, imagen: c.imagen! }; }
        const t = texs.find((x) => x.slug === e.slug)!;
        return { ...e, nombre: t.nombre, texto: t.texto, total: t.total, tono: this.render.escena(t.slug)?.fondo || tono, imagen: { src: this.render.fijo(t.slug), alt: '', ancho: 1600, alto: 900 } };
      });
  });
  private barra = viewChild<ElementRef<HTMLElement>>('barra');
  private espera: ReturnType<typeof setTimeout> | undefined;
  private esperaEvento: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    usarPrevia();
    usarEncabezado({});
    usarSeo('catalogo');
    this.lista.conectarUrl();
    eventoVerPagina('Catálogo');
    effect(() => { for (const t of this.catalogo.texturas()) if (t.total) untracked(() => this.render.pedir(t.slug)); });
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

  /** Si ya bajó por el estante, un filtro nuevo lo devuelve al primer resultado (la barra queda arriba). */
  private alInicio() {
    const el = this.barra()?.nativeElement;
    if (!el || typeof scrollTo !== 'function') return;
    const arriba = el.offsetTop - parseFloat(getComputedStyle(el).top || '0');
    if (scrollY > arriba + 40) scrollTo({ top: arriba, behavior: 'instant' });
  }

  protected irA(slug: string) {
    if (slug === 'perfumes') this.lista.cambiar({ tipo: 'perfume', categorias: [] });
    else this.lista.cambiar({ tipo: 'todo', categorias: slug ? [slug] : [] });
  }
  protected verDoble(d: CasillaDoble) { if (d.tipo === 'categoria') this.irA(d.slug); else this.lista.cambiar({ texturas: [d.slug] }); }
  protected entrega(d: Disponibilidad) { this.lista.cambiar(d === 'todas' ? { disponibilidad: d } : { disponibilidad: d, tipo: 'perfume', categorias: [] }); }
  protected ordenar(ev: Event) { this.lista.cambiar({ orden: (ev.target as HTMLSelectElement).value as OrdenCatalogo }); }
  protected masBelleza() { this.tandaB.update((n) => n + 1); }
  protected masPerfumes() { this.tandaP.update((n) => n + 1); }
  protected limpiar() { this.lista.cambiar(FILTROS_VACIOS); }
  protected alto(v: VistaProducto) { return altoEnRepisa(v.imagen) * 100; }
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
