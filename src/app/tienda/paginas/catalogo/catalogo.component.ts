import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { Disponibilidad, FILTROS_VACIOS } from '../../nucleo/filtros';
import { RegaloService } from '../../nucleo/regalo.service';
import { plural } from '../../nucleo/texto';
import { BotonComponent, ConfianzaComponent, FiltrosActivosComponent, PanelFiltrosComponent, PielPuestaComponent, PromocionesPerfumesComponent, usarSeo } from '../../ui';
import { BarraListaComponent } from './partes/barra-lista.component';
import { hoyPrimero } from './partes/estante';
import { FranjaPerfumesComponent } from './partes/franja-perfumes.component';
import { ListaBellezaComponent } from './partes/lista-belleza.component';
import { ListaPerfumesComponent } from './partes/lista-perfumes.component';
import { RegalosComponent } from './partes/regalos.component';
import { PacksComponent } from './partes/packs.component';

const TANDA = 24;
/** Perfumes que se enseñan al final cuando nadie los está buscando: los que se pueden pedir hoy. */
const MUESTRA = 4;

/** Todos los productos. Primero belleza y después perfumes, que se piden distinto: nunca se mezclan, tampoco al ordenar. */
@Component({
  selector: 'n-catalogo',
  imports: [
    BarraListaComponent, BotonComponent, ConfianzaComponent, FiltrosActivosComponent, FranjaPerfumesComponent, ListaBellezaComponent, ListaPerfumesComponent, PacksComponent,
    PanelFiltrosComponent, PielPuestaComponent, PromocionesPerfumesComponent, RegalosComponent, RouterLink,
  ],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogo.component.html',
  styleUrls: ['./listas.css', './catalogo.component.css'],
})
export class CatalogoComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly lista = inject(ListadoCatalogo);
  private contenido = inject(ContenidoService);
  protected readonly f = this.lista.filtros;

  private readonly cabecera = computed(() => this.contenido.seccion('catalogo', 'cabecera'));
  protected readonly t = computed(() => this.cabecera().textos);
  protected readonly textos = computed(() => this.contenido.seccion('catalogo', 'resultados').textos);
  protected readonly editar = computed(() => this.contenido.seccion('catalogo', 'editar-pedido'));

  protected readonly filtrosAbiertos = signal(false);
  protected readonly tandaB = signal(1);
  protected readonly tandaP = signal(1);

  private readonly todaBelleza = computed(() => this.lista.resultados().filter((v) => v.tipo === 'belleza'));
  protected readonly todosPerfumes = computed(() => hoyPrimero(this.lista.resultados().filter((v) => v.tipo === 'perfume'), this.catalogo.encargoAbierto()));
  /** Sin filtros, búsqueda ni orden: se enseñan unos pocos perfumes y el camino a todos. */
  protected readonly muestra = computed(() =>
    !this.lista.activos() && !this.f().texto.trim() && this.f().orden === 'relevancia' && this.todosPerfumes().length > MUESTRA);
  protected readonly belleza = computed(() => this.todaBelleza().slice(0, TANDA * this.tandaB()));
  protected readonly perfumes = computed(() => {
    const todos = this.todosPerfumes();
    if (!this.muestra()) return todos.slice(0, TANDA * this.tandaP());
    const hoy = todos.filter((v) => v.comprable);
    return (hoy.length > 1 ? hoy : todos).slice(0, MUESTRA);
  });
  protected readonly quedanB = computed(() => this.todaBelleza().length - this.belleza().length);
  protected readonly quedanP = computed(() => this.todosPerfumes().length - this.perfumes().length);

  protected readonly enPerfumes = computed(() => { const f = this.f(); return f.tipo === 'perfume' || (f.categorias.length === 1 && f.categorias[0] === 'perfumes'); });
  protected readonly titulo = computed(() => {
    const buscado = this.f().texto.trim();
    return buscado ? `Resultados para «${buscado}»` : this.enPerfumes() ? 'Perfumes' : this.f().todaPiel ? this.contenido.seccion('catalogo', 'piel').textos['regalo_titulo'] || 'Regalos' : this.cabecera().titulo || 'Todos los productos';
  });
  protected readonly cuantos = computed(() => {
    const aviso = this.catalogo.avisoParecido(this.f().texto);
    if (this.lista.verPromociones()) return plural(this.catalogo.promociones().length, 'promoción', 'promociones');
    const b = this.todaBelleza().length, p = this.verPerfumes() ? this.todosPerfumes().length : 0;
    if (this.enPerfumes()) return p ? plural(p, 'perfume', 'perfumes') : '';
    const total = [b ? `${b} de belleza` : '', p ? plural(p, 'perfume', 'perfumes') : ''].filter(Boolean).join(' y ');
    // Si nada era exactamente lo buscado, se dice antes de contar.
    return aviso && total ? `${aviso} ${total}.` : total;
  });

  /** «¿Es un regalo?», solo en la lista sin filtrar: lleva a lo que sirve para todo tipo de piel. */
  protected readonly regalo = computed(() => {
    const { regalo_ver: ver, regalo_corto: corto } = this.contenido.seccion('catalogo', 'piel').textos;
    return ver && corto && !this.lista.activos() && !this.f().texto.trim() ? { corto, dicho: `${corto} ${ver}` } : null;
  });

  /** Regalo y su presupuesto ya se ven marcados arriba: no se repiten como etiquetas. */
  protected readonly soloRegalo = computed(() => this.f().todaPiel && this.lista.activos() === 1 + +(this.f().precioMax !== null));

  /** ¿Los filtros puestos dejan fuera a los perfumes por definición? (un paso, un ingrediente, solo belleza…) */
  private readonly soloBelleza = computed(() => {
    const f = this.f();
    return f.tipo === 'belleza' || !!f.pasos.length || !!f.ingredientes.length || !!f.texturas.length || f.todaPiel
      || (!!f.categorias.length && !f.categorias.includes('perfumes'));
  });
  protected readonly verPerfumes = computed(() =>
    !this.lista.verPromociones() && !this.soloBelleza() && (this.todosPerfumes().length > 0 || this.catalogo.estadoPerfumes() !== 'listo'));
  protected readonly vacio = computed(() =>
    !this.lista.verPromociones() && !this.lista.total() && (this.soloBelleza() || this.catalogo.estadoPerfumes() === 'listo'));

  private paraRegalar = inject(RegaloService);

  constructor() {
    usarSeo('catalogo');
    this.lista.conectarUrl();
    eventoVerPagina('Catálogo');
    let primera = true;
    effect(() => {
      if (this.f().todaPiel) untracked(() => this.paraRegalar.busca.set(true));
      if (primera) { primera = false; return; }
      untracked(() => { this.tandaB.set(1); this.tandaP.set(1); });
    });
  }

  protected entrega(d: Disponibilidad) { this.lista.cambiar(d === 'todas' ? { disponibilidad: d } : { disponibilidad: d, tipo: 'perfume', categorias: [] }); }
  protected limpiar() { this.lista.cambiar(FILTROS_VACIOS); }
  protected destino(i: number) { return this.contenido.destino(this.editar().acciones[i]); }
}
