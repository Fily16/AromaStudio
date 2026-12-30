import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { montosEnteros, soles } from '../nucleo/texto';
import { ComprarComponent } from './comprar.component';
import { ImagenComponent } from './imagen.component';

/**
 * Bolsa: cuánto falta para el envío gratis al destino elegido, con hasta 3 productos que lo completan. Sin destino, en
 * provincia, donde el envío se paga siempre o si ya es gratis (lo dice `n-destino`), no se ve. (tienda.json → textos.envio_gratis*)
 *   <n-envio-gratis />
 */
@Component({
  selector: 'n-envio-gratis',
  imports: [RouterLink, ComprarComponent, ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (c.faltan()) {
      <p role="status"><b>{{ titulo() }}</b></p>
      <div class="barra" aria-hidden="true"><i [style.width.%]="c.avancePct()"></i></div>
      @if (!sinProductos() && c.sugeridos().productos.length) {
        <p class="n-nota">{{ t(c.sugeridos().completan ? 'envio_gratis_uno' : 'envio_gratis_suma') }}</p>
        <ul>
          @for (v of c.sugeridos().productos; track v.clave) {
            <li>
              <a [routerLink]="v.ruta">@if (v.foto; as f) { <n-imagen [imagen]="f" alt="" encaje="cubrir" tamanos="60px" /> }<span><b>{{ v.tipoProducto }}</b><small>{{ v.nombreCorto }}</small><small class="n-cifra">{{ v.precio.texto }}</small></span></a>
              <n-comprar [producto]="v" discreto />
            </li>
          }
        </ul>
      }
    }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.4; } p b { font-weight: 600; }
    .barra { height: 6px; margin-block: 8px 10px; background: var(--n-linea); } .barra i { display: block; height: 100%; background: var(--n-tinta); transition: width .3s; }
    ul { list-style: none; margin: 6px 0 0; padding: 0; }
    li { display: grid; grid-template-columns: minmax(0, 1fr) 108px; align-items: center; gap: 12px; padding-block: 8px; border-top: 1px solid var(--n-linea); }
    a { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: center; gap: 12px; color: inherit; text-decoration: none; }
    n-imagen { height: 60px; background: var(--n-foto); } span { display: grid; } span b { font-weight: 600; line-height: 1.3; } small { font-size: .875rem; } small:not(.n-cifra) { color: var(--n-gris); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    @media (max-width: 719px) { li:nth-child(n + 3) { display: none; } }
    @media (prefers-reduced-motion: reduce) { .barra i { transition: none; } }
  `,
})
export class EnvioGratisComponent {
  protected readonly c = inject(CondicionesService);
  private envio = inject(EnvioService);
  private contenido = inject(ContenidoService);
  /** Solo cuánto falta: a quien ya dijo que no a un producto no se le ofrecen más. */
  readonly sinProductos = input(false);
  protected readonly titulo = computed(() => montosEnteros(this.t('envio_gratis_falta', { falta: soles(this.c.faltan()), destino: this.envio.destino() })));
  protected t(clave: string, valores: Record<string, string> = {}) { return this.contenido.t(clave, '', valores); }
}
