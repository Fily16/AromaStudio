import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { regalable } from '../../../nucleo/filtros';
import { VistaProducto } from '../../../nucleo/modelos';
import { montosEnteros, soles } from '../../../nucleo/texto';
import { TarjetaProductoComponent } from '../../../ui';

/** Lista de perfumes: primero los que se pueden pedir hoy; con el encargo cerrado, dice dónde empiezan los que esperan. */
@Component({
  selector: 'n-lista-perfumes',
  imports: [RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cargando()) {
      <div class="n-estante" aria-hidden="true">@for (i of esperas; track i) { <div class="espera"><i class="n-hueso foto"></i><i class="n-hueso"></i><i class="n-hueso corto"></i><i class="n-hueso boton"></i></div> }</div>
    } @else {
      <div class="n-estante">
        @for (v of productos(); track v.clave; let i = $index) {
          @if (i === corte() && i > 0 && desde()) { <p class="regala"><a routerLink="/catalogo" [queryParams]="{ piel: 'todo-tipo' }">{{ desde() }}</a></p> }
          @if (i === corte() && i > 0) { <div class="grupo"><h2 class="n-t3">{{ t()['grupo_cerrado'] }}</h2><p class="n-nota">{{ t()['grupo_cerrado_nota'] }}</p></div> }
          <n-tarjeta [producto]="v" [prioridad]="arriba() && i < 4" />
        }
      </div>
    }
  `,
  styles: `
    .regala { grid-column: 1 / -1; padding-bottom: 18px; font-size: var(--n-t-chico); line-height: 1.45; } .regala a { display: inline-block; padding-block: 11px; color: inherit; text-decoration: underline; text-underline-offset: .25em; text-decoration-thickness: 1px; }
    .grupo { grid-column: 1 / -1; padding-block: 18px 16px; border-top: 1px solid var(--n-linea); }
    .espera { padding-bottom: 40px; } .espera i { height: 16px; margin-top: 12px; } .espera .foto { height: auto; aspect-ratio: 4 / 5; margin: 0; } .espera .corto { width: 55%; } .espera .boton { height: 44px; margin-top: 40px; }
  `,
})
export class ListaPerfumesComponent {
  readonly productos = input.required<VistaProducto[]>();
  /** La lista empieza en la primera pantalla: sus fotos se piden primero. */
  readonly arriba = input(false, { transform: booleanAttribute });
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos);
  protected readonly cargando = computed(() => this.catalogo.estadoLista() === 'cargando');
  protected readonly corte = computed(() => (this.catalogo.encargoAbierto() ? -1 : this.productos().findIndex((v) => v.estado === 'encargo-cerrado')));
  /** Tras los que están en stock: quien regala y no le alcanza tiene a dónde ir. (interruptor `vuelta3`) */
  protected readonly desde = computed(() => {
    const p = this.contenido.palanca('vuelta3') ? this.catalogo.belleza().filter((v) => v.accion.tipo === 'agregar' && regalable(v.belleza!)).map((v) => v.precio.valor ?? Infinity) : [];
    return p.length ? montosEnteros(this.contenido.t('regalo_perfumes_belleza', '', { precio: soles(Math.min(...p)) })) : '';
  });
  protected readonly esperas = Array.from({ length: 8 }, (_, i) => i);
}
