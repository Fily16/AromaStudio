import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { GananciaService } from '../../nucleo/ganancia.service';
import { leerPrecio } from '../../nucleo/texto';

let serie = 0;
/** 80.5 → '80.50', como en el resto de precios. */
const escrito = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

/**
 * «Tu precio de venta» de un producto. Escribe en GananciaService. Nunca propone un número.
 */
@Component({
  selector: 'n-campo-precio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [attr.for]="id" [class.n-solo-lector]="!etiquetaVisible()">{{ etiqueta() }}</label>
    <span class="campo" [class.mal]="mal()">
      <span aria-hidden="true">S/</span>
      <input #campo [id]="id" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="8"
             [attr.aria-invalid]="mal() || null" [attr.aria-describedby]="mal() ? id + '-e' : null"
             (input)="escribir(campo.value)" (keydown.enter)="campo.blur()" (blur)="ordenar()">
    </span>
    @if (mal()) { <small [id]="id + '-e'">Escribe un número mayor que 0.</small> }
  `,
  styles: `
    :host { display: block; }
    label { display: block; font-size: var(--n-t-chico); margin-bottom: 6px; }
    .campo { display: flex; align-items: center; gap: .3em; height: 48px; padding-inline: 12px; background: #fff; border: 1px solid var(--n-borde); border-radius: var(--n-radio); cursor: text; font-variant-numeric: tabular-nums; }
    .campo:focus-within { outline: 2px solid var(--n-tinta); outline-offset: 2px; }
    .campo > span { color: var(--n-gris); }
    input { flex: 1; min-width: 0; width: 100%; height: 46px; border: 0; padding: 0; background: none; color: inherit; font: inherit; outline: 0 !important; }
    .mal { border-color: var(--n-aviso); }
    small { display: block; margin-top: 5px; font-size: var(--n-t-minimo); color: var(--n-aviso); }
  `,
})
export class CampoPrecioComponent {
  readonly slug = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly etiquetaVisible = input(false);
  protected readonly id = `n-pv-${++serie}`;
  private readonly g = inject(GananciaService);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly texto = signal('');
  protected readonly mal = computed(() => this.texto().trim() !== '' && leerPrecio(this.texto()) === null);

  constructor() {
    // Si el precio cambió en otro lado (otro campo del mismo producto), se refleja sin pisar lo que se escribe aquí.
    effect(() => {
      const v = this.g.precios()[this.slug()] ?? null;
      const el = this.campo().nativeElement;
      if (document.activeElement === el) return;
      const t = v == null ? '' : escrito(v);
      if (v != null || leerPrecio(el.value) != null) { el.value = t; this.texto.set(t); }
    });
  }
  protected escribir(t: string) { this.texto.set(t); this.g.escribirPrecio(this.slug(), t); }
  protected ordenar() {
    const v = leerPrecio(this.texto());
    if (v != null) { this.campo().nativeElement.value = escrito(v); this.texto.set(escrito(v)); }
  }
}
