import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ProductoBelleza, TamanoCaja } from '../nucleo/modelos';
import { ImagenComponent } from './imagen.component';

/**
 * La caja vista desde arriba: un espacio por unidad, pintado con el color del producto.
 * Es el avance de la caja en toda la tienda (encabezado, ficha, Arma tu caja, carrito).
 *   <n-planta [tamano]="12" [espacios]="caja.espacios" />                     dibujo
 *   <n-planta [tamano]="6" [espacios]="..." fotos (quitar)="quitar($event)" />   interactiva
 */
@Component({
  selector: 'n-planta',
  imports: [ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="caja" [style.--columnas]="columnas()" [attr.role]="interactiva() ? 'list' : 'img'" [attr.aria-label]="resumen()">
      @for (e of celdas(); track $index) {
        @if (interactiva()) {
          <div role="listitem" [class.lleno]="e" [style.--tono]="e?.tono">
            @if (e) {
              <button type="button" (click)="quitar.emit($index)" [attr.aria-label]="'Quitar ' + e.nombreCorto + ' del espacio ' + ($index + 1)">
                @if (fotos()) { <n-imagen [imagen]="e.recorte" alt="" /> }
                <span class="x" aria-hidden="true"></span>
              </button>
            } @else { <span class="num" aria-hidden="true">{{ $index + 1 }}</span><span class="n-solo-lector">Espacio {{ $index + 1 }} vacío</span> }
          </div>
        } @else {
          <i [class.lleno]="e" [style.--tono]="e?.tono">@if (e && fotos()) { <n-imagen [imagen]="e.recorte" alt="" /> }</i>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .caja { display: grid; grid-template-columns: repeat(var(--columnas), 1fr); gap: var(--n-planta-linea, 1px); padding: var(--n-planta-borde, 2px);
      background: var(--n-planta-tinta, var(--n-tinta)); }
    i, [role='listitem'] { position: relative; display: grid; place-items: center; aspect-ratio: 1; background: var(--n-planta-vacio, #fff); overflow: hidden; }
    .lleno { background: var(--tono); animation: cae var(--n-medio) var(--n-salida); }
    @keyframes cae { from { transform: scale(1.35); opacity: 0; } }
    n-imagen { width: 82%; height: 88%; }
    .num { font: 560 var(--n-t-chico)/1 var(--n-letra); font-stretch: var(--n-ancho-dato); color: var(--n-piedra); }
    button { position: absolute; inset: 0; display: grid; place-items: center; border: 0; padding: 0; background: none; cursor: pointer; }
    button:focus-visible { outline-offset: -5px; box-shadow: none; }
    .x { position: absolute; top: 0; right: 0; width: 24px; height: 24px; background: var(--n-tinta); opacity: 0; transition: opacity var(--n-corto); }
    .x::before, .x::after { content: ''; position: absolute; left: 6px; right: 6px; top: 11px; height: 2px; background: var(--n-papel); transform: rotate(45deg); }
    .x::after { transform: rotate(-45deg); }
    button:hover .x, button:focus-visible .x { opacity: 1; }
    @media (hover: none) { .x { opacity: 1; } }
  `,
})
export class PlantaCajaComponent {
  readonly tamano = input.required<TamanoCaja>();
  readonly espacios = input<(ProductoBelleza | null)[]>([]);
  readonly fotos = input(false, { transform: (v: unknown) => v === '' || !!v });
  readonly interactiva = input(false, { transform: (v: unknown) => v === '' || !!v });
  /** Por defecto 3 en caja de 6 y 6 en caja de 12 (siempre dos filas). */
  readonly enColumnas = input(0);
  readonly quitar = output<number>();

  protected readonly columnas = computed(() => this.enColumnas() || this.tamano() / 2);
  protected readonly celdas = computed(() => Array.from({ length: this.tamano() }, (_, i) => this.espacios()[i] ?? null));
  protected readonly resumen = computed(() => `Caja de ${this.tamano()}: ${this.celdas().filter(Boolean).length} de ${this.tamano()} espacios llenos`);
}
