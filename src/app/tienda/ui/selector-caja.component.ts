import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { ProductoBelleza, TamanoCaja } from '../nucleo/modelos';
import { soles } from '../nucleo/texto';
import { PlantaCajaComponent } from './planta-caja.component';

let serie = 0;

/**
 * Elegir caja de 6 o de 12. Con `producto` muestra el precio por unidad en cada una.
 *   <n-selector-caja [(tamano)]="tamano" [producto]="p" />
 */
@Component({
  selector: 'n-selector-caja',
  imports: [PlantaCajaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset>
      <legend class="n-solo-lector">Tamaño de la caja</legend>
      @for (o of opciones(); track o.tamano) {
        <label [class.activa]="tamano() === o.tamano">
          <input class="n-solo-lector" type="radio" [name]="grupo" [checked]="tamano() === o.tamano" (change)="tamano.set(o.tamano)">
          <n-planta [tamano]="o.tamano" [espacios]="muestra()" [style.width.px]="o.tamano === 6 ? 42 : 82" />
          @if (o.precio) { <strong class="n-cifra">{{ o.precio }}</strong><span>cada una, en caja de&nbsp;{{ o.tamano }}</span> }
          @else { <strong class="n-t3">Caja de {{ o.tamano }}</strong> }
        </label>
      }
    </fieldset>
  `,
  styles: `
    fieldset { border: 2px solid var(--n-tinta); padding: 0; display: grid; grid-template-columns: 1fr 1fr; min-width: 0; }
    label { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px 14px 16px; cursor: pointer;
      background: var(--n-caja-fondo, #fff); color: var(--n-tinta); transition: background var(--n-corto), color var(--n-corto);
      --n-planta-tinta: #8d897e; --n-planta-borde: 1px; }
    label + label { border-left: 2px solid var(--n-tinta); }
    n-planta { margin-bottom: 10px; pointer-events: none; }
    strong.n-cifra { font-size: clamp(2.1rem, 1.6rem + 1.6vw, 2.9rem); }
    span { font-size: var(--n-t-minimo); line-height: 1.25; }
    .activa { background: var(--n-tinta); color: var(--n-papel); --n-planta-tinta: var(--n-tinta); --n-planta-vacio: #77766a; }
    label:has(:focus-visible) { outline: 3px solid var(--n-tinta); outline-offset: 5px; z-index: 1; }
    @media (hover: hover) { label:not(.activa):hover { background: var(--n-papel); } }
  `,
})
export class SelectorCajaComponent {
  readonly tamano = model<TamanoCaja>(6);
  readonly producto = input<ProductoBelleza | null>(null);
  protected readonly grupo = `n-caja-${++serie}`;
  /** Con un producto, su color ocupa el primer espacio. */
  protected readonly muestra = computed(() => [this.producto()]);
  protected readonly opciones = computed(() => ([6, 12] as TamanoCaja[]).map((t) => {
    const p = this.producto()?.precios;
    return { tamano: t, precio: p ? soles(t === 6 ? p.caja6 : p.caja12) : '' };
  }));
}
