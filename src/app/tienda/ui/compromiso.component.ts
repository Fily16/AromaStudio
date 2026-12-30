import { ChangeDetectionStrategy, Component, booleanAttribute, computed, forwardRef, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QueSePaga } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { montosEnteros } from '../nucleo/texto';
import { AcordeonComponent } from './menudencias.component';

/**
 * Junto a «Agregar» y en la bolsa: las tres dudas de quien no conoce la tienda, en tres renglones. Cada una se dice una sola
 * vez por pantalla; el detalle va plegado en `n-envio-y-pago`. (tienda.json → textos.sello_*)
 *   <n-compromisos />   <n-compromisos pago="encargo" />
 *   <n-compromisos sinCobro />   sin «Confirmar no te cobra», donde ya lo dice el botón
 */
@Component({
  selector: 'n-compromisos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="aProvincia() ? 'M4 8.500 12 4l8 4.500v8L12 21l-8-4.500zM4 8.500l8 4.500 8-4.500M12 13v8' : 'M3 7h18v11H3zM3 10.500h18M6.500 15h4'" /></svg><p><b>{{ cuando() }}</b>@if (nota(); as x) { <span>{{ x }}</span> }</p></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 7 2.500v6c0 4.500-3 7.500-7 9.500-4-2-7-5-7-9.500v-6zM8.700 12l2.300 2.300 4.300-4.600" /></svg><p><b>{{ t('sello_original') }}</b><span>{{ t('entregados') }}</span></p></li>
      @if (mal().visible) { <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h12.500a3.750 3.750 0 0 1 0 7.500H9M7.500 5.500 4 9l3.500 3.500" /></svg><p><a routerLink="/ayuda" [fragment]="mal().id">{{ t(aProvincia() ? 'sello_mal_provincia' : 'sello_mal') }}</a></p></li> }
    </ul>
  `,
  styles: `
    :host { display: block; }
    ul { list-style: none; padding: 0; display: grid; gap: 12px; }
    li { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 0 12px; align-items: start; line-height: 1.35; }
    svg { width: 24px; height: 24px; margin-top: -1px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter; }
    b, a { font-weight: 600; } span { display: block; color: var(--n-gris); font-size: .875rem; text-wrap: pretty; }
    a { display: inline-block; padding: 12px 12px 12px 0; margin: -12px 0; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }
  `,
})
export class CompromisosComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  readonly pago = input<QueSePaga>('stock');
  readonly sinCobro = input(false, { transform: booleanAttribute });
  protected readonly mal = computed(() => this.contenido.seccion('ayuda', 'si-algo-sale-mal'));
  protected readonly cuando = computed(() => {
    const d = this.envio.destino(), que = this.pago();
    if (que === 'encargo') return this.t('sello_encargo');
    if (this.aProvincia()) return this.t('sello_provincia');
    if (d && !this.envio.alRecibir(d)) return this.t('sello_antes');
    return this.t(que === 'mixto' ? 'sello_mixto' : d ? 'sello_recibir' : 'sello_recibir_lima');
  });
  protected readonly aProvincia = computed(() => this.envio.aProvincia());
  /** A provincia se paga antes, y se dice; sin destino, que también llega. */
  protected readonly nota = computed(() => {
    const suya = this.pago() === 'encargo' ? '' : this.aProvincia() ? this.t('sello_provincia_nota') : this.envio.destino() ? '' : this.contenido.t('sello_todos_nota', '', { dias: this.envio.dias(PROVINCIA) });
    return [suya, this.sinCobro() ? '' : this.t('sello_cobro')].filter(Boolean).join(' ');
  });
  protected t(clave: string) { return this.contenido.t(clave); }
}

/** El detalle de lo que dicen `n-compromisos` y `n-destino`, plegado: con qué se paga, desde cuándo cuentan los días y qué pasa si llega mal. */
@Component({
  selector: 'n-envio-y-pago',
  imports: [AcordeonComponent, forwardRef(() => SiAlgoComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<n-acordeon [titulo]="contenido.t('envio_y_pago', 'Envío y pago')" [chico]="true">@for (x of dice(); track x) { <p>{{ x }}</p> }<n-si-algo enlace /></n-acordeon>`,
  styles: `:host { display: block; } n-acordeon { border-bottom: 0; } p { margin-bottom: 10px; text-wrap: pretty; }`,
})
export class EnvioYPagoComponent {
  protected contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  readonly pago = input<QueSePaga>('stock');
  /** Lleva productos de belleza: son los que cuentan para el envío gratis. */
  readonly belleza = input(false, { transform: booleanAttribute });
  protected readonly dice = computed(() => {
    const d = this.envio.destino(), que = this.pago(), puede = !d || this.envio.alRecibir(d), t = (c: string) => montosEnteros(this.contenido.t(c));
    return [
      t(que === 'encargo' ? 'pago_encargo' : !puede ? 'pago_antes' : que === 'mixto' ? (d ? 'pago_mixto' : 'pago_mixto_general') : d ? 'pago_lima' : 'pago_general'),
      que === 'stock' ? this.envio.llega(d, puede) : '',
      this.belleza() && d !== PROVINCIA ? t('envio_gratis_regla') : '',
      t('envio_exacto'),
    ].filter(Boolean);
  });
}

/** «90 pedidos entregados…», en el paso de pagar y en la confirmación. (tienda.json → textos.entregados) */
@Component({
  selector: 'n-entregados',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: `:host { display: block; }`,
})
export class EntregadosComponent {
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => this.contenido.t('entregados'));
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
