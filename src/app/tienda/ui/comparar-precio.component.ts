import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { CostosEnvioService } from '../nucleo/costos-envio';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { compararTiendas } from '../nucleo/mercado';
import { porMedida } from '../nucleo/medida';
import { montosEnteros, soles } from '../nucleo/texto';
import { conclusion, nosConviene, tiendas } from '../nucleo/tiendas';

/**
 * Para quien compara antes de pagar. A la vista, lo justo: la conclusión, el total puesto en su casa y qué incluye. Donde afuera suele costar
 * menos no hay titular: el rango va al final, con los avisos a un toque. Plegado, los avisos por
 * tienda con su fecha, el precio por medida y lo que sale entre 6. (interruptor `compararPrecio`; textos.comparar_*)
 *   <n-comparar-precio [clave]="b.slug" [precio]="66" [seis]="61" [tamano]="b.tamano" />
 */
@Component({
  selector: 'n-comparar-precio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (prendida()) {
      <section id="comparar" aria-labelledby="t-comparar">
        <h2 class="n-t3" id="t-comparar">{{ t(otras() || !v3() ? 'comparar_titulo' : 'comparar_titulo_incluye') }}</h2>
        @if (dice() && otras()!.clase !== 'rango') { <p class="dice destaca">{{ dice() }}</p> }
        @if (casa(); as x) { <p>{{ x }}</p> }
        <p>{{ incluye() }}</p>
        @if (otras()?.clase === 'rango') { <p class="dice">{{ dice() }}</p> }
        @if (otras() || (mas().length && !v3())) {
          <details [open]="abierto()" (toggle)="abierto.set($any($event.target).open)">
            <summary>{{ otras() ? t(otras()!.avisos === 1 ? 'comparar_ver_uno' : 'comparar_ver', { n: otras()!.avisos }) : t('comparar_ver_mas') }}</summary>
            @if (otras(); as r) {
              @if (r.puestos.length) {
                <h3>{{ t('comparar_puestos') }}</h3>
                <ul>@for (x of r.puestos; track $index) { <li><span>{{ x.nombre || t('comparar_en_linea') }}@if (x.plazo) { <small> · {{ x.plazo }}</small> }</span><span>@if (x.envio) { {{ dinero(x.precio) }} + {{ dinero(x.envio) }} = } @else { {{ t('comparar_gratis') }} · }<b> {{ dinero(x.precio + x.envio) }}</b></span></li> }</ul>
              }
              <h3>{{ t(r.avisos === 1 ? 'comparar_tabla_uno' : 'comparar_tabla') }}</h3>
              <ul>@for (x of r.tiendas; track x.nombre) { <li><span>{{ x.nombre || t('comparar_en_linea') }}@if (x.avisos > 1) { <small> ({{ x.avisos }} avisos)</small> }</span><span>{{ dinero(x.medio) }}</span></li> }</ul>
              @if (r.avisos > 1) { <p>{{ t('comparar_rango', { de: dinero(r.de), a: dinero(r.a), medio: dinero(r.medio) }) }}</p> }
              <p class="n-nota">{{ t(r.avisos === 1 ? 'comparar_nota_uno' : 'comparar_nota', { n: r.avisos, fecha: r.fecha }) }} {{ r.sinTamano ? t(r.sinTamano === 1 ? 'comparar_sin_tamano_uno' : 'comparar_sin_tamano', { n: r.sinTamano }) : '' }}</p>
            }
            @for (x of mas(); track x.que) { <h3>{{ x.que }}</h3><p>{{ x.dice }}</p> }
          </details>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; margin-top: 22px; } :host:empty { display: none; } section { scroll-margin-top: calc(var(--n-encabezado-h) + 16px); font-size: var(--n-t-chico); line-height: 1.45; font-variant-numeric: tabular-nums; }
    p { margin-top: 6px; text-wrap: pretty; } .destaca { font-weight: 600; } h3 { margin-top: 12px; font-size: inherit; font-weight: 600; line-height: inherit; }
    summary { width: fit-content; padding-block: 11px; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; cursor: pointer; } summary + h3 { margin-top: 0; } details[open] { padding-bottom: 12px; border-bottom: 1px solid var(--n-linea); }
    ul { list-style: none; margin: 4px 0; padding: 0; } li { display: flex; justify-content: space-between; gap: 12px; padding-block: 3px; } li > span + span { flex: none; } small { color: var(--n-gris); font-size: .875rem; }
  `,
})
export class CompararPrecioComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private costos = inject(CostosEnvioService).costos;
  private condiciones = inject(CondicionesService);
  /** La de `claveTiendas`. */
  readonly clave = input.required<string>();
  /** El de 1 unidad. */
  readonly precio = input.required<number | null>();
  readonly tamano = input('');
  /** El de cada una llevando 6; los perfumes no tienen. */
  readonly seis = input<number | null>(null);
  protected readonly dinero = soles;

  private readonly ancla = toSignal(inject(ActivatedRoute).fragment ?? of(null), { initialValue: null });
  /** «Ver los 16 avisos», junto al precio, lo trae aquí ya abierto. */
  protected readonly abierto = linkedSignal(() => { this.clave(); return this.ancla() === 'comparar'; });

  protected readonly prendida = computed(() => this.contenido.palanca('compararPrecio') && !!this.precio());
  protected readonly v3 = computed(() => this.contenido.palanca('vuelta3'));
  protected readonly otras = computed(() => { const r = compararTiendas(tiendas, this.clave(), this.precio(), new Date()); return r && this.v3() && nosConviene(r, this.precio()!) ? null : r; });
  protected readonly dice = computed(() => { const r = this.otras(); return r ? this.t(...conclusion(r, this.precio()!)) : ''; });
  /** Sin destino elegido, el total en Lima y a provincia. Con destino, la cuenta la hace `n-destino`, justo arriba. */
  protected readonly casa = computed(() => {
    const { distritos, provincia } = this.costos(), lima = [...distritos.values()], precio = this.precio();
    if (this.envio.destino() || !precio || !lima.length || !provincia) return '';
    return this.t('comparar_casa', { de: soles(precio + Math.min(...lima.map((c) => c.desde))), a: soles(precio + Math.max(...lima.map((c) => c.hasta))), provincia: soles(precio + provincia.desde) });
  });
  protected readonly mas = computed(() => {
    const uno = this.precio(), seis = this.seis();
    const entre = uno && seis && seis < uno ? [this.t('comparar_seis_dice', { precio: soles(seis), ahorro: soles(uno - seis), total: soles(6 * (uno - seis)) }), this.seisGratis(6 * seis)].join(' ').trim() : '';
    return [{ que: this.t('comparar_seis'), dice: entre }, { que: this.t('comparar_medida'), dice: montosEnteros(porMedida(uno, this.tamano())) }].filter((x) => x.dice);
  });
  /** Entre 6, en Lima el envío sale gratis. Solo si llega al monto del destino o, sin destino, al de cualquier distrito. */
  private seisGratis(total: number): string {
    const d = this.envio.destino(), montos = d ? [this.condiciones.gratisDesde()] : [...this.costos().distritos.values()].map((c) => c.gratisDesde);
    return montos.length && montos.every((m) => m && total >= m) ? this.t(d ? 'comparar_seis_gratis' : 'comparar_seis_gratis_lima') : '';
  }
  protected readonly incluye = computed(() => {
    const d = this.envio.destino(), dias = this.envio.dias(d || 'Lima');
    return this.t(!d ? 'comparar_incluye' : d === PROVINCIA ? 'comparar_incluye_provincia' : this.envio.alRecibir(d) ? 'comparar_incluye_recibir' : 'comparar_incluye_antes', { dias });
  });
  protected t(clave: string, valores: Record<string, string | number> = {}) { return montosEnteros(this.contenido.t(clave, '', valores)); }
}
