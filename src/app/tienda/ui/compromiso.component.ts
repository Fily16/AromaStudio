import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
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

/**
 * «Si algo sale mal», en una línea: ficha (`enlace` lleva al detalle) y «Tus datos». El texto entero está en Ayuda.
 * Sin texto no se ve. (tienda.json → ayuda/si-algo-sale-mal)
 */
@Component({
  selector: 'n-si-algo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = s(); @if (x.visible) { {{ x.textos['corto'] }} @if (enlace()) { <a routerLink="/ayuda" [fragment]="x.id">{{ x.textos['ver'] }}</a> } }`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; } a { display: inline-block; padding: 12px; margin: -12px; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }`,
})
export class SiAlgoComponent {
  private contenido = inject(ContenidoService);
  readonly enlace = input(false, { transform: booleanAttribute });
  protected readonly s = computed(() => this.contenido.seccion('ayuda', 'si-algo-sale-mal'));
}

/** Quién vende, con su RUC: pie, y junto al pago en la bolsa y «Tus datos». (tienda.json → legales/empresa) */
@Component({
  selector: 'n-vende',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: `:host { display: block; } :host:empty { display: none; }`,
})
export class VendeComponent {
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => { const s = this.contenido.seccion('legales', 'empresa'); return s.visible ? s.texto : ''; });
}
