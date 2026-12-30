import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { BolsaService } from '../nucleo/bolsa.service';
import { ListadoCatalogo } from '../nucleo/catalogo.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { RegaloService } from '../nucleo/regalo.service';
import { montosEnteros, soles } from '../nucleo/texto';

const GRUPOS = [{ nombre: 'Lima', distritos: DISTRITOS_LIMA.slice(0, 43) }, { nombre: 'Callao', distritos: DISTRITOS_LIMA.slice(43) }];
let cuantos = 0;

/**
 * «¿A dónde te lo enviamos?»: una tarjeta con la pregunta y, debajo, envío, días y total. Lo elegido se recuerda y rellena
 * «Tus datos». Cómo se paga y desde cuándo cuentan los días, en `n-envio-y-pago`.
 *   <n-destino [precio]="64" belleza />   ficha: total de 1 unidad o, si ya hay algo en la bolsa, el de la bolsa
 *   <n-destino />                   bolsa y perfumes
 *   <n-destino campo />             «Tus datos»: solo la pregunta; `escrito` es un lugar que no está en la lista
 */
@Component({
  selector: 'n-destino',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (simple()) {
      <fieldset [attr.aria-describedby]="campo() ? 'n-destino-nota' : null"><legend>{{ t('envio_pregunta', '¿A dónde te lo enviamos?') }}</legend>
        @for (z of zonas(); track z.id) {
          <label class="zona"><input type="radio" [name]="grupo" [value]="z.id" [required]="campo()" [checked]="zona() === z.id" (change)="z.id === 'lima' ? e.aLima() : e.elegir(provincia)"><span><b>{{ z.nombre }}</b>{{ z.nota }}</span></label>
        }
      </fieldset>
      @if (zona() === 'lima') {
        <label class="distrito"><span>{{ t('destino_distrito', 'Tu distrito') }}</span>
          <select name="destino" [required]="campo()" (change)="e.elegir($any($event.target).value)">
            <option value="" [selected]="!e.destino() && !escrito()">{{ t('destino_distrito_elige', 'Elige tu distrito') }}</option>
            @if (escrito() && !e.destino()) { <option [value]="escrito()" selected>{{ escrito() }}</option> }
            @for (g of grupos; track g.nombre) { <optgroup [label]="g.nombre">@for (d of g.distritos; track d) { <option [value]="d" [selected]="d === e.destino()">{{ d }}</option> }</optgroup> }
          </select>
        </label>
      }
    } @else {
    <label><span>{{ t('envio_pregunta', '¿A dónde te lo enviamos?') }}</span>
      <select name="destino" [required]="campo()" [attr.aria-describedby]="campo() ? 'n-destino-nota' : null" (change)="e.elegir($any($event.target).value)">
        <option value="" [selected]="!e.destino() && !escrito()">{{ t('envio_elige', 'Provincia o tu distrito de Lima') }}</option>
        <option [value]="provincia" [selected]="e.aProvincia()">{{ t('envio_provincia', 'Provincia (Arequipa, Cusco…)') }}</option>
        @if (escrito() && !e.destino()) { <option [value]="escrito()" selected>{{ escrito() }}</option> }
        @for (g of grupos; track g.nombre) {
          <optgroup [label]="g.nombre">@for (d of g.distritos; track d) { <option [value]="d" [selected]="d === e.destino()">{{ d }}</option> }</optgroup>
        }
      </select>
    </label>
    }
    @if (!campo()) { <div role="status">
      @if (simple() && zona() === 'lima' && !e.destino()) { <p>{{ t('destino_distrito_falta', '') }}</p> }
      @else if (!e.destino()) { <p>{{ belleza() ? t('envio_belleza', '') : t('envio', '') }}</p> }
      @else {
        @if (fechas(); as f) { <p class="llega">{{ f.si }} <b>{{ f.cuando }}</b>. <span>{{ f.nota }}</span></p> }
        <dl>
          <div><dt>Envío{{ e.aProvincia() ? ' por Shalom' : ' por inDrive' }}</dt><dd>{{ c.gratis() ? 'Gratis' : e.rango() ? e.aprox() + e.rango() : t('envio_confirmar', 'Se confirma por WhatsApp') }}</dd></div>
          @if (!fechas() && dias(); as x) { <div><dt>Llega en</dt><dd>{{ x }}</dd></div> }
          @if (suma(); as s) { @if (e.rango()) { <div class="total"><dt>{{ cuenta() ? t(e.aProvincia() ? 'comparar_total_agencia' : 'comparar_total', '') : 'Total ' + s.de }}</dt><dd>@if (cuenta() && !c.gratis()) { <span class="suma">{{ dinero(s.total) }} + {{ e.rango() }} = </span> }{{ c.gratis() ? dinero(s.total) : e.aprox() + e.sumadoA(s.total) }}</dd></div> } }
          @if (partes(); as p) { <div><dt>{{ t('adelanto_ahora', '') }}</dt><dd>{{ p.envio }}</dd></div><div><dt>{{ t('adelanto_luego', '') }}</dt><dd>{{ p.resto }}</dd></div> }
        </dl>
        @if (e.aProvincia()) { <p>{{ sube() }}@if (simple()) { {{ t('destino_agencia', '') }} }</p> }
        @if (paraGratis(); as x) { <p>{{ x }}</p> }
      }
    </div> }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.45; }
    label { display: grid; gap: 6px; } label span { font-weight: 600; }
    select { width: 100%; height: 48px; padding: 0 40px 0 14px; border: 1px solid var(--n-borde); border-radius: var(--n-radio); background: #fff; color: var(--n-tinta); font: 400 1rem/1.2 var(--n-letra); appearance: none; text-overflow: ellipsis;
      background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%); background-size: 6px 6px; background-position: calc(100% - 21px) 21px, calc(100% - 15px) 21px; background-repeat: no-repeat; }
    fieldset { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; padding: 0; border: 0; min-width: 0; } legend { padding: 0 0 8px; font-weight: 600; }
    .zona { position: relative; display: block; cursor: pointer; } .zona input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
    .zona span { display: block; height: 100%; min-height: 64px; padding: 11px 12px; border: 1px solid var(--n-borde); border-radius: var(--n-radio); background: #fff; font-size: .875rem; font-weight: 400; line-height: 1.35; } .zona b { display: block; font-size: 1rem; font-weight: 600; }
    .zona input:checked + span { border-color: var(--n-tinta); box-shadow: inset 0 0 0 1px var(--n-tinta); } .zona input:focus-visible + span { outline: 2px solid var(--n-tinta); outline-offset: 2px; }
    .distrito { margin-top: 12px; }
    :host(.tarjeta) { padding: 14px; background: var(--n-papel); border-radius: var(--n-radio); }
    [role=status] { margin-top: 10px; } p { text-wrap: pretty; } dl + p { margin-top: 8px; font-size: .875rem; }
    dl div { display: flex; justify-content: space-between; gap: 12px; padding-block: 5px; } dd { flex: none; max-width: 70%; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
    .llega { margin-bottom: 6px; font-size: 1rem; } .llega b { font-weight: 600; } .llega span { display: block; font-size: .875rem; }
    .suma { font-weight: 400; } .total { margin-top: 4px; padding-top: 9px; border-top: 1px solid var(--n-borde); }
  `,
  host: { '[class.tarjeta]': '!campo()' },
})
export class DestinoComponent {
  protected readonly e = inject(EnvioService);
  protected readonly c = inject(CondicionesService);
  protected readonly dinero = soles;
  private contenido = inject(ContenidoService);
  private bolsa = inject(BolsaService);
  private regalo = inject(RegaloService);
  /** Con el interruptor `destinoSimple`: dos botones, Lima y Callao o Provincia; solo Lima pide el distrito. */
  protected readonly simple = computed(() => this.contenido.palanca('destinoSimple'));
  protected readonly grupo = `n-zona-${++cuantos}`;
  protected readonly zona = computed(() => this.e.zona() || (this.escrito() ? 'lima' : ''));
  protected readonly zonas = computed(() => (['lima', 'provincia'] as const).map((id) => ({ id, nombre: this.t(`destino_${id}`, ''), nota: montosEnteros(this.contenido.t(`destino_${id}_nota`, '', { envio: this.e.cuestaDesde(id) })) })));
  /** Precio de 1 unidad. Sin él y con la bolsa vacía, solo se dice cuánto cuesta enviar. */
  readonly precio = input<number | null>(null);
  readonly campo = input(false, { transform: booleanAttribute });
  readonly escrito = input('');
  protected readonly suma = computed(() => {
    const c = this.bolsa.cierre(), uno = this.precio();
    const mas = this.regalo.monto(), con = mas ? 'con envío y empaque' : 'con envío';
    return c?.total ? { total: c.total + mas, de: con } : uno ? { total: uno + mas, de: `de 1 unidad ${con}` } : null;
  });
  /** A provincia, lo que está en stock: cuánto ahora y cuánto cuando llega. */
  protected readonly partes = computed(() => { const s = this.suma(); return s && !this.encargo() && this.c.conAdelanto() ? this.c.partes(s.total) : null; });
  /** Con perfumes por encargo, que tienen su propio plazo, no se dicen días. */
  readonly encargo = input(false);
  /** Es la ficha de un producto de belleza, o la bolsa lleva alguno: ahí vale el envío gratis. */
  readonly belleza = input(false, { transform: booleanAttribute });
  /** Con el interruptor `fechaLlegada`: entre qué fechas. */
  protected readonly fechas = computed(() => (this.encargo() ? null : this.e.fechas(this.e.destino())));
  /** «1 a 2 días»; si se paga antes, cuentan desde el pago. */
  protected readonly dias = computed(() => { const d = this.e.destino(), n = this.encargo() ? '' : this.e.dias(d); return n && (this.e.alRecibir(d) ? n : `${n} desde ${this.e.adelanto() && this.e.aProvincia() ? 'que pagas el envío' : 'el pago'}`); });
  /** Ficha: desde cuánto es gratis o, con algo en la bolsa, cuánto falta. En la bolsa lo dice `n-envio-gratis`. */
  protected readonly paraGratis = computed(() => {
    if (!this.belleza() || this.precio() === null || !this.c.gratisDesde() || this.c.gratis()) return '';
    const v = { falta: soles(this.c.faltan()), destino: this.e.destino(), monto: soles(this.c.gratisDesde()) };
    return this.c.faltan() ? this.contenido.t('envio_gratis_falta', '', v) : this.contenido.t('envio_gratis_desde', '', v);
  });
  /** A provincia: hasta cuántas unidades vale el precio o, si se pasó, que se confirma. */
  protected readonly sube = computed(() => { const n = this.e.hastaUnidades(); return !n ? this.t('envio_sube', '') : this.e.costo()?.clase === 'desde' ? this.contenido.t('envio_pasado', '', { n: n + 1 }) : this.contenido.t('envio_hasta', '', { n }); });
  /** Ficha, con el interruptor `compararPrecio`: la cuenta completa, no solo el resultado. */
  protected readonly cuenta = computed(() => this.precio() !== null && this.contenido.palanca('compararPrecio') && this.e.costo()?.clase === 'exacto');
  protected readonly provincia = PROVINCIA;
  protected readonly grupos = GRUPOS;
  protected t(clave: string, respaldo: string) { return montosEnteros(this.contenido.t(clave, respaldo)); }
}

/**
 * Arriba de una lista, una sola línea: cuándo llega (o, con destino elegido, su envío) y, si hay lugar, qué pasa si llega
 * dañado. En celular solo lo primero. `stock`: en perfumes, los días valen solo para los que están en stock.
 * Con el interruptor `fechaLlegada`, arriba de la belleza van las fechas: sin destino, las de Lima. En perfumes no, porque hay por encargo.
 * Con el interruptor `compararPrecio`, delante va el destino en un renglón: al elegirlo, cada tarjeta dice su total con envío.
 * Con `destinoSimple` ese renglón no sale: el destino se elige en la ficha o la bolsa, y aquí queda la línea con los costos.
 */
@Component({
  selector: 'n-confianza',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (elige()) {
      <label><span>{{ t(e.destino() ? 'comparar_lista_ya' : 'comparar_lista') }}</span>
        <select (change)="e.elegir($any($event.target).value)">
          <option value="" [selected]="!e.destino()">{{ t('comparar_lista_elige') }}</option>
          <option [value]="provincia" [selected]="e.aProvincia()">Provincia</option>
          @for (g of grupos; track g.nombre) { <optgroup [label]="g.nombre">@for (d of g.distritos; track d) { <option [value]="d" [selected]="d === e.destino()">{{ d }}</option> }</optgroup> }
        </select></label>
    }
    @if (!solo()) { <p [class.fecha]="fecha()">{{ fecha() || llega() }} <span>{{ mal() }}</span></p> }`,
  styles: `:host { display: block; } :host:empty { display: none; }
    label { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; font-size: var(--n-t-chico); line-height: 1.3; } label span { display: inline; flex: none; }
    select { flex: 0 1 210px; min-width: 0; height: 44px; padding: 0 30px 0 10px; border: 1px solid var(--n-borde); border-radius: var(--n-radio); background: #fff; color: var(--n-tinta); font: 600 1rem/1.2 var(--n-letra); appearance: none; text-overflow: ellipsis;
      background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%); background-size: 5px 5px; background-position: calc(100% - 17px) 19px, calc(100% - 12px) 19px; background-repeat: no-repeat; }
    @media (max-width: 379px) { p.fecha { font-size: var(--n-t-minimo); line-height: 1.5; } }
    p { padding-bottom: 12px; font-size: .875rem; line-height: 1.4; text-wrap: pretty; } @media (max-width: 619px) { p span { display: none; } } @media (min-width: 720px) { p { padding-bottom: 20px; font-size: var(--n-t-chico); } }`,
})
export class ConfianzaComponent {
  protected readonly e = inject(EnvioService);
  private c = inject(CondicionesService);
  private contenido = inject(ContenidoService);
  readonly stock = input(false, { transform: booleanAttribute });
  /** Portada: solo el destino; los días ya los dice la franja de entrega. */
  readonly solo = input(false, { transform: booleanAttribute });
  protected readonly elige = computed(() => this.contenido.palanca('compararPrecio') && !this.contenido.palanca('destinoSimple'));
  protected readonly provincia = PROVINCIA;
  protected readonly grupos = GRUPOS;
  protected t(clave: string) { return this.contenido.t(clave); }
  private lista = inject(ListadoCatalogo, { optional: true });
  /** «Lima: llega aprox. jue 31 a sáb 2. Provincia: 2 a 5 días.»; con destino, que ya se lee en su renglón, su envío y sus fechas. */
  protected readonly fecha = computed(() => {
    const d = this.e.destino(), fechas = !this.stock() && (d ? this.elige() : !this.contenido.palanca('destinoSimple')) && (!this.lista || this.lista.resultados().some((v) => v.tipo === 'belleza')) ? this.e.fechasMinimas(d || 'Lima') : '';
    if (!fechas) return '';
    if (!d) return montosEnteros(this.contenido.t('fecha_lista_lima', '', { fechas, dias: this.e.dias(PROVINCIA) }));
    const envio = this.c.gratis() ? 'Envío gratis: ' : this.e.rango() ? `Envío ${this.e.aprox()}${this.e.rango()}: ` : '';
    return montosEnteros(envio + this.contenido.t(envio ? 'fecha_lista_destino' : 'fecha_lista_sola', '', { fechas }));
  });
  protected readonly llega = computed(() => { const x = this.e.enLista(!this.stock() && this.c.gratis()); return montosEnteros(x && (this.e.destino() ? `${this.stock() ? 'En stock. ' : ''}${x}` : this.contenido.palanca('destinoSimple') ? `${this.stock() ? 'En stock. ' : ''}${x}` : `${this.stock() ? 'En stock' : 'Envío'}: ${x}`)); });
  protected readonly mal = computed(() => { const s = this.contenido.seccion('ayuda', 'si-algo-sale-mal'); return s.visible ? s.textos['lista'] : ''; });
}

/** El envío en dos palabras, para la barra de abajo: el del destino elegido o, antes, entre cuánto y cuánto está. */
@Component({
  selector: 'n-envio-corto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
})
export class EnvioCortoComponent {
  private e = inject(EnvioService);
  private c = inject(CondicionesService);
  private contenido = inject(ContenidoService);
  /** En la ficha de un producto de belleza: si lo que lleva ya tiene envío gratis, lo dice. */
  readonly belleza = input(false, { transform: booleanAttribute });
  protected readonly texto = computed(() => montosEnteros(this.belleza() && this.c.gratis() ? 'envío gratis' : this.e.rango() ? `envío ${this.e.rango()}` : this.contenido.t('envio_corto', 'envío aparte')));
}
