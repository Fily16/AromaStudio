import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';

/** Menos, número y más. `(cambio)` da -1 o 1; `(fijar)` la cantidad escrita, si `editable`. */
@Component({
  selector: 'n-cantidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [disabled]="valor() <= 1" [attr.aria-label]="'Una unidad menos de ' + nombre()" (click)="cambio.emit(-1)"><i></i></button>
    @if (editable()) {
      <input class="n-cifra" type="text" inputmode="numeric" maxlength="4" [value]="valor()" [attr.aria-label]="'Unidades de ' + nombre()" (focus)="$any($event.target).select()" (change)="escribir($event)">
    } @else { <output class="n-cifra">{{ valor() }}</output> }
    <button type="button" [attr.aria-label]="'Una unidad más de ' + nombre()" (click)="cambio.emit(1)"><i class="mas"></i></button>
  `,
  styles: `
    :host { display: inline-flex; align-items: stretch; height: 44px; box-shadow: inset 0 0 0 2px var(--n-tinta); }
    button { position: relative; width: 44px; border: 0; background: none; color: inherit; padding: 0; cursor: pointer; }
    i::before, .mas::after { content: ''; position: absolute; left: 15px; right: 15px; top: 21px; height: 2px; background: currentColor; }
    .mas::after { transform: rotate(90deg); }
    button:disabled { opacity: .35; cursor: default; }
    @media (hover: hover) { button:not(:disabled):hover { background: var(--n-tinta); color: var(--n-papel); } }
    input, output { width: 40px; display: grid; place-items: center; line-height: 44px; border: 0; background: none; padding: 0; text-align: center; font-family: var(--n-letra); font-size: 1.2rem; color: inherit; }
  `,
})
export class CantidadComponent {
  readonly valor = input.required<number>();
  readonly nombre = input('');
  readonly editable = input(false, { transform: booleanAttribute });
  readonly cambio = output<1 | -1>();
  readonly fijar = output<number>();

  protected escribir(ev: Event) {
    const campo = ev.target as HTMLInputElement;
    this.fijar.emit(parseInt(campo.value, 10));
    // Si el valor quedó igual (texto inválido o por encima del tope), Angular no repinta: se repone a mano.
    queueMicrotask(() => (campo.value = String(this.valor())));
  }
}
