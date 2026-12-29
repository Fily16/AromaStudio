import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ESTRELLA } from './estrella.component';

/**
 * Signo de agregar: un «+» que gira y se vuelve la estrella de Nurevia cuando el producto entra.
 *   <n-agregar [etiqueta]="'Agregar ' + v.nombreCorto + ' a mi bolsa'" [cantidad]="n" (agregar)="..." />
 */
@Component({
  selector: 'n-agregar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [attr.aria-label]="etiqueta() + (cantidad() ? '. Ya tienes ' + cantidad() : '')" [disabled]="deshabilitado()"
            [class.dentro]="dentro()" [class.salta]="salta()" (animationend)="salta.set(false)" (click)="tocar($event)">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="mas" d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" />
        <path class="est" [attr.d]="d" />
      </svg>
      @if (cantidad() > 1) { <span class="n" aria-hidden="true">{{ cantidad() }}</span> }
    </button>
  `,
  styles: `
    :host { display: inline-block; line-height: 0; }
    button {
      position: relative; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 0; cursor: pointer;
      background: var(--n-tinta); color: var(--n-papel); transition: background var(--n-corto), color var(--n-corto);
      -webkit-tap-highlight-color: transparent;
    }
    svg { width: 24px; height: 24px; overflow: visible; }
    path { fill: currentColor; transform-origin: 12px 12px; transition: transform var(--n-medio) var(--n-pliegue), opacity var(--n-corto); }
    .est { transform: rotate(-90deg) scale(0.2); opacity: 0; }
    .dentro .mas { transform: rotate(90deg) scale(0.2); opacity: 0; }
    .dentro .est { transform: none; opacity: 1; fill: var(--n-oro); }
    .salta svg { animation: sello 420ms var(--n-pliegue); }
    @keyframes sello { 0% { transform: scale(1); } 35% { transform: scale(1.7) rotate(45deg); } 100% { transform: scale(1) rotate(90deg); } }
    @media (hover: hover) { button:hover:not(.dentro):not(:disabled) .mas { transform: rotate(90deg); } }
    .n {
      position: absolute; top: 5px; right: 6px; font: 680 12px/1 var(--n-letra); font-variant-numeric: tabular-nums; color: var(--n-papel);
    }
    button:disabled { background: #dedad2; color: #5d574d; cursor: not-allowed; }
  `,
})
export class AgregarComponent {
  readonly etiqueta = input('Agregar');
  /** Cuántas unidades de este producto ya están dentro. */
  readonly cantidad = input(0);
  readonly deshabilitado = input(false);
  readonly agregar = output<void>();
  protected readonly d = ESTRELLA;
  protected readonly dentro = computed(() => this.cantidad() > 0);
  protected readonly salta = signal(false);

  protected tocar(ev: Event) {
    ev.preventDefault();
    ev.stopPropagation();
    this.salta.set(true);
    this.agregar.emit();
  }
}
