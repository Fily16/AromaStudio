import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VistaProducto } from '../nucleo/modelos';
import { BolsaService } from '../nucleo/bolsa.service';
import { ViajaDirective } from '../movimiento/transicion';
import { AgregarComponent } from './agregar.component';
import { AvisosService } from './avisos.component';
import { CompararComponent, FavoritoComponent } from './guardar.component';
import { ImagenComponent } from './imagen.component';
import { precioDeHoy } from './precio-hoy';
import { PrecioComponent } from './precio.component';
import { TINTA, tintaSobre } from './tono';

/**
 * Producto en el estante (belleza o perfume). Va dentro de un contenedor `.n-estante`.
 *   <div class="n-estante">@for (v of lista; track v.clave) { <n-tarjeta [producto]="v" /> }</div>
 */
@Component({
  selector: 'n-tarjeta',
  imports: [RouterLink, ViajaDirective, AgregarComponent, CompararComponent, FavoritoComponent, ImagenComponent, PrecioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = producto();
    <article data-tarjeta [class.cerrado]="!v.comprable" [class.oscura]="letra() !== tinta" [style.--tono]="v.tono" [style.--letra]="letra()">
      <div class="escena">
        <a class="foto" [routerLink]="v.ruta" nViaja tabindex="-1" aria-hidden="true">
          <n-imagen data-viaja [class.fundir]="v.tipo === 'perfume'" [imagen]="v.imagen" apoyo="50% 100%" [prioridad]="prioridad()" />
        </a>
        @if (v.esNuevo) { <span class="nuevo">Nuevo</span> }
        <span class="extra"><n-comparar [producto]="v" /><n-favorito [producto]="v" /></span>
        <n-agregar class="poner" [etiqueta]="v.accion.texto + ': ' + v.nombreCorto" [cantidad]="bolsa.cantidadDe(v)" [deshabilitado]="!v.accion.habilitada" (agregar)="agregar()" />
      </div>
      <a class="datos" [routerLink]="v.ruta" nViaja>
        <span class="marca">{{ v.marca }}@if (v.tamano) {, {{ v.tamano }}}</span>
        <h3>{{ v.nombreCorto }}</h3>
      </a>
      <n-precio [precio]="precio()" />
      @if (v.tipo === 'perfume') { <p class="estado">{{ v.estadoTexto }}</p> }
    </article>
  `,
  styles: `
    :host { display: block; container-type: inline-size; height: 100%; }
    article { display: flex; flex-direction: column; height: 100%; padding-bottom: 20px; }
    .escena { position: relative; background: var(--tono); color: var(--letra); aspect-ratio: 4 / 5; overflow: hidden; }
    .foto { position: absolute; inset: 11% 13% 0; display: block; }
    /* El envase se apoya en el borde, como en una repisa. */
    n-imagen { height: 100%; transition: transform var(--n-largo) var(--n-salida); }
    .fundir { mix-blend-mode: multiply; }
    @media (hover: hover) { article:hover n-imagen { transform: translateY(-3.5%); } .extra n-comparar { opacity: 0; } article:hover n-comparar, article:focus-within n-comparar { opacity: 1; } }
    .extra { position: absolute; top: 4px; right: 4px; display: flex; }
    .nuevo { position: absolute; top: 14px; left: 14px; font-size: var(--n-t-minimo); font-weight: 620; }
    .poner { position: absolute; right: 0; bottom: 0; }
    /* Sobre un tono tan oscuro como el botón, un filo lo separa. */
    .oscura .poner { box-shadow: -1px -1px 0 #f6f0ea66; }
    .datos { display: block; color: inherit; text-decoration: none; padding: 14px 14px 0; flex: 1; }
    .marca { font-size: var(--n-t-minimo); color: var(--n-piedra); }
    h3 { font-size: 1.1875rem; font-weight: 600; font-stretch: var(--n-ancho-dato); letter-spacing: -0.015em; line-height: 1.12; margin: 3px 0 16px; text-wrap: balance; }
    @media (hover: hover) { .datos:hover h3 { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: .18em; } }
    n-precio { padding-inline: 14px; }
    .estado { padding-inline: 14px; margin-top: 8px; font-size: var(--n-t-minimo); font-weight: 600; }
    .cerrado .estado { font-weight: 450; color: var(--n-piedra); }
    @container (max-width: 210px) {
      .datos, n-precio, .estado { padding-inline: 10px; }
      h3 { font-size: 1.0625rem; }
      .extra n-comparar { display: none; }
      .foto { inset-inline: 9%; }
    }
  `,
})
export class TarjetaProductoComponent {
  readonly producto = input.required<VistaProducto>();
  readonly prioridad = input(false);
  protected readonly bolsa = inject(BolsaService);
  protected readonly precio = computed(() => precioDeHoy(this.producto()));
  private avisos = inject(AvisosService);
  protected readonly tinta = TINTA;
  protected readonly letra = computed(() => tintaSobre(this.producto().tono));

  protected agregar() {
    const v = this.producto();
    this.avisos.mostrar(this.bolsa.agregar(v), v.estado === 'caja' ? { texto: 'Ver mi caja', ruta: '/arma-tu-caja' } : { texto: 'Ver pedido', ruta: '/cart' });
  }
}
