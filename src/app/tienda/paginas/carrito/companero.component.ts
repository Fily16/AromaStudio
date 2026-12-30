import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompaneroService } from '../../nucleo/companero.service';
import { ComprarComponent, EnvioGratisComponent } from '../../ui';

/** Bolsa: con una sola unidad, en un renglón, el producto que completa su rutina o el envío gratis. Si no, cuánto falta para el envío gratis. */
@Component({
  selector: 'n-companero',
  imports: [ComprarComponent, EnvioGratisComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (c.oferta(); as o) {
      <div class="uno"><p><a [routerLink]="o.v.ruta">{{ o.v.tipoProducto }}</a>, <span class="n-cifra">{{ o.v.precio.texto }}</span><small>{{ o.nota }}</small></p><n-comprar [producto]="o.v" discreto (click)="listo()" /></div>
    } @else { <n-envio-gratis [sinProductos]="c.respondido()" /> }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.4; }
    .uno { display: grid; grid-template-columns: minmax(0, 1fr) 100px; align-items: center; gap: 12px; margin-top: 12px; padding-block: 8px; border-block: 1px solid var(--n-linea); }
    a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; } small { display: block; font-size: .875rem; color: var(--n-gris); }
    n-envio-gratis:not(:empty) { margin-top: 14px; }
  `,
})
export class CompaneroComponent {
  protected readonly c = inject(CompaneroService);
  private doc = inject(DOCUMENT);
  /** El renglón se va: quien usa teclado sigue en «Continuar». */
  protected listo() { this.c.cerrar(); this.doc.querySelector<HTMLElement>('[data-principal]')?.focus({ preventScroll: true }); }
}
