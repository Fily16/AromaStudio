import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompaneroService } from '../../nucleo/companero.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { ComprarComponent, EnvioGratisComponent, ImagenComponent } from '../../ui';

/** Bolsa: con una sola unidad, el producto que completa su rutina o el envío gratis, y «No, gracias». Si no, cuánto falta para el envío gratis. */
@Component({
  selector: 'n-companero',
  imports: [ComprarComponent, EnvioGratisComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (c.oferta(); as o) {
      <section aria-labelledby="t-companero">
        <h3 id="t-companero">{{ o.titulo }}</h3>
        <div class="uno">
          <a [routerLink]="o.v.ruta">@if (o.v.foto; as f) { <n-imagen [imagen]="f" alt="" encaje="cubrir" tamanos="60px" /> }<span><b class="n-cifra">{{ o.v.precio.texto }}</b><small>{{ o.v.marca }} {{ o.v.nombreCorto }}</small></span></a>
          <n-comprar [producto]="o.v" discreto (click)="listo()" />
        </div>
        @if (o.nota) { <p>{{ o.nota }}</p> }
        <button type="button" class="n-enlace" (click)="listo()">{{ no() }}</button>
      </section>
    } @else { <n-envio-gratis [sinProductos]="c.respondido()" /> }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.4; } section { margin-top: 14px; padding: 12px 14px 4px; border: 1px solid var(--n-linea); }
    h3 { font-size: 1rem; line-height: 1.35; font-weight: 600; text-wrap: pretty; }
    .uno { display: grid; grid-template-columns: minmax(0, 1fr) 108px; align-items: center; gap: 12px; margin-top: 10px; }
    a { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: center; gap: 12px; color: inherit; text-decoration: none; } n-imagen { height: 60px; background: var(--n-foto); }
    b { display: block; font-size: 1.0625rem; font-weight: 600; } small { display: block; font-size: .875rem; line-height: 1.35; color: var(--n-gris); } p { margin-top: 8px; color: var(--n-gris); font-size: .875rem; } button.n-enlace { font: inherit; min-height: 44px; }
    n-envio-gratis:not(:empty) { margin-top: 14px; }
  `,
})
export class CompaneroComponent {
  protected readonly c = inject(CompaneroService);
  private contenido = inject(ContenidoService);
  private doc = inject(DOCUMENT);
  protected no() { return this.contenido.t('companero_no', 'No, gracias'); }
  /** El recuadro se va: quien usa teclado sigue en «Continuar». */
  protected listo() { this.c.cerrar(); this.doc.querySelector<HTMLElement>('[data-principal]')?.focus({ preventScroll: true }); }
}
