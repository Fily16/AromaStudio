import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImagenEditable, VistaProducto } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { ImagenComponent } from '../../ui';

/**
 * Un producto en una lista: foto, qué es, precio por unidad y subtotal. Los mandos («− n +», Quitar) van dentro:
 *   <li nRenglon [producto]="v" [precioUnidad]="59" [cantidad]="2"><n-cantidad … /></li>
 * Para un pack: `titulo`, `detalle`, `fotos` y `ruta` en lugar de `producto`.
 */
@Component({
  selector: 'li[nRenglon]',
  imports: [ImagenComponent, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = producto();
    <span class="foto" aria-hidden="true">
      @if (v?.foto; as f) { <n-imagen [imagen]="f" alt="" encaje="cubrir" tamanos="100px" /> }
      @else { <span class="sueltas">@for (f of imagenes(); track $index) { <n-imagen [imagen]="f" alt="" apoyo="50% 100%" /> }</span> }
    </span>
    <div class="que">
      <h3>@if (destino(); as r) { <a [routerLink]="r"><ng-container [ngTemplateOutlet]="nombre" /></a> } @else { <ng-container [ngTemplateOutlet]="nombre" /> }</h3>
      @if (apoyo(); as a) { <p class="chico">{{ a }}</p> }
      <p class="cu">@if (antes() > precioUnidad()) { <s><span class="n-solo-lector">Antes </span>{{ soles(antes()) }}</s> } {{ soles(precioUnidad()) }} {{ unidad() }}</p>
    </div>
    <div class="mandos"><ng-content /></div>
    <strong><span class="n-solo-lector">Subtotal </span>{{ soles(precioUnidad() * cantidad()) }}</strong>
    <ng-template #nombre><span class="tipo">{{ titular() }}</span>@if (v?.belleza) { <span class="nombre">{{ v!.nombreCorto }}</span> }</ng-template>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 72px minmax(0, 1fr) auto; column-gap: 14px; row-gap: 8px; align-items: center; padding-block: 14px; }
    .foto { grid-row: 1 / 3; align-self: start; display: block; width: 72px; height: 90px; background: var(--n-foto); overflow: hidden; }
    .foto > n-imagen { height: 100%; }
    .sueltas { display: flex; height: 100%; padding: 10px 8px 6px; mix-blend-mode: multiply; } .sueltas n-imagen { flex: 1; min-width: 0; height: 100%; }
    .que { grid-column: 2 / 4; }
    p, h3 { margin: 0; }
    .chico { font-size: .875rem; line-height: 1.35; color: var(--n-gris); }
    h3 { font-family: var(--n-letra); font-size: 1rem; line-height: 1.3; font-weight: 400; }
    h3 a { display: block; padding-block: 2px; margin-block: -2px; color: inherit; text-decoration: none; } .tipo { display: block; font-weight: 600; letter-spacing: -.005em; } .nombre { display: block; font-size: .875rem; line-height: 1.35; margin-top: 2px; }
    @media (hover: hover) { h3 a:hover .tipo { text-decoration: underline; text-underline-offset: .2em; } }
    .cu { font-size: .875rem; line-height: 1.4; margin-top: 2px; font-variant-numeric: tabular-nums; } s { color: var(--n-gris); margin-right: 3px; }
    .mandos { display: flex; align-items: center; gap: 4px 12px; flex-wrap: wrap; }
    strong { font-size: 1.0625rem; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    @media (min-width: 701px) {
      :host { grid-template-columns: 88px minmax(0, 1fr) auto 92px; column-gap: 20px; padding-block: 16px; }
      .foto { grid-row: 1; width: 88px; height: 110px; } .que { grid-column: 2; }
      h3 { font-size: 1.0625rem; } strong { font-size: 1.125rem; }
    }
  `,
})
export class RenglonComponent {
  readonly producto = input<VistaProducto | null>(null);
  readonly titulo = input('');
  /** Reemplaza «Marca · tamaño». */
  readonly detalle = input<string | null>(null);
  readonly fotos = input<ImagenEditable[]>([]);
  readonly ruta = input<(string | number)[] | null>(null);
  readonly enlazar = input(true);
  readonly precioUnidad = input.required<number>();
  /** Precio de 1 a 5, para tacharlo cuando ya rige uno menor; 0 = no se pinta. */
  readonly antes = input(0);
  readonly unidad = input('cada uno');
  readonly cantidad = input.required<number>();
  protected readonly soles = soles;
  protected readonly destino = computed(() => (this.enlazar() ? this.ruta() ?? this.producto()?.ruta ?? null : null));
  protected readonly imagenes = computed(() => { const v = this.producto(); return v ? [v.imagen] : this.fotos(); });
  protected readonly titular = computed(() => { const v = this.producto(); return this.titulo() || (v ? (v.belleza && v.tipoProducto) || v.nombreCorto : ''); });
  protected readonly apoyo = computed(() => {
    const v = this.producto();
    return this.detalle() ?? (v ? [v.marca, v.tamano].filter(Boolean).join(' · ') : '');
  });
}
