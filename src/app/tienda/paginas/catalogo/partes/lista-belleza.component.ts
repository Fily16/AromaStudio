import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DISTRITOS_LIMA } from '../../../../data/distritos-lima';
import { EnvioService, PROVINCIA } from '../../../nucleo/envio.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { VistaProducto } from '../../../nucleo/modelos';
import { PielService, rangoPiel } from '../../../nucleo/piel.service';
import { RutinasService } from '../../../nucleo/rutinas';
import { TarjetaProductoComponent } from '../../../ui';
import { RutinaComponent } from '../../rutinas/partes/rutina.component';

/** Dónde acaba lo indicado para esa piel. -1 si no hay corte que mostrar. */
export function cortePiel(lista: Pick<VistaProducto, 'belleza'>[], piel: string | null): number {
  if (!piel) return -1;
  const i = lista.findIndex((v) => rangoPiel(v.belleza, piel) > 1);
  // Solo si de verdad están en dos grupos: al ordenar por precio van mezclados.
  return i > 0 && lista.slice(i).every((v) => rangoPiel(v.belleza, piel) > 1) ? i : -1;
}

/** Lista de belleza. Con «Tu piel» puesta, dice dónde empiezan los que no son para esa piel: están todos, solo cambia el orden. */
@Component({
  selector: 'n-lista-belleza',
  imports: [RutinaComponent, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n-estante">
      @for (v of productos(); track v.clave; let i = $index) {
        @if (i === donde() && rutina()) { <n-rutina [rutina]="rutina()!" [titulo]="tituloRutina()" /> }
        @if (i === corte()) { <div class="grupo"><h2 class="n-t3">{{ t()['resto'] || 'Los demás productos' }}</h2><p class="n-nota">{{ nota() }}</p></div> }
        <n-tarjeta [producto]="v" [prioridad]="i < 4" [conEnvio]="sumado(v)" />
      }
    </div>
  `,
  styles: `n-rutina { grid-column: 1 / -1; padding: 20px 0 28px; margin-bottom: 28px; border-block: 1px solid var(--n-linea); } .n-estante { grid-auto-flow: row dense; } .grupo { grid-column: 1 / -1; padding-block: 18px 16px; border-top: 1px solid var(--n-linea); }`,
})
export class ListaBellezaComponent {
  readonly productos = input.required<VistaProducto[]>();
  /** Para regalar: cada tarjeta dice cuánto suma con el envío a donde va o, sin destino, entre cuánto y cuánto. */
  readonly conEnvio = input(false);
  private envio = inject(EnvioService);
  private readonly general = computed(() => {
    const c = [...DISTRITOS_LIMA, PROVINCIA].flatMap((d) => this.envio.costoDe(d, 1) ?? []);
    return c.length ? { desde: Math.min(...c.map((x) => x.desde)), hasta: Math.max(...c.map((x) => x.hasta)), gratisDesde: 0 } : null;
  });
  protected sumado(v: VistaProducto): string {
    if (!this.conEnvio() || v.precio.valor === null) return '';
    const d = this.envio.destino(), c = d ? this.envio.costoDe(d, 1) : this.general(), x = this.envio.sumadoA(v.precio.valor, c);
    return x && `${d ? this.envio.aprox(c) : ''}${x} con envío`;
  }
  private piel = inject(PielService);
  private contenido = inject(ContenidoService);
  private rutinas = inject(RutinasService);
  /** La rutina para esa piel, después de los primeros ocho que sí le sirven. */
  protected readonly rutina = computed(() => (this.productos().length > 8 ? this.rutinas.paraPiel(this.piel.piel()) : null));
  protected readonly donde = computed(() => (this.corte() > 0 ? Math.min(8, this.corte()) : 8));
  protected readonly tituloRutina = computed(() => this.rutinas.t('en_lista', { piel: this.piel.nombre().toLowerCase() }));
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'piel').textos);
  protected readonly corte = computed(() => cortePiel(this.productos(), this.piel.piel()));
  protected readonly nota = computed(() => (this.productos().some((v) => rangoPiel(v.belleza, this.piel.piel()) === 4) ? 'Su ficha no indica que sean para {piel} o pide probarlos antes.' : this.t()['resto_nota'] || 'Su ficha no indica que sean para {piel}.').replace('{piel}', this.piel.nombre().toLowerCase()));
}
