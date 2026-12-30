import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, forwardRef, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CondicionesService, QueSePaga } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { montosEnteros } from '../nucleo/texto';
import { IconoComponent } from './icono.component';
import { AcordeonComponent } from './menudencias.component';

/**
 * Junto a «Agregar» y en la bolsa: las tres dudas de quien no conoce la tienda, en tres renglones. Cada una se dice una sola
 * vez por pantalla; a provincia, primero qué pasa si no llega y después que se paga antes; el detalle va plegado en `n-envio-y-pago`. (tienda.json → textos.sello_*)
 *   <n-compromisos />   <n-compromisos pago="encargo" />
 * Sin destino, con el interruptor `fechaLlegada`, lo que está en stock dice entre qué fechas llega a Lima; con destino la dice `n-destino`.
 *   <n-compromisos sinCobro />   en la bolsa: cuándo se paga y que confirmar no cobra ya lo dice el botón, y nada saca de ahí
 */
@Component({
  selector: 'n-compromisos',
  imports: [IconoComponent, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @if (aProvincia() && !adelanto()) { <ng-container [ngTemplateOutlet]="garantia" /> }
      @if (!sinCobro() || aProvincia()) { <li><n-icono [nombre]="aProvincia() && (!adelanto() || sinCobro()) ? 'agencia' : 'pago'" /><p><b>{{ cuando() }}</b>@if (nota(); as x) { <span>{{ x }}</span> }</p></li> }
      @if (enLima(); as f) { <li><n-icono nombre="entregado" /><p><b>{{ f.llega }}</b><span>{{ f.nota }}</span></p></li> }
      <li><n-icono nombre="original" /><p><b>{{ t('sello_original') }}</b><span>{{ t('entregados') }}</span></p></li>
      @if (!aProvincia() || adelanto()) { <ng-container [ngTemplateOutlet]="garantia" /> }
    </ul>
    <ng-template #garantia>@if (mal().visible) { <li><n-icono nombre="devolver" />@if (enSitio()) { <details><summary>{{ siMal() }}</summary><p>{{ mal().texto }}</p></details> } @else { <p>@if (sinCobro()) { <b>{{ siMal() }}</b> } @else { <a routerLink="/ayuda" [fragment]="mal().id">{{ siMal() }}</a> }<span>{{ t(aProvincia() ? 'sello_mal_provincia_nota' : 'sello_mal_nota') }}</span></p> }</li> }</ng-template>
  `,
  styles: `
    :host { display: block; }
    ul { list-style: none; padding: 0; display: grid; gap: 12px; }
    li { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 0 12px; align-items: start; line-height: 1.35; }
    n-icono { margin-top: -1px; }
    summary { padding: 12px 12px 12px 0; margin: -12px 0; font-weight: 600; cursor: pointer; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; } details p { margin-top: 8px; font-size: .875rem; line-height: 1.45; text-wrap: pretty; }
    b, a { font-weight: 600; } span { display: block; color: var(--n-gris); font-size: .875rem; text-wrap: pretty; }
    a { display: inline-block; padding: 12px 12px 12px 0; margin: -12px 0; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }
  `,
})
export class CompromisosComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  readonly pago = input<QueSePaga>('stock');
  readonly sinCobro = input(false, { transform: booleanAttribute });
  /** Ficha: 1 unidad, para decir los dos montos de provincia. */
  readonly precio = input<number | null>(null);
  private condiciones = inject(CondicionesService);
  protected readonly adelanto = computed(() => this.pago() === 'stock' && this.condiciones.conAdelanto());
  protected readonly mal = computed(() => this.contenido.seccion('ayuda', 'si-algo-sale-mal'));
  /** La garantía se abre aquí mismo, con el producto y el botón a la vista. (tienda.json → palancas.sinSalir) */
  protected readonly enSitio = computed(() => this.contenido.palanca('sinSalir'));
  protected readonly cuando = computed(() => {
    const d = this.envio.destino(), que = this.pago();
    if (que === 'encargo') return this.t('sello_encargo');
    if (this.adelanto() && !this.sinCobro()) return montosEnteros(this.condiciones.frase(this.condiciones.base(this.precio())).replace(/\.$/, ''));
    if (this.aProvincia()) return this.t('sello_provincia');
    if (d && !this.envio.alRecibir(d)) return this.t('sello_antes');
    return this.t(que === 'mixto' ? 'sello_mixto' : d ? 'sello_recibir' : 'sello_recibir_lima');
  });
  protected readonly aProvincia = computed(() => this.envio.aProvincia());
  protected readonly siMal = computed(() => this.t(this.aProvincia() ? 'sello_mal_provincia' : 'sello_mal'));
  /** Todavía sin destino: la fecha es la de Lima y se dice; a provincia, su plazo. Lo que va por encargo no la lleva. */
  protected readonly enLima = computed(() => {
    const cuando = this.pago() === 'stock' && !this.envio.destino() ? this.envio.fechaLima() : '';
    return cuando ? { llega: this.contenido.t('fecha_lima', '', { cuando }), nota: this.contenido.t('fecha_lima_nota', '', { dias: this.envio.dias(PROVINCIA) }) } : null;
  });
  /** A provincia se paga antes, y se dice; sin destino, que también llega. */
  protected readonly nota = computed(() => {
    if (this.adelanto()) return montosEnteros([this.t('sello_adelanto_nota'), this.sinCobro() ? '' : this.t('sello_cobro')].filter(Boolean).join(' '));
    if (this.sinCobro()) return '';
    const suya = this.pago() === 'encargo' ? '' : this.aProvincia() ? this.t('sello_provincia_nota') : this.envio.destino() || this.enLima() ? '' : this.contenido.t('sello_todos_nota', '', { dias: this.envio.dias(PROVINCIA) });
    const medios = this.pago() === 'stock' && !this.aProvincia() && (!this.envio.destino() || this.envio.alRecibir(this.envio.destino())) ? this.t('sello_medios') : '';
    return [medios, suya, this.t('sello_cobro')].filter(Boolean).join(' ');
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
  private condiciones = inject(CondicionesService);
  private envio = inject(EnvioService);
  readonly pago = input<QueSePaga>('stock');
  /** Lleva productos de belleza: son los que cuentan para el envío gratis. */
  readonly belleza = input(false, { transform: booleanAttribute });
  protected readonly dice = computed(() => {
    const d = this.envio.destino(), que = this.pago(), puede = !d || this.envio.alRecibir(d), t = (c: string) => montosEnteros(this.contenido.t(c));
    return [
      que === 'stock' && this.condiciones.conAdelanto() ? t('adelanto_detalle') : t(que === 'encargo' ? 'pago_encargo' : !puede ? 'pago_antes' : que === 'mixto' ? (d ? 'pago_mixto' : 'pago_mixto_general') : d ? 'pago_lima' : 'pago_general'),
      que === 'stock' ? this.envio.llega(d, puede) : '',
      this.belleza() && d !== PROVINCIA ? t('envio_gratis_regla') : '',
      // Con precio fijo solo queda algo por confirmar donde no hay tarifa o a provincia con muchas unidades.
      d && this.envio.costo()?.clase === 'exacto' || !d && this.envio.hastaUnidades() ? '' : t('envio_exacto'),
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
  template: `@let x = s(); @if (x.visible) { {{ enlace() && enSitio() ? x.texto : x.textos['corto'] }} @if (enlace() && !enSitio()) { <a routerLink="/ayuda" [fragment]="x.id">{{ x.textos['ver'] }}</a> } }`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; } a { display: inline-block; padding: 12px; margin: -12px; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }`,
})
export class SiAlgoComponent {
  private contenido = inject(ContenidoService);
  readonly enlace = input(false, { transform: booleanAttribute });
  protected readonly enSitio = computed(() => this.contenido.palanca('sinSalir'));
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
