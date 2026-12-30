import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { CostosEnvioService } from '../nucleo/costos-envio';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { compararTiendas, leerTiendas } from '../nucleo/mercado';
import { ProductoBelleza } from '../nucleo/modelos';
import { porMedida } from '../nucleo/medida';
import { montosEnteros, soles } from '../nucleo/texto';
import TIENDAS from '../../../../public/contenido/precios-tiendas.json';

export const tiendas = leerTiendas(TIENDAS);

/**
 * Para quien compara antes de pagar: lo que buscaría en otra parte, aquí. Puesto en su casa, precio por medida, entre amigas, lo que
 * cobran otras tiendas y qué incluye comprar aquí. Donde otros suelen cobrar menos no se compara. (interruptor `compararPrecio`; textos.comparar_*)
 */
@Component({
  selector: 'n-comparar-precio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (filas(); as l) {
      <section id="comparar" aria-labelledby="t-comparar">
        <h2 class="n-t3" id="t-comparar">{{ t('comparar_titulo') }}</h2>
        <dl>
          @if (l.casa.length) { <div><dt>{{ t('comparar_casa') }}</dt><dd>@for (d of l.casa; track $index) { <p>{{ d }}</p> }</dd></div> }
          @if (otras(); as r) {
            <div><dt>{{ t('comparar_otras') }}</dt><dd>
              <p>{{ r.dice }}</p>
              <ul>@for (x of r.tiendas; track x.nombre) { <li><span>{{ x.nombre || t('comparar_en_linea') }} <small>({{ x.avisos }} {{ x.avisos === 1 ? 'aviso' : 'avisos' }})</small></span><span>{{ x.precio }}</span></li> }</ul>
              <p class="n-nota">{{ r.nota }}</p>
            </dd></div>
          }
          @for (x of l.resto; track x.que) { <div><dt>{{ x.que }}</dt><dd>@for (d of x.dice; track $index) { <p>{{ d }}</p> }</dd></div> }
          <div><dt>{{ t('comparar_aqui') }}</dt><dd><p>{{ incluye() }}</p></dd></div>
        </dl>
      </section>
    }
  `,
  styles: `
    :host { display: block; margin-top: 22px; } :host:empty { display: none; } section { scroll-margin-top: calc(var(--n-encabezado-h) + 16px); }
    dl { margin-top: 8px; font-size: var(--n-t-chico); line-height: 1.45; } dl > div { padding-block: 10px; border-top: 1px solid var(--n-linea); } dt { font-weight: 600; } dd { margin-top: 2px; font-variant-numeric: tabular-nums; } p { text-wrap: pretty; }
    ul { list-style: none; margin: 6px 0; padding: 0; } li { display: flex; justify-content: space-between; gap: 12px; padding-block: 3px; } li span + span { flex: none; } small { color: var(--n-gris); font-size: .875rem; }
  `,
})
export class CompararPrecioComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private costos = inject(CostosEnvioService).costos;
  private condiciones = inject(CondicionesService);
  readonly producto = input.required<ProductoBelleza>();

  protected readonly filas = computed(() => {
    const b = this.producto(), { unidad, caja6: seis } = b.precios;
    if (!this.contenido.palanca('compararPrecio') || !unidad) return null;
    const casa = this.envio.destino() ? [] : this.enCasa(unidad), medida = porMedida(unidad, b.tamano);
    const seisDice = seis && seis < unidad ? [this.t('comparar_seis_dice', { precio: soles(seis), ahorro: soles(unidad - seis), total: soles(6 * (unidad - seis)) }), this.seisGratis(6 * seis)] : [];
    const resto = [{ que: this.t('comparar_seis'), dice: seisDice }, { que: this.t('comparar_medida'), dice: [medida] }].map((x) => ({ ...x, dice: x.dice.filter(Boolean) })).filter((x) => x.dice.length);
    return { casa: casa.filter(Boolean), resto };
  });
  /** Entre 6, en Lima el envío sale gratis. Solo si llega al monto del destino o, sin destino, al de cualquier distrito. */
  private seisGratis(total: number): string {
    const d = this.envio.destino(), montos = d ? [this.condiciones.gratisDesde()] : [...this.costos().distritos.values()].map((c) => c.gratisDesde);
    return montos.length && montos.every((m) => m && total >= m) ? this.t(d ? 'comparar_seis_gratis' : 'comparar_seis_gratis_lima') : '';
  }
  /** Sin destino elegido: la cuenta entera para el distrito más barato de Lima y para provincia. Con destino la hace `n-destino`. */
  private enCasa(precio: number): string[] {
    const { distritos, provincia } = this.costos(), lima = [...distritos.values()].map((c) => c.desde), menos = Math.min(...lima), mas = Math.max(...[...distritos.values()].map((c) => c.hasta));
    const v = (envio: number) => ({ precio: soles(precio), envio: soles(envio), total: soles(precio + envio) });
    return [lima.length ? this.t('comparar_casa_lima', { ...v(menos), mas: soles(precio + mas) }) : '', provincia ? this.t('comparar_casa_provincia', v(provincia.desde)) : ''];
  }
  protected readonly otras = computed(() => {
    const b = this.producto(), r = compararTiendas(tiendas, b.slug, b.precios.unidad, new Date());
    return r && {
      dice: this.t('comparar_mitad', { monto: soles(r.mediana) }), nota: this.t('comparar_nota', { n: r.avisos, fecha: r.fecha }),
      tiendas: r.tiendas.map((x) => ({ nombre: x.nombre, avisos: x.avisos, precio: montosEnteros(x.de === x.a ? soles(x.de) : `${soles(x.de)} a ${soles(x.a)}`) })),
    };
  });
  protected readonly incluye = computed(() => {
    const d = this.envio.destino(), dias = this.envio.dias(d || 'Lima');
    return this.t(!d ? 'comparar_incluye' : d === PROVINCIA ? 'comparar_incluye_provincia' : this.envio.alRecibir(d) ? 'comparar_incluye_recibir' : 'comparar_incluye_antes', { dias });
  });
  protected t(clave: string, valores: Record<string, string | number> = {}) { return montosEnteros(this.contenido.t(clave, '', valores)); }
}
