import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, input, output, signal, untracked, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CajaService } from '../../../nucleo/caja.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { ImagenEditable, VistaProducto } from '../../../nucleo/modelos';
import { PreferenciasService } from '../../../movimiento';
import { BotonComponent } from '../../../ui/boton.component';
import { ImagenComponent } from '../../../ui/imagen.component';
import { TarjetaProductoComponent } from '../../../ui/tarjeta-producto.component';
import { conPrecioDeCaja, huecoFinal, lugarDeDoble } from './estante';

/** Casilla doble del estante: la portada de una categoría o el macro 3D de una textura. Lleva a sus productos. */
export interface CasillaDoble { tipo: 'categoria' | 'textura'; slug: string; nombre: string; texto: string; total: number; tono: string; imagen: ImagenEditable }
interface Casilla { clave: string; v?: VistaProducto; d?: CasillaDoble; corte?: { ancho: string }; i: number }

/** Productos entre una casilla doble y la siguiente. */
export const CADA = 6;

/**
 * Estante de productos que se reacomoda: al filtrar u ordenar, las casillas que quedan viajan a su nuevo lugar (320 ms)
 * y al cambiar de caja (6/12) las etiquetas de precio se voltean.
 */
@Component({
  selector: 'n-estante-vivo',
  imports: [BotonComponent, ImagenComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n-estante" #estante>
      @for (c of casillas(); track c.clave) {
        @if (c.v; as v) { <n-tarjeta [attr.data-c]="c.clave" [producto]="v" [prioridad]="prioridad() && c.i < 2" /> }
        @if (c.corte; as k) {
          <div class="corte" [style.grid-column]="k.ancho"><h3 class="n-t3">{{ grupo()['grupo_cerrado'] || 'Por encargo, cuando abra' }}</h3>
            <p>{{ grupo()['grupo_cerrado_nota'] || 'En su ficha puedes pedir que te avisemos por WhatsApp.' }}</p></div>
        }
        @if (c.d; as d) {
          <button type="button" class="doble" [attr.data-c]="c.clave" [style.background]="d.tono" (click)="verDoble.emit(d)">
            <n-imagen [imagen]="d.imagen" alt="" encaje="cubrir" />
            <span class="rotulo"><b class="n-t2">{{ d.nombre }}</b><span>{{ d.texto }}</span>
            <span class="ver">{{ d.total === 1 ? 'Ver el producto' : 'Ver los ' + d.total + ' productos' }}</span></span>
          </button>
        }
      }
      @if (guia() && hueco(); as h) {
        <div class="guia" [style.grid-column]="'span ' + h">
          <p class="n-t3">¿No sabes cuál va con tu piel?</p>
          <a nBoton="linea" routerLink="/rutina">Encontrar mi rutina</a>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    /* Una columna más que el estante común: en computadora el precio y el + de la primera fila entran sin bajar. */
    .n-estante { grid-template-columns: repeat(auto-fill, minmax(clamp(168px, 18.4vw, 310px), 1fr)); }
    /* Con el encargo cerrado: llena lo que queda de la fila y abre el grupo de los que esperan. Las fotos no se apagan. */
    .corte { display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; padding: 26px var(--n-margen) 22px 16px; background: var(--n-papel); font-size: var(--n-t-chico); line-height: 1.4; }
    .corte h3 { max-width: 11em; font-size: var(--n-t-2); line-height: .98; } .corte p { max-width: 24em; }
    :host .n-estante ::ng-deep n-tarjeta article.cerrado n-imagen { opacity: 1; }
    .doble { position: relative; grid-column: span 2; min-height: clamp(260px, 30vw, 420px); border: 0; padding: 0; overflow: hidden; cursor: pointer; font: inherit; text-align: left; display: block; }
    .doble n-imagen { position: absolute; inset: 0; transition: transform 900ms var(--n-salida); }
    .rotulo { position: absolute; left: 0; bottom: 0; display: grid; gap: 6px; max-width: min(100%, 25rem); padding: 18px 20px 16px 16px; background: #fff; color: var(--n-tinta); font-size: var(--n-t-chico); line-height: 1.35; }
    .ver { font-weight: 620; text-decoration: underline; text-underline-offset: .22em; margin-top: 4px; }
    @media (hover: hover) { .doble:hover n-imagen { transform: scale(1.05); } }
    @media (max-width: 700px) { .doble { min-height: 104vw; } }
    .guia { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 22px 16px 20px; background: #bfe3b4; }
    .guia p { max-width: 12ch; font-size: clamp(1.5rem, 1.1rem + 1.4vw, 2.3rem); line-height: 1; } .guia a { min-height: 48px; padding-inline: 18px; font-size: 1rem; }
  `,
})
export class EstanteVivoComponent {
  readonly productos = input.required<VistaProducto[]>();
  /** Casillas dobles, una cada seis productos. Vacío = solo productos (cuando hay filtros). */
  readonly dobles = input<CasillaDoble[]>([]);
  /** Rellena el final de la última fila con la ayuda para elegir. */
  readonly guia = input(false);
  readonly prioridad = input(false);
  readonly verDoble = output<CasillaDoble>();

  private caja = inject(CajaService);
  private contenido = inject(ContenidoService);
  protected readonly grupo = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos);
  private pref = inject(PreferenciasService);
  private estante = viewChild.required<ElementRef<HTMLElement>>('estante');
  private readonly columnas = signal(0);

  protected readonly casillas = computed<Casilla[]>(() => {
    const t = this.caja.tamano();
    const ps = this.productos();
    const cols = this.columnas();
    const out: Casilla[] = ps.map((v, i) => ({ clave: v.clave, v: conPrecioDeCaja(v, t), i }));
    // Los que esperan la apertura llegan al final (ver `hoyPrimero`); ahí se corta la lista.
    const k = ps.findIndex((v) => v.estado === 'encargo-cerrado');
    if (k >= 0) out.splice(k, 0, { clave: 'corte', corte: { ancho: k && huecoFinal(k, cols) ? `span ${huecoFinal(k, cols)}` : '1 / -1' }, i: -1 });
    let puestas = 0;
    this.dobles().forEach((x, n) => {
      const en = lugarDeDoble(CADA * (n + 1), ps.length - 1, cols, puestas * 2);
      if (en < 0) return;
      out.splice(en + puestas, 0, { clave: `${x.tipo}:${x.slug}`, d: x, i: -1 });
      puestas++;
    });
    return out;
  });
  protected readonly hueco = computed(() => huecoFinal(this.casillas().reduce((s, c) => s + (c.d ? 2 : 1), 0), this.columnas()));

  private antes = new Map<string, DOMRect>();
  private ultimoTamano = 0;

  constructor() {
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.estante().nativeElement;
      const contar = () => this.columnas.set(getComputedStyle(el).gridTemplateColumns.split(' ').length);
      contar();
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(contar);
        ro.observe(el);
        salir.onDestroy(() => ro.disconnect());
      }
    });
    // Corre ANTES de repintar: guarda dónde estaba cada casilla.
    effect(() => { this.productos(); untracked(() => this.recordar()); });
    // Y después de repintar, cada una viaja desde ahí.
    afterRenderEffect(() => { this.productos(); untracked(() => this.mover()); });
    afterRenderEffect(() => { const t = this.caja.tamano(); untracked(() => this.voltear(t)); });
  }

  private celdas(): HTMLElement[] { return [...this.estante().nativeElement.querySelectorAll<HTMLElement>('[data-c]')]; }
  private animable(): boolean { return !this.pref.quieto() && typeof Element.prototype.animate === 'function'; }

  private recordar() {
    this.antes.clear();
    if (!this.animable()) return;
    try { for (const el of this.celdas()) this.antes.set(el.dataset['c']!, el.getBoundingClientRect()); } catch { /* primera vez: aún no hay estante */ }
  }

  private mover() {
    if (!this.antes.size || !this.animable()) return;
    const alto = innerHeight;
    for (const el of this.celdas()) {
      const b = el.getBoundingClientRect();
      const a = this.antes.get(el.dataset['c']!);
      if (b.top > alto || b.bottom < 0) continue;
      if (!a) { el.animate([{ opacity: 0, transform: 'translateY(6%)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.75,.2,1)' }); continue; }
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) < 2 || Math.abs(dy) > alto * 1.4) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.6,0,.15,1)' });
    }
    this.antes.clear();
  }

  private voltear(t: number) {
    const antes = this.ultimoTamano;
    this.ultimoTamano = t;
    if (!antes || antes === t || !this.animable()) return;
    for (const el of this.estante().nativeElement.querySelectorAll<HTMLElement>('n-tarjeta article:not(.cerrado) n-precio')) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) continue;
      el.animate([{ transform: 'perspective(500px) rotateX(-88deg)', transformOrigin: '50% 0' }, { transform: 'none', transformOrigin: '50% 0' }],
        { duration: 320, delay: Math.min(160, r.left / 8), easing: 'cubic-bezier(.6,0,.15,1)', fill: 'backwards' });
    }
  }
}
