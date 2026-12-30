import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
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
      <section [class.abierta]="abierta()">
        <button type="button" class="abre" [attr.aria-expanded]="abierta()" (click)="abierta.set(!abierta())"><b>{{ c.t('regalo_entrada') }}</b><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg></button>
        @if (abierta()) { <p>{{ c.t('regalo_entrada_texto') }}</p>
        <p class="montos">@for (m of topes; track m) { <a class="n-filtro" routerLink="/catalogo" [queryParams]="{ piel: 'todo-tipo' }" (click)="r.tope.set(m)">{{ m ? 'Hasta ' + dinero(m) : 'Ver todos' }}</a> }</p> }
      </section>
    }
  `,
  styles: `
    :host { display: block; } :host:empty { display: none; }
    section { margin-bottom: 14px; background: var(--n-papel); border-radius: var(--n-radio); font-size: var(--n-t-chico); line-height: 1.45; } .abierta { padding-bottom: 14px; } p { margin-inline: 12px; text-wrap: pretty; }
    .abre { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; padding: 8px 12px; border: 0; background: none; color: inherit; font: 400 var(--n-t-chico)/1.3 var(--n-letra); text-align: left; cursor: pointer; } .abre b { font-weight: 600; } .abre:hover b { text-decoration: underline; text-underline-offset: .2em; }
    svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; } .abierta svg { rotate: 180deg; }
    .montos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } a { text-decoration: none; }
    @media (min-width: 720px) { section { margin-bottom: 24px; } .abre { padding-inline: 20px; } p { margin-inline: 20px; } }
  `,
})
export class EntradaRegaloComponent {
  protected readonly r = inject(RegaloService);
  protected readonly c = inject(ContenidoService);
  protected readonly topes = TOPES_REGALO;
  protected readonly abierta = signal(false);
  protected readonly dinero = soles;
}
