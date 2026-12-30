import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FilaEscala, PrecioVista } from '../nucleo/modelos';
import { soles } from '../nucleo/texto';

/** «desde 6» no se parte al final de la línea. */
const unido = (t: string) => t.replace(/ (\d+)$/, '\u00a0$1');

/**
 * Precio de 1 unidad en grande y, debajo y chico, lo que cambia ese precio.
 *   <n-precio [precio]="v.precio" />            tarjeta
 *   <n-precio [precio]="v.precio" tamano="grande" />
 */
@Component({
  selector: 'n-precio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="fila">
      <strong class="n-cifra" [class.frase]="precio().valor === null">{{ precio().texto }}</strong>
      @if (antes(); as a) { <s><span class="n-solo-lector">Antes </span>{{ a }}</s> }
    </span>
    @for (l of debajo(); track l) { <span class="que">{{ l }}</span> }
  `,
  styles: `
    :host { display: block; }
    .fila { display: flex; align-items: baseline; gap: 8px; }
    strong { font-size: 1.375rem; } .frase { font-size: 1rem; font-weight: 600; letter-spacing: 0; line-height: 1.65; white-space: normal; }
    s { font-size: var(--n-t-chico); color: var(--n-gris); }
    .que { display: block; font-size: var(--n-t-minimo); line-height: 1.4; }
    @media (min-width: 1000px) { strong { font-size: 1.5rem; } .que { font-size: .875rem; } }
    :host([data-tamano='grande']) strong { font-size: clamp(1.875rem, 1.6rem + 1vw, 2.25rem); }
    :host([data-tamano='grande']) .que { font-size: var(--n-t-chico); }
  `,
  host: { '[attr.data-tamano]': 'tamano()' },
})
export class PrecioComponent {
  readonly precio = input.required<PrecioVista>();
  readonly tamano = input<'normal' | 'grande'>('normal');
  /** Muestra también el segundo precio (desde 6 en belleza; por encargo en perfumes). */
  readonly conSegundo = input(true);
  protected readonly antes = computed(() => { const a = this.precio().antes; return a ? soles(a) : null; });
  protected readonly debajo = computed(() => {
    const p = this.precio();
    if (p.valor === null) return [];
    if (p.nota) return this.conSegundo() ? [unido(p.nota)] : [];
    const otro = this.conSegundo() ? p.lineas[1] : null;
    return [unido(p.explicacion), ...(otro ? [`${otro.texto} ${unido(otro.etiqueta)}`] : [])];
  });
}

/**
 * Los tres precios por cantidad; el que rige ahora va primero a la vista, en grande.
 *   <n-escala [filas]="bolsa.belleza.escala(b, sumar)" ahora="Tu precio ahora" />
 */
@Component({
  selector: 'n-escala',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      @for (f of filas(); track f.desde) {
        <div [class.vigente]="f.vigente">
          <dt>{{ f.etiqueta }}@if (f.vigente && ahora()) { <span>{{ ahora() }}</span> }</dt>
          <dd class="n-cifra">{{ f.texto }}</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host { display: block; }
    div { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; padding-block: 8px; border-top: 1px solid var(--linea, var(--n-linea)); }
    div:last-child { border-bottom: 1px solid var(--linea, var(--n-linea)); }
    dt { line-height: 1.35; } dt::first-letter { text-transform: uppercase; }
    dt span { display: block; font-size: var(--n-t-minimo); font-weight: 400; color: var(--n-gris); }
    dd { font-size: 1.125rem; font-weight: 600; }
    .vigente dt { font-weight: 600; } .vigente dd { font-size: clamp(1.75rem, 1.5rem + .9vw, 2.125rem); font-weight: 650; }
  `,
})
export class EscalaComponent {
  readonly filas = input.required<Pick<FilaEscala, 'desde' | 'etiqueta' | 'texto' | 'vigente'>[]>();
  readonly ahora = input('');
}

/**
 * Ficha: el precio de 1 manda y los de 6 y 12 van debajo, livianos y a un toque.
 *   <n-tramos [filas]="escala()" (llevar)="llevar($event)" />
 */
@Component({
  selector: 'n-tramos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vigente(); as v) { <p class="uno"><strong class="n-cifra">{{ v.texto }}</strong> <span>{{ v.desde === 1 ? 'cada uno' : 'cada uno, precio desde ' + v.desde }}</span></p> }
    @if (mas().length) {
      <p class="mas">@for (f of mas(); track f.desde) { <button type="button" (click)="llevar.emit(f.desde)">Llevar {{ f.desde }}: <b>{{ f.texto }}</b> c/u</button> }</p>
      <p class="n-nota">{{ nota() }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    .uno { display: flex; align-items: baseline; gap: 10px; } strong { font-size: clamp(1.875rem, 1.6rem + 1vw, 2.25rem); line-height: 1.1; } .uno span { font-size: var(--n-t-chico); color: var(--n-gris); }
    .mas { display: flex; flex-wrap: wrap; gap: 0 24px; margin-top: 4px; }
    button { min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: var(--n-t-chico); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .3em; cursor: pointer; } button:hover { text-decoration-thickness: 2px; } b { font-weight: 600; font-variant-numeric: tabular-nums; }
    .n-nota { margin-top: -4px; }
  `,
})
export class TramosComponent {
  readonly filas = input.required<Pick<FilaEscala, 'desde' | 'texto' | 'vigente'>[]>();
  readonly nota = input('');
  /** Tocó «Llevar 6»: la cantidad a la que debe llegar el pedido. */
  readonly llevar = output<number>();
  protected readonly vigente = computed(() => this.filas().find((f) => f.vigente) ?? null);
  protected readonly mas = computed(() => this.filas().filter((f) => f.desde > (this.vigente()?.desde ?? 0)));
}
