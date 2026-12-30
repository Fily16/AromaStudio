import { ChangeDetectionStrategy, Component, booleanAttribute, computed, forwardRef, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';

/**
 * Junto al botón de comprar: que confirmar no cobra. Es la razón que dieron quienes sí pidieron. Con `belleza` dice además
 * cuándo se paga en su destino. (tienda.json → textos.sin_cobro*)
 */
@Component({
  selector: 'n-sin-cobro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (cuando(); as x) { <b>{{ x }}</b> } {{ texto() }}`,
  styles: `:host { display: block; text-wrap: pretty; } b { font-weight: 600; }`,
})
export class SinCobroComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  readonly belleza = input(false, { transform: booleanAttribute });
  protected readonly cuando = computed(() => {
    const destino = this.envio.destino();
    if (!this.belleza()) return '';
    return !destino ? this.contenido.t('sin_cobro_general') : this.envio.alRecibir(destino) ? this.contenido.t('sin_cobro_lima', '', { destino }) : '';
  });
  protected readonly texto = computed(() => this.contenido.t('sin_cobro'));
}

/**
 * Lo que pidió quien no conocía la tienda. Junto al botón (ficha y bolsa), dos señales y no más: es original y qué pasa si llega
 * mal. Con `pago` («Tus datos» y confirmación), los pedidos ya entregados. (tienda.json → textos.originales, textos.entregados)
 */
@Component({
  selector: 'n-respaldo',
  imports: [forwardRef(() => SiAlgoComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (pago()) { {{ t('entregados') }} } @else { <p>{{ t('originales') }}</p> <n-si-algo enlace /> }`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.45; } p { text-wrap: pretty; margin-bottom: 6px; }`,
})
export class RespaldoComponent {
  private contenido = inject(ContenidoService);
  readonly pago = input(false, { transform: booleanAttribute });
  protected t(clave: string) { return this.contenido.t(clave); }
}

/** Cómo y cuándo se paga, según el destino. Sin `belleza` (perfumes), antes del envío. (tienda.json → textos.pago*) */
@Component({
  selector: 'n-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<b>Pago:</b> {{ texto() }}`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; } b { font-weight: 600; }`,
})
export class PagoComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  readonly belleza = input(false, { transform: booleanAttribute });
  /** La bolsa lleva además perfumes, que se pagan antes: se dice antes de confirmar. */
  readonly perfumes = input(false);
  /** Ficha: cuándo se paga ya se lee junto al botón; sin destino, aquí solo con qué. */
  readonly corto = input(false, { transform: booleanAttribute });
  protected readonly texto = computed(() => {
    const d = this.envio.destino(), lima = this.envio.alRecibir(d);
    if (!this.belleza() || (d && !lima)) return this.contenido.t('pago_antes');
    if (this.perfumes()) return this.contenido.t(d ? 'pago_mixto' : 'pago_mixto_general');
    return this.contenido.t(d ? 'pago_lima' : this.corto() ? 'pago' : 'pago_general');
  });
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
