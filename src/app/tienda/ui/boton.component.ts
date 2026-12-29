import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/**
 * Botón de la tienda. Uno lleno por pantalla; lo demás, de línea.
 *   <button nBoton>Agregar</button>
 *   <a nBoton="linea" routerLink="/catalogo">Ver todos los productos</a>
 * Variantes: tinta (acción principal) · linea (secundaria) · papel (principal sobre fondo de tinta)
 * `ancho` llena el contenedor · `chico` = 44 px (tarjetas y barras); sin él, 52 px.
 */
@Component({
  selector: 'a[nBoton], button[nBoton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  styles: `
    :host {
      --fondo: var(--n-tinta); --letra: #fff; --filo: var(--n-tinta); --encima: var(--n-tinta-2);
      display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 52px; padding: 8px 28px;
      border: 1px solid var(--filo); border-radius: var(--n-radio); background: var(--fondo); color: var(--letra); cursor: pointer;
      font: 560 1rem/1.2 var(--n-letra); letter-spacing: 0; text-align: center; text-decoration: none;
      transition: background-color var(--n-corto), color var(--n-corto); -webkit-tap-highlight-color: transparent;
    }
    :host([data-chico]) { min-height: 44px; padding: 6px 16px; font-size: var(--n-t-chico); }
    :host([data-ancho]) { display: flex; width: 100%; padding-inline: 12px; }
    :host([data-variante='papel']) { --fondo: #fff; --letra: var(--n-tinta); --filo: #fff; --encima: var(--n-papel); }
    :host([data-variante='linea']) { --fondo: transparent; --letra: inherit; --filo: currentColor; color: inherit; }
    @media (hover: hover) {
      :host(:hover:not(:disabled)) { background: var(--encima); }
      :host([data-variante='linea']:hover:not(:disabled)) { background: var(--n-tinta); color: #fff; border-color: var(--n-tinta); }
    }
    :host(:active:not(:disabled)) { background: var(--encima); }
    :host([data-variante='linea']:active:not(:disabled)) { background: var(--n-tinta); color: #fff; }
    :host(:disabled), :host([aria-disabled='true']) { --fondo: var(--n-foto); --letra: var(--n-gris); --filo: var(--n-foto); cursor: not-allowed; }
  `,
  host: {
    '[attr.data-variante]': 'nBoton() === "tono" ? "tinta" : nBoton() || "tinta"',
    '[attr.data-ancho]': 'ancho() ? "" : null', '[attr.data-chico]': 'chico() ? "" : null',
  },
})
export class BotonComponent {
  /** 'tono' es un nombre anterior: se pinta como 'tinta'. */
  readonly nBoton = input<'tinta' | 'tono' | 'papel' | 'linea' | ''>('tinta');
  readonly ancho = input(false, { transform: booleanAttribute });
  readonly chico = input(false, { transform: booleanAttribute });
  /** Ya no pinta nada: la estrella vive solo en el logo. */
  readonly estrella = input(false, { transform: booleanAttribute });
}
