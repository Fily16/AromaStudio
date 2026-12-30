import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { conRetinoide } from '../nucleo/filtros';
import { VistaProducto } from '../nucleo/modelos';
import { generoTexto } from '../nucleo/perfumes';
import { RegaloService } from '../nucleo/regalo.service';
import { PielService } from '../nucleo/piel.service';
import { ViajaDirective } from '../movimiento/transicion';
import { ComprarComponent } from './comprar.component';
import { FavoritoComponent } from './guardar.component';
import { ImagenComponent } from './imagen.component';
import { OtrasTiendasCortoComponent } from './otras-tiendas.component';
import { precioDeHoy } from './precio-hoy';
import { PrecioComponent } from './precio.component';

/** «Todo tipo de piel», «Piel grasa, normal y mixta»; '' si la ficha no lo dice. */
export function pielEnTarjeta(piel: string[]): string {
  if (piel.includes('todo tipo')) return 'Todo tipo de piel';
  return piel.length ? `Piel ${piel.join(', ').replace(/, ([^,]*)$/, ' y $1')}` : '';
}

/**
 * Producto en una lista (belleza o perfume). Va dentro de `.n-estante`, que comparte sus filas para que el precio y el
 * botón queden alineados entre tarjetas.
 *   <div class="n-estante">@for (v of lista; track v.clave) { <n-tarjeta [producto]="v" /> }</div>
 * En belleza manda qué es, para qué sirve y para qué piel; el nombre del envase va debajo, en gris. Cada dato tiene su fila,
 * a la misma altura en todas, para comparar de un vistazo. La segunda foto sale al pasar el cursor o deslizar con el dedo.
 */
@Component({
  selector: 'n-tarjeta',
  imports: [RouterLink, ViajaDirective, ComprarComponent, FavoritoComponent, ImagenComponent, OtrasTiendasCortoComponent, PrecioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = producto();
    <article data-tarjeta>
      <div class="foto" [class.baja]="simple()" [class.frasco]="!v.belleza" (pointerenter)="mira($event)">
        <a [routerLink]="v.ruta" nViaja tabindex="-1" aria-hidden="true" (scroll)="desliza($event)">
          @if (v.foto; as f) { <n-imagen data-viaja [imagen]="f" alt="" encaje="cubrir" [tamanos]="tamanos" [prioridad]="prioridad()" /> }
          @if (segunda(); as s) { <span class="otra">@if (cerca()) { <n-imagen [imagen]="s" alt="" encaje="cubrir" [tamanos]="tamanos" /> }</span> }
          @if (!v.foto) { <n-imagen data-viaja class="sola" [imagen]="v.imagen" alt="" apoyo="50% 100%" [prioridad]="prioridad()" /> }
        </a>
        @if (v.esNuevo) { <span class="nuevo">Nuevo</span> }
        @if (segunda()) { <span class="puntos" [class.dos]="enSegunda()" aria-hidden="true"><i></i><i></i></span> }
        <n-favorito [producto]="v" />
      </div>
      <h3><a [routerLink]="v.ruta" nViaja>
          <span class="tipo">{{ v.belleza ? v.tipoProducto : v.nombreCorto }}</span>
          @if (v.belleza && v.paraQueCorto) { <span class="sirve">{{ v.paraQueCorto }}</span> }
          @if (paraQuien(); as x) { <span class="sirve">{{ x }}</span> }
          @if (retinol(); as x) { <span class="piel">{{ x }}</span> }
          @if (piel(); as x) { <span class="piel">{{ x }}</span> }
          <span class="nombre">@if (v.tamano) {<span class="tam primero">{{ v.tamano }} · </span>}{{ v.marca }}{{ v.belleza ? ' ' + v.nombreCorto : '' }}@if (v.tamano) {<span class="tam ultimo"> · {{ v.tamano }}</span>}</span>
        </a></h3>
      <div class="hoy"><n-precio [precio]="precio()" /><n-otras-tiendas-corto [producto]="v" />@if (conEnvio() || sumado(); as x) { <p>{{ x }}</p> }</div>
      <n-comprar [producto]="v" />
    </article>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); grid-row: span 7; grid-template-rows: subgrid; padding-bottom: clamp(26px, 3.4vw, 48px); }
    article { display: grid; grid-template-columns: minmax(0, 1fr); grid-row: 1 / -1; grid-template-rows: subgrid; }
    .foto { position: relative; background: var(--n-foto); border-radius: var(--n-radio); aspect-ratio: 4 / 5; overflow: hidden; }
    .foto a { position: absolute; inset: 0; } .foto n-imagen { height: 100%; }
    /* Sin foto propia: el recorte, a la misma altura que en las demás. Multiplicar borra el blanco de las fotos del panel. */
    .foto .sola { position: absolute; inset: 12% 14% 9%; height: auto; mix-blend-mode: multiply; }
    .otra { position: absolute; inset: 0; opacity: 0; background: var(--n-foto); transition: opacity var(--n-medio) var(--n-salida); } .puntos { display: none; }
    @media (hover: hover) { .foto:hover .otra:not(:empty) { opacity: 1; } }
    /* Con el dedo: la foto se desliza a un costado; dos puntos lo avisan. */
    @media (hover: none) {
      .foto a { display: flex; overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; } .foto a::-webkit-scrollbar { display: none; }
      .foto a > :not(.sola) { flex: 0 0 100%; scroll-snap-align: start; } .otra { position: static; opacity: 1; }
      .puntos { position: absolute; bottom: 8px; left: 0; right: 0; display: flex; justify-content: center; gap: 5px; pointer-events: none; } .puntos i { width: 6px; height: 6px; border-radius: 50%; background: var(--n-tinta); opacity: .25; } .puntos:not(.dos) i:first-child, .puntos.dos i:last-child { opacity: .8; }
    }
    n-favorito { position: absolute; top: 0; right: 0; }
    .nuevo { position: absolute; top: 10px; left: 10px; padding: 3px 7px; background: #fff; font-size: .75rem; line-height: 1.35; font-weight: 600; border-radius: var(--n-radio); }
    h3 { grid-row: span 4; font-size: 1rem; line-height: 1.3; font-weight: 400; } h3 a { color: inherit; text-decoration: none; } h3 a, h3 span:not(.tam) { display: block; }
    /* Con sitio para tres o más por fila, cada dato va a la misma altura en todas. */
    @media (min-width: 720px) { h3, h3 a { display: grid; grid-template-rows: subgrid; } h3 a { grid-row: span 4; } }
    .tipo { grid-row: 1; padding-top: 10px; font-weight: 600; letter-spacing: -.005em; text-wrap: balance; }
    .sirve, .piel { font-size: .875rem; line-height: 1.35; margin-top: 3px; text-wrap: balance; } .sirve { grid-row: 2; } .piel { grid-row: 3; }
    .nombre { grid-row: 4; margin-top: 5px; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); text-wrap: pretty; } .tam { white-space: nowrap; } .primero { display: none; }
    @media (hover: hover) { h3 a:hover .tipo { text-decoration: underline; text-underline-offset: .2em; } }
    .hoy { padding-top: 10px; } .hoy p { margin-top: 3px; font-size: .875rem; line-height: 1.35; font-weight: 600; } n-comprar { padding-top: 12px; }
    /* Celular: más productos por pantalla. Se recorta la pared de la foto, no el envase; el nombre va en un renglón, con el tamaño primero. */
    @media (max-width: 719px) {
      :host { padding-bottom: 18px; } .foto { aspect-ratio: 10 / 11; } .foto n-imagen:not(.sola) ::ng-deep img { object-position: 50% 66% !important; }
      .tipo { padding-top: 8px; line-height: 1.25; } .sirve, .piel { margin-top: 1px; font-size: .8125rem; } .nombre { margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .primero { display: inline; } .ultimo { display: none; } .hoy { padding-top: 5px; } n-comprar { padding-top: 8px; }
    }
    /* En computadora el precio se ve sin bajar. */
    @media (min-width: 1000px) { .foto.baja { aspect-ratio: 9 / 10; } .foto.baja.frasco { aspect-ratio: 5 / 4; } }
    @media (min-width: 1000px) { .tipo { padding-top: 16px; } h3 { font-size: 1.0625rem; } .sirve, .piel { font-size: .9375rem; } .nombre { font-size: .875rem; } .hoy { padding-top: 14px; } n-comprar { padding-top: 14px; } }
  `,
})
export class TarjetaProductoComponent {
  readonly producto = input.required<VistaProducto>();
  /** Solo en las que se ven sin bajar. */
  readonly prioridad = input(false);
  /** «S/ 76 a S/ 82 con envío», bajo el precio. Vacío, no ocupa espacio. */
  readonly conEnvio = input('');
  protected readonly sumado = computed(() => this.condiciones.puesto(this.producto(), this.precio().valor));
  /** Textura o uso. No se pide hasta pasar el cursor o empezar a deslizar. */
  protected readonly segunda = computed(() => { const v = this.producto(); return (v.foto && v.belleza?.galeria[0]) || null; });
  private tuPiel = inject(PielService);
  private contenido = inject(ContenidoService);
  private regalo = inject(RegaloService);
  protected readonly simple = computed(() => this.contenido.palanca('destinoSimple'));
  /** Perfumes: «Para ella», «Para él» o «Unisex», solo si su ficha lo dice. (tienda.json → palancas.regalo o destinoSimple) */
  protected readonly paraQuien = computed(() => { const p = this.producto().perfume, c = p?.category; return (!!this.regalo.precio() || this.simple()) && !this.producto().belleza && !!c && ['men', 'women', 'unisex'].includes(c) ? generoTexto(c) : ''; });
  private condiciones = inject(CondicionesService);
  /** «Lleva retinol», antes de entrar: a quien regala lo frenaba enterarse al final. Solo donde la ficha no dice para qué piel es. (interruptor `vuelta3`) */
  protected readonly retinol = computed(() => {
    const b = this.producto().belleza;
    return b && !this.piel() && this.contenido.palanca('vuelta3') && conRetinoide(b) ? this.contenido.t(b.ingredientesSlugs.includes('retinal') ? 'lleva_retinal' : 'lleva_retinol') : '';
  });
  /** Para qué piel, si su ficha lo dice y «para qué sirve» no lo dijo ya. A quien tiene piel sensible, antes el aviso de la marca. */
  protected readonly piel = computed(() => {
    const v = this.producto(), b = v.belleza;
    if (!b) return '';
    return (this.tuPiel.piel() === 'sensible' && b.avisoSensible) || (/\bpiel\b/i.test(v.paraQueCorto) ? '' : pielEnTarjeta(b.piel));
  });
  protected readonly cerca = signal(false);
  protected readonly enSegunda = signal(false);
  protected desliza(ev: Event) { const e = ev.target as HTMLElement; if (e.scrollLeft > 2) this.cerca.set(true); this.enSegunda.set(e.scrollLeft > e.clientWidth / 2); }
  protected mira(ev: PointerEvent) { if (ev.pointerType === 'mouse') this.cerca.set(true); }
  protected readonly precio = computed(() => precioDeHoy(this.producto()));
  protected readonly tamanos = '(max-width: 719px) 46vw, (max-width: 999px) 31vw, 320px';
}
