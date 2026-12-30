import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, booleanAttribute, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { BolsaService } from '../nucleo/bolsa.service';
import { CatalogoService } from '../nucleo/catalogo.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { elegir } from '../nucleo/elegir';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { VistaProducto } from '../nucleo/modelos';
import { NO_SE, PielService } from '../nucleo/piel.service';
import { RegaloService } from '../nucleo/regalo.service';
import { rellenar } from '../nucleo/texto';
import { BotonComponent } from './boton.component';
import { ComprarComponent } from './comprar.component';
import { ImagenComponent } from './imagen.component';
import { MediosPagoComponent } from './medios-pago.component';
import { DosPreguntasComponent } from './piel.component';

/**
 * Para quien no sabe cuál llevar: UN producto con su motivo, su total con envío y su botón, y otro más barato. Con `plegado`
 * es un solo renglón que se abre al tocarlo. La piel no se vuelve a preguntar: usa la ya elegida o, sin ella, lo que sirve a todas.
 * No sale a quien está comprando un regalo. Interruptor: tienda.json → palancas.ayudaElegir. Textos: tienda.json → catalogo/elegir.
 *   <n-para-empezar plegado />                portada y rutinas
 *   <n-para-empezar categoria="cremas" />     dentro de una categoría: solo de ahí
 */
@Component({
  selector: 'n-para-empezar',
  imports: [BotonComponent, ComprarComponent, DosPreguntasComponent, ImagenComponent, MediosPagoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (prendida() && eleccion(); as e) {
      <section [attr.aria-label]="t('abrir')" [class.abierta]="abierta()">
        <button type="button" class="abre" [attr.aria-expanded]="abierta()" (click)="alternar()">
          <span>@if (abierta()) { <b>{{ t('titulo') }}</b> } @else { <b>{{ t('abrir') }}</b>&ngsp;<span class="mas">{{ t('abrir_mas') }}</span> }</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
        </button>
        @if (abierta()) {
          @if (metas().length > 1) {
            @if (v3()) { <p class="busca" aria-hidden="true">{{ t('metas_buscas') }}</p> }
            <div class="metas" role="group" [attr.aria-label]="t(v3() ? 'metas_buscas' : 'metas')">@for (m of metas(); track m.slug) { <button type="button" class="n-filtro" [attr.aria-pressed]="m.slug === cual()" (click)="meta.set(m.slug)">{{ m.dice }}</button> }</div>
          }
          <div class="uno">
            <a class="foto" [routerLink]="e.v.ruta" tabindex="-1" aria-hidden="true"><n-imagen [imagen]="e.v.foto ?? e.v.imagen" alt="" encaje="cubrir" apoyo="50% 66%" tamanos="(max-width: 719px) 104px, 180px" /></a>
            <div class="que">
              <a [routerLink]="e.v.ruta"><b>{{ e.v.tipoProducto }}</b><small>{{ e.v.marca }} {{ e.v.nombreCorto }}</small></a>
              <p aria-live="polite">{{ motivo() }}</p>
              <p class="cuanto"><strong class="n-cifra">{{ e.v.precio.texto }}</strong> <span>{{ conEnvio(e.v) }}</span></p>
            </div>
            <div class="hacer">
              <n-medios-pago />
              <n-comprar [producto]="e.v" grande />
              <p class="n-nota">{{ seguro() }}</p>
              @if (bolsa.cantidadDe(e.v)) { <a nBoton ancho routerLink="/cart">{{ t('ver_bolsa') }}</a> }
            </div>
          </div>
          @if (e.otro; as o) {
            <div class="otro">
              <p><span>{{ t(o.barato ? 'barato' : 'otro') }}</span><a [routerLink]="o.v.ruta">{{ o.v.tipoProducto }}@if (o.v.paraQueCorto) {, {{ o.v.paraQueCorto }}}</a> <b>{{ o.v.precio.texto }}</b></p>
              <n-comprar [producto]="o.v" discreto />
            </div>
          }
          @if (!piel.piel()) { <details><summary>{{ t('tu_piel') }}</summary><n-dos-preguntas (listo)="respondio()" /></details> }
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; container-type: inline-size; } :host:empty { display: none; } @container (max-width: 260px) { .mas { display: none; } }
    section { margin-bottom: 14px; background: var(--n-papel); border-radius: var(--n-radio); } .abierta { padding-bottom: 14px; } .abierta > :not(.abre) { margin-inline: 12px; }
    .abre { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; padding: 8px 12px; border: 0; background: none; color: inherit; font: 400 var(--n-t-chico)/1.3 var(--n-letra); text-align: left; cursor: pointer; }
    .abre b { font-weight: 600; } .abierta .abre b { font-size: var(--n-t-3); } .abre:hover b { text-decoration: underline; text-underline-offset: .2em; }
    svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; } .abierta svg { rotate: 180deg; }
    .busca { margin-bottom: 8px; font-size: var(--n-t-chico); font-weight: 600; } .metas { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
    .uno { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 12px; } .foto { aspect-ratio: 4 / 5; align-self: start; background: var(--n-foto); border-radius: var(--n-radio); overflow: hidden; } .foto n-imagen { height: 100%; }
    .que a { display: block; color: inherit; text-decoration: none; } .que a:hover b { text-decoration: underline; text-underline-offset: .2em; } .que b { display: block; font-weight: 600; line-height: 1.3; } small { display: block; margin-top: 2px; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); }
    .que p { margin-top: 6px; font-size: .875rem; line-height: 1.4; text-wrap: pretty; } .cuanto strong { display: block; font-size: 1.375rem; } .cuanto span { font-weight: 600; }
    .hacer { grid-column: 1 / -1; display: grid; gap: 8px; align-content: center; }
    .otro { display: grid; grid-template-columns: minmax(0, 1fr) 116px; align-items: center; gap: 12px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--n-linea); font-size: .875rem; line-height: 1.4; }
    .otro span { display: block; font-weight: 600; } .otro a { margin-right: 6px; color: inherit; text-underline-offset: .25em; text-decoration-thickness: 1px; } .otro b { font-weight: 600; white-space: nowrap; }
    summary { width: fit-content; margin-top: 4px; padding-block: 12px; font-size: var(--n-t-chico); line-height: 1.4; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; cursor: pointer; }
    @media (min-width: 720px) {
      section { margin-bottom: 24px; } .abre { padding-inline: 20px; } .abierta { padding-bottom: 20px; } .abierta > :not(.abre) { margin-inline: 20px; }
      .uno { grid-template-columns: 132px minmax(0, 1fr) minmax(0, 300px); gap: 20px; max-width: 960px; } .hacer { grid-column: auto; } .otro { max-width: 960px; grid-template-columns: minmax(0, 1fr) 300px; } .otro span { display: inline; margin-right: 6px; }
    }
  `,
})
export class ParaEmpezarComponent {
  readonly plegado = input(false, { transform: booleanAttribute });
  readonly categoria = input('');
  protected readonly piel = inject(PielService);
  protected readonly bolsa = inject(BolsaService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private regalo = inject(RegaloService);
  protected readonly prendida = computed(() => this.contenido.palanca('ayudaElegir') && !this.regalo.paraOtro());
  protected readonly abierta = linkedSignal(() => !this.plegado());
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private injector = inject(Injector);
  protected alternar() { this.abierta.set(!this.abierta()); if (this.abierta()) this.subir(); }
  protected readonly v3 = computed(() => this.contenido.palanca('vuelta3'));
  /** Al responder, las preguntas se van y la pantalla quedaba en otros productos: se vuelve a lo recomendado. */
  protected respondio() { if (!this.v3()) return; this.subir(); afterNextRender(() => this.el.querySelector<HTMLElement>('.abre')?.focus({ preventScroll: true }), { injector: this.injector }); }
  /** Lo deja al inicio de la pantalla: abierto al pie, el precio y el botón quedarían debajo. */
  subir() { afterNextRender(() => this.el.scrollIntoView?.({ block: 'start', behavior: matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }), { injector: this.injector }); }
  private readonly s = computed(() => this.contenido.seccion('catalogo', 'elegir'));
  protected t(clave: string) { return this.s().textos[clave] ?? ''; }

  /** «Protegerme del sol», «Hidratar»…: solo lo que tiene algo para esa piel. En una categoría no se elige: es esa. */
  protected readonly metas = computed(() => (this.categoria() ? [] : this.s().items.map((i) => ({ slug: i.id, dice: (this.v3() && this.t(`busca_${i.id}`)) || i.titulo })).filter((m) => elegir(this.catalogo.belleza(), this.piel.piel(), m.slug))));
  protected readonly meta = signal('');
  protected readonly cual = computed(() => this.categoria() || (this.metas().find((m) => m.slug === this.meta()) ?? this.metas()[0])?.slug || '');
  protected readonly eleccion = computed(() => elegir(this.catalogo.belleza(), this.piel.piel(), this.cual(), !!this.categoria()));

  protected readonly motivo = computed(() => {
    const e = this.eleccion(), p = this.piel.piel();
    if (!e) return '';
    const sirve = !p || p === NO_SE ? this.t('sirve_todas') : rellenar(this.t('sirve'), { piel: this.piel.nombre().toLowerCase() });
    return [e.porque || (e.menor ? '' : e.v.belleza!.paraQue), sirve, e.menor ? this.t('menor') : ''].filter(Boolean).join(' ');
  });

  /** Lo que más tranquilizó a quienes pidieron: que confirmar no cobra y qué pasa si algo sale mal. */
  protected readonly seguro = computed(() => [this.contenido.t('sello_cobro'), this.contenido.t(this.envio.aProvincia() ? 'sello_mal_provincia' : 'sello_mal')].filter(Boolean).map((x) => x.replace(/\.?$/, '.')).join(' '));

  /** «S/ 84 con envío a provincia» o, sin destino, lo de Lima y lo de provincia. */
  protected conEnvio(v: VistaProducto): string {
    const total = v.precio.valor, d = this.envio.destino(), de = (x: string) => this.envio.costoDe(x, 1);
    if (total === null) return '';
    if (d) { const c = de(d), x = this.envio.sumadoA(total, c); return x && rellenar(this.t('total_destino'), { total: this.envio.aprox(c) + x, destino: d === PROVINCIA ? 'provincia' : d }); }
    const l = DISTRITOS_LIMA.flatMap((x) => de(x) ?? []), lejos = this.envio.sumadoA(total, de(PROVINCIA));
    if (!l.length || !lejos) return '';
    return rellenar(this.t('total_general'), { lima: this.envio.sumadoA(total, { desde: Math.min(...l.map((c) => c.desde)), hasta: Math.max(...l.map((c) => c.hasta)), gratisDesde: 0 }), provincia: lejos });
  }
}
