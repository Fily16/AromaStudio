import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';

/** Junto al botón de comprar: que confirmar no cobra. Es la razón que dieron quienes sí pidieron. (tienda.json → textos.sin_cobro) */
@Component({
  selector: 'n-sin-cobro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: `:host { display: block; text-wrap: pretty; } :host:empty { display: none; }`,
})
export class SinCobroComponent {
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => this.contenido.t('sin_cobro'));
}

/** «Si algo sale mal». No se ve hasta que el dueño escriba qué hace la tienda (tienda.json → ayuda/si-algo-sale-mal). */
@Component({
  selector: 'n-si-algo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = s(); @if (x.visible) { <p><b>{{ x.titulo }}.</b> {{ x.texto }}</p> }`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.45; } p { margin-top: 12px; } b { font-weight: 600; }`,
})
export class SiAlgoComponent {
  private contenido = inject(ContenidoService);
  protected readonly s = computed(() => this.contenido.seccion('ayuda', 'si-algo-sale-mal'));
}
