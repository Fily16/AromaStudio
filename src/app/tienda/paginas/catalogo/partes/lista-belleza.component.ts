import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input } from '@angular/core';
import { DISTRITOS_LIMA } from '../../../../data/distritos-lima';
import { EnvioService, PROVINCIA } from '../../../nucleo/envio.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { VistaProducto } from '../../../nucleo/modelos';
import { NO_SE, PielService, rangoPiel } from '../../../nucleo/piel.service';
import { RutinasService } from '../../../nucleo/rutinas';
import { DosPreguntasComponent, TarjetaProductoComponent } from '../../../ui';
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
  imports: [DosPreguntasComponent, RutinaComponent, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (guia() && noSabe()) {
      <div class="n-marco"><div class="guia" tabindex="-1"><h3>{{ t()['dos_lista'] }}</h3><n-dos-preguntas (listo)="enfocar()" /></div></div>
    } @else if (rutina(); as r) {
      <div class="n-marco"><div class="guia" tabindex="-1"><n-rutina chica [rutina]="r" [titulo]="tituloRutina()" /></div></div>
    }
    <div class="n-estante">
      @for (v of productos(); track v.clave; let i = $index) {
        @if (i === corte()) { <div class="grupo"><h2 class="n-t3">{{ t()['resto'] || 'Los demás productos' }}</h2><p class="n-nota">{{ nota() }}</p></div> }
        <n-tarjeta [producto]="v" [prioridad]="i < 4" [conEnvio]="sumado(v)" />
      }
    </div>
  `,
  styles: `.guia { margin-bottom: 16px; padding: 12px; background: var(--n-papel); border-radius: var(--n-radio); } .guia:focus { outline: none; } h3 { margin-bottom: 8px; font-size: 1rem; font-weight: 600; line-height: 1.3; } @media (min-width: 720px) { .guia { padding: 16px 20px; margin-bottom: 24px; } } .grupo { grid-column: 1 / -1; padding-block: 18px 16px; border-top: 1px solid var(--n-linea); }`,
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
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private injector = inject(Injector);
  private rutinas = inject(RutinasService);
  /** Con la piel elegida, arriba va su rutina; con «No lo sé», las 2 preguntas. La página lo apaga cuando hay otros filtros. */
  readonly guia = input(false);
  readonly categoria = input('');
  protected readonly noSabe = computed(() => this.piel.piel() === NO_SE);
  protected readonly rutina = computed(() => (this.guia() ? this.rutinas.sobreLista(this.piel.piel(), this.categoria()) : null));
  /** Tras responder, el foco pasa a la rutina que aparece en ese mismo sitio. */
  protected enfocar() { afterNextRender(() => this.el.querySelector<HTMLElement>('.guia')?.focus({ preventScroll: true }), { injector: this.injector }); }
  protected readonly tituloRutina = computed(() => this.rutinas.t('en_lista', { piel: this.piel.nombre().toLowerCase() }));
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'piel').textos);
  protected readonly corte = computed(() => cortePiel(this.productos(), this.piel.piel()));
  protected readonly nota = computed(() => (this.productos().some((v) => rangoPiel(v.belleza, this.piel.piel()) === 4) ? 'Su ficha no indica que sean para {piel} o pide probarlos antes.' : this.t()['resto_nota'] || 'Su ficha no indica que sean para {piel}.').replace('{piel}', this.piel.nombre().toLowerCase()));
}
