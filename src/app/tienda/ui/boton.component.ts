import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { EstrellaComponent } from './estrella.component';

/**
 * Botón con forma de solapa de caja: los lados se cierran hacia abajo y, al pasar el cursor, se pliega.
 *   <button nBoton="tinta" estrella>Agregar a mi caja</button>
 *   <a nBoton="linea" routerLink="/catalogo">Ver todo</a>
 * Variantes: tinta (acción principal) · tono (principal sobre blanco, con el color del producto) · papel (sobre tinta) · linea (secundaria)
 */
@Component({
  selector: 'a[nBoton], button[nBoton]',
  imports: [EstrellaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="texto"><ng-content /></span>@if (estrella()) { <n-estrella /> }`,
  styles: `
    :host {
      --fondo: var(--n-tinta); --letra: var(--n-papel); --signo: var(--n-oro); --borde: transparent;
      position: relative; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; gap: 18px;
      min-height: 56px; padding: 12px 28px; border: 0; background: none; color: var(--letra); cursor: pointer;
      font-family: var(--n-letra); font-size: 1.125rem; font-weight: 620; font-stretch: var(--n-ancho-dato);
      letter-spacing: -0.01em; line-height: 1.1; text-align: center; text-decoration: none; -webkit-tap-highlight-color: transparent;
    }
    :host::before {
      content: ''; position: absolute; inset: 0; z-index: -1; background: var(--fondo);
      clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 9px 100%);
      transform-origin: 50% 0; transition: transform var(--n-medio) var(--n-pliegue), background var(--n-corto);
    }
    :host([data-variante='tono']) { --fondo: var(--n-tono); --letra: var(--n-tono-letra, var(--n-tinta)); --signo: currentColor; }
    :host([data-variante='papel']) { --fondo: var(--n-papel); --letra: var(--n-tinta); --signo: #8a6c3f; }
    :host([data-variante='linea']) { --fondo: transparent; --letra: inherit; --signo: currentColor; color: inherit; box-shadow: inset 0 0 0 2px currentColor; }
    :host([data-variante='linea'])::before { clip-path: none; }
    :host([data-ancho]) { display: flex; width: 100%; justify-content: space-between; }
    :host([data-ancho]:not([data-estrella])) { justify-content: center; }
    n-estrella { color: var(--signo); font-size: 1.35em; transition: transform var(--n-largo) var(--n-pliegue); }
    @media (hover: hover) {
      :host(:hover:not(:disabled))::before { transform: perspective(520px) rotateX(-16deg); }
      :host([data-variante='linea']:hover:not(:disabled)) { background: color-mix(in srgb, currentColor 9%, transparent); }
      :host(:hover:not(:disabled)) n-estrella { transform: rotate(90deg); }
    }
    :host(:active:not(:disabled))::before { transform: perspective(520px) rotateX(-26deg); }
    :host(:disabled), :host([aria-disabled='true']) { --fondo: #dedad2; --letra: #5d574d; --signo: #5d574d; cursor: not-allowed; }
  `,
  host: { '[attr.data-variante]': 'nBoton() || "tinta"', '[attr.data-ancho]': 'ancho() ? "" : null', '[attr.data-estrella]': 'estrella() ? "" : null' },
})
export class BotonComponent {
  readonly nBoton = input<'tinta' | 'tono' | 'papel' | 'linea' | ''>('tinta');
  /** Solo en acciones de agregar a la caja o sellarla. */
  readonly estrella = input(false, { transform: booleanAttribute });
  readonly ancho = input(false, { transform: booleanAttribute });
}
