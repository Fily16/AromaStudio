import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { RegaloService } from '../nucleo/regalo.service';
import { soles } from '../nucleo/texto';

/** Presupuestos para regalar, por el total: producto, envío y empaque. null = todos. */
export const TOPES_REGALO: readonly (number | null)[] = [100, 120, 150, null];

/** Portada: quien busca un regalo dice cuánto quiere gastar y ve solo lo que entra. Apagada la palanca `regalo`, no ocupa nada. (tienda.json → textos.regalo_entrada*) */
@Component({
  selector: 'n-entrada-regalo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (r.precio()) {
      <section class="n-marco" aria-labelledby="n-t-regalo">
        <div><h2 class="n-t3" id="n-t-regalo">{{ c.t('regalo_entrada') }}</h2><p>{{ c.t('regalo_entrada_texto') }}</p></div>
        <p class="montos">@for (m of topes; track m) { <a class="n-filtro" routerLink="/catalogo" [queryParams]="{ piel: 'todo-tipo' }" (click)="r.tope.set(m)">{{ m ? 'Hasta ' + dinero(m) : 'Ver todos' }}</a> }</p>
      </section>
    }
  `,
  styles: `
    :host { display: block; } section { display: grid; gap: 10px; padding-block: 16px; font-size: var(--n-t-chico); line-height: 1.45; } section p { text-wrap: pretty; }
    .montos { display: flex; flex-wrap: wrap; gap: 8px; } a { text-decoration: none; }
    @media (min-width: 900px) { section { grid-template-columns: auto auto; justify-content: space-between; align-items: center; padding-block: 24px; } }
  `,
})
export class EntradaRegaloComponent {
  protected readonly r = inject(RegaloService);
  protected readonly c = inject(ContenidoService);
  protected readonly topes = TOPES_REGALO;
  protected readonly dinero = soles;
}
