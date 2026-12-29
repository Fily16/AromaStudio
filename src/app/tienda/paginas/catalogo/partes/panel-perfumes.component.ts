import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { Publicacion } from '../../../nucleo/modelos';
import { promoAgotada } from '../../../nucleo/perfumes';
import { PerfumesService } from '../../../nucleo/perfumes.service';
import { PublicacionesComponent } from '../../carrito/publicaciones.component';

/** Packs que se pueden pedir y, como máximo, un banner del panel. */
export function paraPerfumes(todas: Publicacion[]): Publicacion[] {
  const banner = todas.find((p) => p.tipo === 'banner');
  return [...todas.filter((p) => p.tipo === 'promo' && !promoAgotada(p.promo)), ...(banner ? [banner] : [])];
}

/** Lo que la tienda publica en el panel, al final de las vistas de perfumes. Sin datos no ocupa espacio. */
@Component({
  selector: 'n-panel-perfumes',
  imports: [PublicacionesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (lista().length) { <n-publicaciones [titulo]="titulo()" [lista]="lista()" /> }`,
  styles: `n-publicaciones { display: block; padding-top: clamp(44px, 5vw, 80px); }`,
})
export class PanelPerfumesComponent {
  private perfumes = inject(PerfumesService);
  private contenido = inject(ContenidoService);
  protected readonly lista = computed(() => paraPerfumes(this.perfumes.publicaciones()));
  protected readonly titulo = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos['panel'] || 'También en la tienda');
}
