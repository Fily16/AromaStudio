import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PrecioVista } from '../nucleo/modelos';
import { soles } from '../nucleo/texto';

/**
 * Precio con su explicación SIEMPRE al lado (nunca una cifra sola).
 *   <n-precio [precio]="v.precio" />            tarjeta
 *   <n-precio [precio]="v.precio" tamano="grande" />
 */
@Component({
  selector: 'n-precio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="fila">
      <strong class="n-cifra">{{ precio().texto }}</strong>
      @if (antes(); as a) { <s><span class="n-solo-lector">Antes </span>{{ a }}</s> }
    </span>
    @if (precio().valor !== null) { <span class="que">{{ unido(precio().explicacion) }}</span> }
    @if (segundo(); as s) { <span class="que"><b>{{ s.texto }}</b> {{ corta(s.etiqueta) }}</span> }
  `,
  styles: `
    :host { display: block; }
    .fila { display: flex; align-items: baseline; gap: 10px; }
    strong { font-size: 1.75rem; }
    s { font-size: 1rem; color: var(--n-piedra); }
    .que { display: block; font-size: var(--n-t-minimo); line-height: 1.3; margin-top: 5px; }
    .que b { font-weight: 680; }
    :host([data-tamano='grande']) strong { font-size: clamp(3rem, 2rem + 3.4vw, 5rem); }
    :host([data-tamano='grande']) .que { font-size: var(--n-t-chico); margin-top: 10px; }
  `,
  host: { '[attr.data-tamano]': 'tamano()' },
})
export class PrecioComponent {
  readonly precio = input.required<PrecioVista>();
  readonly tamano = input<'normal' | 'grande'>('normal');
  /** Muestra también el segundo precio (caja de 12 en belleza). */
  readonly conSegundo = input(true);
  protected readonly antes = computed(() => { const a = this.precio().antes; return a ? soles(a) : null; });
  /** «por unidad» ya se leyó en la línea de arriba. */
  protected corta(t: string) { return this.unido(t.replace(/^por unidad en/, 'en')); }
  /** «caja de 6» no se parte al final de la línea. */
  protected unido(t: string) { return t.replace(/ (\d+)$/, '\u00a0$1'); }
  protected readonly segundo = computed(() => (this.conSegundo() ? this.precio().lineas[1] ?? null : null));
}
