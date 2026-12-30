import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, booleanAttribute, inject, input, output } from '@angular/core';
import { despejar } from './despejar';

/**
 * Menos, número y más. `(cambio)` da -1 o 1; `(fijar)` la cantidad escrita, si `editable`:
 * al dejar de teclear un momento o al salir del campo, para que el total no siga contando lo de antes.
 *   <n-cantidad [valor]="n" [nombre]="v.nombreCorto" (cambio)="bolsa.cambiar(v, $event)" />
 * Con `[minimo]="0"` el menos quita el producto al llegar a cero. `ancho` llena el contenedor; `alto` = 52 px.
 */
@Component({
  selector: 'n-cantidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [disabled]="valor() <= minimo()" [attr.aria-label]="(valor() === 1 && !minimo() ? 'Quitar ' : 'Una unidad menos de ') + nombre()" (click)="mover(-1)">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.500 8h11" /></svg>
    </button>
    @if (editable()) {
      <input type="text" inputmode="numeric" maxlength="4" [value]="valor()" [attr.aria-label]="'Unidades de ' + nombre()" (focus)="$any($event.target).select()" (input)="teclear($event)" (change)="escribir($event)">
    } @else { <output [attr.aria-label]="valor() + (valor() === 1 ? ' unidad' : ' unidades')">{{ valor() }}</output> }
    <button type="button" data-mas [disabled]="maximo() !== null && valor() >= maximo()!" [attr.aria-label]="'Una unidad más de ' + nombre()" (click)="mover(1)">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.500 8h11M8 2.500v11" /></svg>
    </button>
  `,
  styles: `
    :host { display: inline-flex; align-items: stretch; height: 44px; outline: 1px solid var(--n-tinta); outline-offset: -1px; border-radius: var(--n-radio); background: #fff; color: var(--n-tinta); }
    :host([data-alto]) { height: 52px; }
    :host([data-ancho]) { display: flex; width: 100%; justify-content: space-between; }
    button { display: grid; place-items: center; width: 44px; border: 0; background: none; color: inherit; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; }
    button:disabled { color: #a09d92; cursor: default; }
    @media (hover: hover) { button:not(:disabled):hover { background: var(--n-papel); } }
    input, output { flex: 1; min-width: 32px; width: 32px; display: grid; place-items: center; border: 0; border-radius: 0; background: none; padding: 0; text-align: center; font: 560 1rem/1 var(--n-letra); font-variant-numeric: tabular-nums; color: inherit; }
  `,
  host: { '[attr.data-ancho]': 'ancho() ? "" : null', '[attr.data-alto]': 'alto() ? "" : null' },
})
export class CantidadComponent {
  readonly valor = input.required<number>();
  readonly nombre = input('');
  readonly minimo = input(1);
  readonly maximo = input<number | null>(null);
  readonly editable = input(false, { transform: booleanAttribute });
  readonly ancho = input(false, { transform: booleanAttribute });
  readonly alto = input(false, { transform: booleanAttribute });
  readonly cambio = output<1 | -1>();
  readonly fijar = output<number>();
  private pausa: ReturnType<typeof setTimeout> | undefined;
  constructor() { inject(DestroyRef).onDestroy(() => clearTimeout(this.pausa)); }
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Para no perder el foco cuando esta pieza reemplaza al botón «Agregar». */
  enfocar(): void { this.el.querySelector<HTMLElement>('[data-mas]')?.focus({ preventScroll: true }); }

  protected mover(d: 1 | -1) { this.cambio.emit(d); despejar(this.el); }
  /**
   * El navegador solo avisa el cambio al salir del campo. Se espera una pausa: al escribir 12 no hay que pasar por 1.
   * El cero y lo que no es un número esperan a salir: quitarían el producto a media escritura.
   */
  protected teclear(ev: Event) {
    const n = parseInt((ev.target as HTMLInputElement).value, 10);
    clearTimeout(this.pausa);
    if (n > 0) this.pausa = setTimeout(() => { if (n !== this.valor()) this.fijar.emit(n); }, 450);
  }
  protected escribir(ev: Event) {
    const campo = ev.target as HTMLInputElement;
    clearTimeout(this.pausa);
    this.fijar.emit(parseInt(campo.value, 10));
    // Si el valor quedó igual (texto inválido o por encima del tope), Angular no repinta: se repone a mano.
    queueMicrotask(() => (campo.value = String(this.valor())));
  }
}
