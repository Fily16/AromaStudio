import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { TarjetaProductoComponent } from '../../ui';

/** Donde no hay nada que mostrar (bolsa o Guardados vacíos): los mismos 4 productos de la primera fila de la portada. */
@Component({
  selector: 'n-primeros',
  imports: [TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (productos().length) {
      <h2 class="n-t2 n-marco">{{ titulo() }}</h2>
      <div class="n-estante">@for (v of productos(); track v.clave; let i = $index) { <n-tarjeta [producto]="v" [prioridad]="i < 2" /> }</div>
    }
  `,
  styles: `:host { display: block; margin-top: 40px; } h2 { margin-bottom: 14px; }`,
})
export class PrimerosComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly productos = computed(() => this.catalogo.dePortada().slice(0, 4));
  protected readonly titulo = computed(() => this.contenido.seccion('inicio', 'productos').titulo);
}
