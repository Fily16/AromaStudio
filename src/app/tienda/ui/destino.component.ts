import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { BolsaService } from '../nucleo/bolsa.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { montosEnteros } from '../nucleo/texto';

/**
 * «¿A dónde te lo enviamos?»: una sola pregunta y, debajo, el envío aproximado y el total con él. Lo elegido se recuerda y
 * rellena «Tus datos». El monto exacto se confirma siempre antes de pagar.
 *   <n-destino [precio]="64" />     ficha: total de 1 unidad o, si ya hay algo en la bolsa, el de la bolsa
 *   <n-destino />                   bolsa
 */
@Component({
  selector: 'n-destino',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label><span>{{ t('envio_pregunta', '¿A dónde te lo enviamos?') }}</span>
      <select (change)="e.elegir($any($event.target).value)">
        <option value="" [selected]="!e.destino()">{{ t('envio_elige', 'Provincia o tu distrito de Lima') }}</option>
        <option [value]="provincia" [selected]="e.aProvincia()">{{ t('envio_provincia', 'Provincia (Arequipa, Ica, Cusco…), por Shalom') }}</option>
        @for (g of grupos; track g.nombre) {
          <optgroup [label]="g.nombre">@for (d of g.distritos; track d) { <option [value]="d" [selected]="d === e.destino()">{{ d }}</option> }</optgroup>
        }
      </select>
    </label>
    <div role="status" [class.con-plazo]="llega()">
      @if (!e.destino()) { <p>{{ t('envio', '') }}</p> }
      @else if (e.rango()) {
        <p><b>Envío {{ e.aProvincia() ? 'por Shalom' : 'a ' + e.destino() + ', por inDrive' }}: aprox. {{ e.rango() }}.</b> @if (e.aProvincia()) { {{ t('envio_sube', 'Sube si llevas más cantidad.') }} }</p>
        @if (suma(); as s) { <p>Total {{ s.de }} con envío: aprox. <b>{{ e.sumadoA(s.total) }}</b>.</p> }
      } @else { <p><b>Envío {{ e.aProvincia() ? 'por Shalom' : 'a ' + e.destino() }}:</b> {{ t('envio_confirmar', 'se confirma por WhatsApp.') }}</p> }
      @if (llega(); as x) { <p>{{ x }}</p> }
      <p class="nota">{{ t('envio_exacto', 'Te confirmamos el monto exacto antes de pagar.') }}</p>
    </div>
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.45; }
    label { display: grid; gap: 6px; } label span { font-weight: 600; }
    select { width: 100%; height: 48px; padding: 0 40px 0 14px; border: 1px solid var(--n-borde); border-radius: var(--n-radio); background: #fff; color: var(--n-tinta); font: 400 1rem/1.2 var(--n-letra); appearance: none; text-overflow: ellipsis;
      background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%); background-size: 6px 6px; background-position: calc(100% - 21px) 21px, calc(100% - 15px) 21px; background-repeat: no-repeat; }
    /* Alto parejo: elegir no mueve lo de abajo. */
    div { margin-top: 8px; min-height: 5.8em; } .con-plazo { min-height: 7.3em; } p { text-wrap: pretty; } b { font-weight: 600; font-variant-numeric: tabular-nums; } .nota { color: var(--n-gris); font-size: .875rem; }
  `,
})
export class DestinoComponent {
  protected readonly e = inject(EnvioService);
  private contenido = inject(ContenidoService);
  private bolsa = inject(BolsaService);
  /** Precio de 1 unidad. Sin él y con la bolsa vacía, solo se dice cuánto cuesta enviar. */
  readonly precio = input<number | null>(null);
  protected readonly suma = computed(() => {
    const c = this.bolsa.cierre(), uno = this.precio();
    return c?.total ? { total: c.total, de: 'de tu bolsa' } : uno ? { total: uno, de: 'de 1 unidad' } : null;
  });
  /** Con perfumes por encargo, que tienen su propio plazo, no se dicen días. */
  readonly encargo = input(false);
  protected readonly llega = computed(() => (this.encargo() ? '' : this.e.llega(this.e.destino())));
  protected readonly provincia = PROVINCIA;
  protected readonly grupos = [{ nombre: 'Lima', distritos: DISTRITOS_LIMA.slice(0, 43) }, { nombre: 'Callao', distritos: DISTRITOS_LIMA.slice(43) }];
  protected t(clave: string, respaldo: string) { return montosEnteros(this.contenido.t(clave, respaldo)); }
}

/**
 * Arriba de una lista, una sola franja con lo que da confianza: cuándo llega (o, con destino elegido, su envío), qué pasa si
 * llega dañado y que confirmar no cobra. `stock`: en perfumes, los días valen solo para los que están en stock.
 */
@Component({
  selector: 'n-confianza',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>{{ texto() }}</p>`,
  styles: `:host { display: block; } p { padding-bottom: 12px; font-size: .875rem; line-height: 1.4; text-wrap: pretty; } @media (min-width: 720px) { p { padding-bottom: 20px; font-size: var(--n-t-chico); } }`,
})
export class ConfianzaComponent {
  private e = inject(EnvioService);
  private contenido = inject(ContenidoService);
  readonly stock = input(false, { transform: booleanAttribute });
  protected readonly texto = computed(() => {
    const mal = this.contenido.seccion('ayuda', 'si-algo-sale-mal'), llega = this.e.enLista();
    return montosEnteros([llega && this.stock() ? `En stock: ${llega[0].toLowerCase()}${llega.slice(1)}` : llega, mal.visible ? mal.textos['lista'] : '', this.contenido.t('sin_cobro_corto')].filter(Boolean).join(' '));
  });
}

/** El envío en dos palabras, para la barra de abajo: el del destino elegido o, antes, entre cuánto y cuánto está. */
@Component({
  selector: 'n-envio-corto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
})
export class EnvioCortoComponent {
  private e = inject(EnvioService);
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => montosEnteros(this.e.rango() ? `envío aprox. ${this.e.rango()}` : this.contenido.t('envio_corto', 'envío aparte')));
}
