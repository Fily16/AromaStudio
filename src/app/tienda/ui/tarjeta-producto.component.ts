import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VistaProducto } from '../nucleo/modelos';
import { PielService } from '../nucleo/piel.service';
import { ViajaDirective } from '../movimiento/transicion';
import { ComprarComponent } from './comprar.component';
import { FavoritoComponent } from './guardar.component';
import { ImagenComponent } from './imagen.component';
import { precioDeHoy } from './precio-hoy';
import { PrecioComponent } from './precio.component';

/**
 * Producto en una lista (belleza o perfume). Va dentro de `.n-estante`, que comparte sus filas para que el precio y el
 * botón queden alineados entre tarjetas.
 *   <div class="n-estante">@for (v of lista; track v.clave) { <n-tarjeta [producto]="v" /> }</div>
 * En belleza manda qué es y para qué sirve, en español; el nombre del envase va debajo, en gris.
 */
@Component({
  selector: 'n-tarjeta',
  imports: [RouterLink, ViajaDirective, ComprarComponent, FavoritoComponent, ImagenComponent, PrecioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = producto();
    <article data-tarjeta>
      <div class="foto" (pointerenter)="mira($event)">
        <a [routerLink]="v.ruta" nViaja tabindex="-1" aria-hidden="true">
          @if (v.foto; as f) { <n-imagen data-viaja [imagen]="f" alt="" encaje="cubrir" [tamanos]="tamanos" [prioridad]="prioridad()" /> }
          @if (cerca() && segunda(); as s) { <n-imagen class="otra" [imagen]="s" alt="" encaje="cubrir" [tamanos]="tamanos" /> }
          @if (!v.foto) { <n-imagen data-viaja class="sola" [imagen]="v.imagen" alt="" apoyo="50% 100%" [prioridad]="prioridad()" /> }
        </a>
        @if (v.esNuevo) { <span class="nuevo">Nuevo</span> }
        <n-favorito [producto]="v" />
      </div>
      <div class="datos">
        <h3><a [routerLink]="v.ruta" nViaja>
          @if (v.belleza) { <span class="tipo">{{ v.tipoProducto }}</span> @if (v.paraQueCorto) { <span class="sirve">{{ v.paraQueCorto }}</span> } <span class="nombre">{{ v.nombreCorto }}</span> }
          @else { <span class="tipo">{{ v.nombreCorto }}</span> }
        </a></h3>
        <p>{{ v.marca }}@if (v.tamano) {<span class="tam"> · {{ v.tamano }}</span>}</p>
        @if (aviso(); as a) { <p class="aviso">{{ a }}</p> }
      </div>
      <n-precio [precio]="precio()" />
      <n-comprar [producto]="v" />
    </article>
  `,
  styles: `
    :host { display: grid; grid-row: span 4; grid-template-rows: subgrid; padding-bottom: clamp(26px, 3.4vw, 48px); }
    article { display: grid; grid-row: 1 / -1; grid-template-rows: subgrid; }
    .foto { position: relative; background: var(--n-foto); border-radius: var(--n-radio); aspect-ratio: 4 / 5; overflow: hidden; }
    .foto a { position: absolute; inset: 0; } .foto n-imagen { height: 100%; }
    /* Sin foto propia: el recorte, a la misma altura que en las demás. Multiplicar borra el blanco de las fotos del panel. */
    .foto .sola { position: absolute; inset: 12% 14% 9%; height: auto; mix-blend-mode: multiply; }
    .foto .otra { position: absolute; inset: 0; opacity: 0; transition: opacity var(--n-medio) var(--n-salida); } .foto:hover .otra { opacity: 1; }
    n-favorito { position: absolute; top: 0; right: 0; }
    .nuevo { position: absolute; top: 10px; left: 10px; padding: 3px 7px; background: #fff; font-size: .75rem; line-height: 1.35; font-weight: 600; border-radius: var(--n-radio); }
    .datos { padding-top: 10px; }
    h3 { font-size: 1rem; line-height: 1.3; font-weight: 400; } /* 44 px para tocar, aunque el nombre ocupe una línea. */
    h3 a { display: block; padding: 10px 0 14px; margin: -10px 0 -14px; color: inherit; text-decoration: none; }
    .tipo { display: block; font-weight: 600; letter-spacing: -.005em; text-wrap: balance; }
    .sirve, .nombre { display: block; font-size: .875rem; line-height: 1.35; margin-top: 3px; text-wrap: balance; } .sirve + .nombre { margin-top: 1px; color: var(--n-gris); }
    p { margin-top: 3px; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); } .tam { white-space: nowrap; } .aviso { color: inherit; }
    @media (hover: hover) { h3 a:hover .tipo { text-decoration: underline; text-underline-offset: .2em; } }
    n-precio { padding-top: 10px; align-self: end; } n-comprar { padding-top: 12px; }
    @media (min-width: 1000px) { .datos { padding-top: 16px; } h3 { font-size: 1.0625rem; } .sirve, .nombre { font-size: .9375rem; } p { font-size: .875rem; } n-precio { padding-top: 14px; } n-comprar { padding-top: 14px; } }
  `,
})
export class TarjetaProductoComponent {
  readonly producto = input.required<VistaProducto>();
  /** Solo en las que se ven sin bajar. */
  readonly prioridad = input(false);
  /** Textura o uso, al pasar el cursor. No se pide hasta entonces; en celular esas fotos están en la ficha. */
  protected readonly segunda = computed(() => { const v = this.producto(); return (v.foto && v.belleza?.galeria[0]) || null; });
  private piel = inject(PielService);
  /** Solo a quien dijo tener piel sensible. */
  protected readonly aviso = computed(() => (this.piel.piel() === 'sensible' && this.producto().belleza?.avisoSensible) || '');
  protected readonly cerca = signal(false);
  protected mira(ev: PointerEvent) { if (ev.pointerType === 'mouse') this.cerca.set(true); }
  protected readonly precio = computed(() => precioDeHoy(this.producto()));
  protected readonly tamanos = '(max-width: 719px) 46vw, (max-width: 999px) 31vw, 320px';
}
