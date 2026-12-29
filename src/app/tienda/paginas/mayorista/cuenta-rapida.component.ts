import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, output, viewChild } from '@angular/core';
import { ContenidoService } from '../../nucleo/contenido.service';
import { GananciaService } from '../../nucleo/ganancia.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { precioEn } from '../../nucleo/cuenta-bolsa';
import { Tramo } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent, TonoDirective } from '../../ui';
import { txt } from '../servicio-comun/textos';
import { CampoPrecioComponent } from './campo-precio.component';
import { regla } from './hoja';

/**
 * La cuenta en 10 segundos: un producto, lo que cuesta desde 6 y desde 12 unidades, y lo que queda con el
 * precio de venta que escribe la persona. Las dos reglas comparten medida: se ve qué parte es costo y qué parte ganancia.
 */
@Component({
  selector: 'n-cuenta-rapida',
  imports: [BotonComponent, CampoPrecioComponent, ImagenComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (producto(); as p) {
      <div class="hoja" [nTono]="p.tono">
        <div class="envase">
          @for (x of [p]; track x.slug) { <n-imagen [imagen]="x.recorte" [prioridad]="true" apoyo="50% 100%" /> }
        </div>
        <div class="cuentas">
          <div class="cabeza">
            <p class="n-chico">{{ p.marca }}@if (p.tamano) {, {{ p.tamano }}}</p>
            <h2 class="n-t3">{{ p.nombreCorto }}</h2>
          </div>
          <n-campo-precio class="grande" [slug]="p.slug" [etiqueta]="textos().pregunta" [etiquetaVisible]="true" />
          <div class="reglas" aria-live="polite">
            @for (r of reglas(); track r.tamano) {
              <div class="regla" [class.doce]="r.tamano === 12">
                <p class="datos">
                  <span class="n-chico">Desde {{ r.tamano }}</span>
                  <span><b class="n-cifra">{{ r.costoTexto }}</b> te cuesta</span>
                  @if (r.gana !== null) {
                    <span class="gana" [class.pierde]="r.gana < 0"><b class="n-cifra">{{ r.ganaTexto }}</b> {{ r.gana < 0 ? 'pierdes' : 'te queda' }}</span>
                  }
                </p>
                <div class="barra" aria-hidden="true">
                  <i class="costo" [style.transform]="'scaleX(' + r.costo + ')'"></i>
                  <i class="gano" [style.left.%]="r.costo * 100" [style.transform]="'scaleX(' + r.ganancia + ')'"></i>
                </div>
                @if (r.todoTexto) { <p class="n-chico total">{{ r.todoTexto }}</p> }
              </div>
            }
          </div>
          <p class="cierre">{{ cierre() }}</p>
          <button nBoton="tono" estrella ancho type="button" (click)="usar.emit(p.slug)">{{ textos().usar }}</button>
        </div>
      </div>
      <div class="tira" role="radiogroup" [attr.aria-label]="textos().elegir" #tira (keydown)="flechas($event)">
        @for (x of productos(); track x.slug) {
          <button type="button" role="radio" [attr.aria-checked]="x.slug === p.slug" [attr.tabindex]="x.slug === p.slug ? 0 : -1"
                  [attr.aria-label]="x.marca + ' ' + x.nombreCorto" [style.background]="x.tono" (click)="elegir(x.slug)">
            <n-imagen [imagen]="x.recorte" alt="" apoyo="50% 100%" />
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-width: 0; background: var(--n-papel); color: var(--n-tinta); }
    .hoja { flex: 1; display: grid; grid-template-columns: minmax(0, 34fr) minmax(0, 66fr); min-height: 0; }
    .envase { position: relative; overflow: hidden; background: var(--n-tono); transition: background var(--n-medio); }
    .envase n-imagen { position: absolute; inset: 9% 12% 0; animation: sube var(--n-largo) var(--n-salida); }
    @keyframes sube { from { transform: translateY(60%); } }
    .cuentas { display: flex; flex-direction: column; gap: clamp(12px, 2.1vh, 22px); padding: clamp(18px, 3.2vh, 36px) clamp(16px, 2.6vw, 44px); }
    .cabeza h2 { margin-top: 2px; }
    n-campo-precio { max-width: 380px; }
    .reglas { display: grid; gap: clamp(12px, 2vh, 20px); margin-top: auto; }
    .datos { display: flex; align-items: baseline; gap: 4px 18px; flex-wrap: wrap; font-size: var(--n-t-chico); }
    .datos .n-chico { min-width: 5.2em; font-weight: 620; }
    .datos b { font-size: clamp(1.75rem, 3.9vh, 2.4rem); margin-right: 5px; }
    .doce .datos b { font-size: clamp(2.25rem, 6vh, 3.6rem); }
    .gana { margin-left: auto; }
    .pierde { color: var(--n-aviso); }
    .barra { position: relative; height: clamp(20px, 4vh, 40px); margin-top: 8px; overflow: hidden; background: repeating-linear-gradient(90deg, var(--n-tinta) 0 6px, transparent 6px 12px) 0 100% / 100% 2px no-repeat; }
    .doce .barra { height: clamp(34px, 8vh, 80px); }
    .barra i { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; transform-origin: 0 50%; transition: transform var(--n-medio) var(--n-salida); }
    .costo { background: var(--n-tinta); }
    .gano { background: var(--n-tono); box-shadow: inset 0 0 0 2px var(--n-tinta); transition: transform var(--n-medio) var(--n-salida), left var(--n-medio) var(--n-salida); }
    .total { margin-top: 5px; }
    .cierre { font-size: var(--n-t-cuerpo); font-weight: 560; text-wrap: balance; }
    .tira { position: relative; display: flex; overflow-x: auto; scrollbar-width: none; border-top: 2px solid var(--n-tinta); overscroll-behavior-x: contain; }
    .tira button { position: relative; flex: 1 0 58px; height: 72px; border: 0; padding: 8px 6px 0; cursor: pointer; overflow: hidden; }
    .tira n-imagen { height: 100%; transition: transform var(--n-medio) var(--n-salida); transform: translateY(16%); }
    .tira [aria-checked='true'] n-imagen { transform: none; }
    .tira [aria-checked='true']::after { content: ''; position: absolute; inset: auto 0 0; height: 5px; background: var(--n-tinta); box-shadow: 0 -2px 0 var(--n-papel); }
    .tira button:focus-visible { outline-offset: -5px; box-shadow: none; }
    @media (hover: hover) { .tira button:hover n-imagen { transform: none; } }
    @media (max-width: 700px) {
      :host { flex-direction: column-reverse; }
      .tira { border-top: 0; border-bottom: 2px solid var(--n-tinta); }
      .tira button { flex: 0 0 56px; height: 64px; }
      .hoja { grid-template-columns: minmax(0, 26fr) minmax(0, 74fr); }
      .envase n-imagen { inset: 12% 8% 0; }
      .cuentas { padding: 14px 16px 18px; gap: 12px; }
      .cuentas button { min-height: 52px; font-size: 1rem; padding-inline: 16px; gap: 8px; }
      :host ::ng-deep n-campo-precio.grande .campo { height: 58px !important; font-size: 1.9rem !important; line-height: 54px !important; }
      :host ::ng-deep n-campo-precio.grande input { height: 54px !important; }
      .datos { gap: 2px 12px; } .datos .n-chico { width: 100%; }
      .datos b { font-size: 1.45rem; } .doce .datos b { font-size: 1.75rem; }
      .barra { height: 12px; } .doce .barra { height: 20px; }
      .total { display: none; } .doce .total { display: block; }
    }
  `,
})
export class CuentaRapidaComponent {
  /** La persona quiere llevar este producto a la hoja de pedido. */
  readonly usar = output<string>();
  protected readonly g = inject(GananciaService);
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private tira = viewChild<ElementRef<HTMLElement>>('tira');

  protected readonly productos = computed(() => this.catalogo.paraBolsa().map((v) => v.belleza!));
  /** El que se eligió; de entrada, el primero que se vende directo. */
  protected readonly producto = computed(() => this.productos().find((p) => p.slug === this.g.slug()) ?? this.productos()[0] ?? null);
  protected readonly textos = computed(() => {
    const s = this.contenido.seccion('mayorista', 'portada');
    return {
      pregunta: txt(s, 'pregunta', '¿A cuánto lo venderías?'), elegir: txt(s, 'elegir', 'Elige un producto'),
      usar: txt(s, 'usar', 'Ponerlo en mi pedido'), falta: txt(s, 'falta', 'Escribe tu precio y mira cuánto te queda.'),
    };
  });
  private readonly venta = computed(() => this.g.precios()[this.producto()?.slug ?? ''] ?? null);
  protected readonly reglas = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const v = this.venta();
    const medida = Math.max(p.precios.caja6 * (v == null ? 1.25 : 1), v ?? 0);
    return ([6, 12] as Tramo[]).map((tamano) => {
      const costo = precioEn(p, tamano);
      const gana = v == null ? null : Math.round((v - costo) * 100) / 100;
      return {
        tamano, costoTexto: soles(costo), gana, ganaTexto: gana == null ? '' : soles(Math.abs(gana)),
        todoTexto: gana == null ? '' : `${gana < 0 ? 'Pierdes' : 'Te quedan'} ${soles(Math.abs(gana * tamano))} si vendes las ${tamano}`,
        ...regla(costo, v, medida),
      };
    });
  });
  protected readonly cierre = computed(() => {
    const p = this.producto();
    if (!p) return '';
    const dif = p.precios.caja6 - p.precios.caja12;
    return `Desde 12 pagas ${soles(dif)} menos por cada uno.${this.venta() == null ? ` ${this.textos().falta}` : ''}`;
  });

  protected elegir(slug: string) { this.g.elegirProducto(slug); }
  protected flechas(ev: KeyboardEvent) {
    const paso = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[ev.key];
    if (!paso) return;
    ev.preventDefault();
    const l = this.productos();
    const i = (l.findIndex((x) => x.slug === this.producto()?.slug) + paso + l.length) % l.length;
    this.elegir(l[i].slug);
    const b = this.tira()?.nativeElement.children[i] as HTMLElement | undefined;
    b?.focus();
    b?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
}
