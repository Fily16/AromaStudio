import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TamanoCaja, VistaProducto } from '../../nucleo/modelos';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { soles } from '../../nucleo/texto';
import { EstrellaComponent, ImagenComponent, tintaSobre } from '../../ui';

export interface Eleccion { vista: VistaProducto; img: HTMLImageElement | null }

/** La repisa de donde salen los envases: se desliza de lado, ordenada por paso. Tocar uno lo manda a la caja. */
@Component({
  selector: 'n-bandeja',
  imports: [EstrellaComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mandos">
      <div class="pasos" role="group" aria-label="Ir a un paso">
        @for (g of grupos(); track g.slug) {
          <button type="button" [class.activo]="paso() === g.slug" [attr.aria-pressed]="paso() === g.slug" (click)="ir(g.slug)">{{ g.nombre }}</button>
        }
      </div>
      <p class="precio-de">Precio por unidad en caja de {{ caja.activa().tarifa }}</p>
      <div class="flechas">
        <button type="button" (click)="correr(-1)" aria-label="Ver los anteriores"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg></button>
        <button type="button" (click)="correr(1)" aria-label="Ver los siguientes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" /></svg></button>
      </div>
    </div>
    <ul #riel (scroll)="mirar()">
      @for (v of productos(); track v.clave; let i = $index) {
        <li [attr.data-paso]="v.belleza!.paso" [style.--tono]="v.tono" [style.--letra]="letra(v.tono)">
          @let n = caja.cantidadDe(v.belleza!.slug);
          <button type="button" class="tomar" [attr.aria-label]="'Agregar ' + v.marca + ' ' + v.nombreCorto + ', ' + precio(v) + (n ? '. Ya tienes ' + n : '')"
                  (click)="elegir.emit({ vista: v, img: imagen($event) })" (pointerdown)="agarrar.emit({ vista: v, ev: $event })">
            @if (i < hasta()) { <n-imagen [imagen]="v.imagen" alt="" apoyo="50% 100%" prioridad /> }
            <span class="signo" [class.dentro]="n" aria-hidden="true">@if (n) { <n-estrella />@if (n > 1) { <b>{{ n }}</b> } } @else { <i></i> }</span>
          </button>
          <a [routerLink]="v.ruta" draggable="false"><span>{{ v.marca }}</span> {{ v.nombreCorto }}</a>
          <p class="precio" aria-hidden="true"><strong class="n-cifra">{{ precio(v) }}</strong> c/u@if (con12(v); as p) { <span>Con 12: {{ p }}</span> }</p>
        </li>
      }
    </ul>
  `,
  styleUrl: './bandeja.component.css',
})
export class BandejaComponent {
  readonly tamano = input.required<TamanoCaja>();
  readonly elegir = output<Eleccion>();
  readonly agarrar = output<{ vista: VistaProducto; ev: PointerEvent }>();

  protected readonly caja = inject(CajaService);
  private catalogo = inject(CatalogoService);
  private riel = viewChild.required<ElementRef<HTMLElement>>('riel');
  protected readonly letra = tintaSobre;
  protected readonly paso = signal('');
  /** Ya se ve la caja: se puede ir trayendo la pantalla siguiente de la repisa. */
  readonly holgura = input(false);
  /** Cuántas celdas entran en la repisa y hasta dónde se deslizó. Las fotos de más allá no se piden todavía. */
  private readonly entran = signal(4);
  private readonly corrido = signal(0);
  protected readonly hasta = linkedSignal<number, number>({
    source: () => this.corrido() + this.entran() * (this.holgura() ? 2 : 1),
    computation: (n, antes) => Math.max(n, antes?.value ?? 0),
  });
  constructor() { afterNextRender(() => this.contar()); }
  private contar() {
    const r = this.riel().nativeElement, ancho = (r.firstElementChild as HTMLElement | null)?.offsetWidth || 130;
    this.entran.set(Math.ceil(r.clientWidth / ancho) || 4);
    this.corrido.set(Math.ceil(r.scrollLeft / ancho));
  }

  protected readonly grupos = computed(() => {
    const hay = new Set(this.catalogo.paraCaja().map((v) => v.belleza!.paso));
    return this.catalogo.pasos().filter((p) => hay.has(p.slug));
  });
  protected readonly productos = computed(() => {
    const orden = this.catalogo.pasos().map((p) => p.slug as string);
    return [...this.catalogo.paraCaja()].sort((a, b) => orden.indexOf(a.belleza!.paso) - orden.indexOf(b.belleza!.paso));
  });

  /** El precio que hoy se suma a la caja (regla del núcleo: el de 12 se gana al completarla). */
  protected precio(v: VistaProducto) { const p = v.belleza!.precios; return soles(this.caja.activa().tarifa === 12 ? p.caja12 : p.caja6); }
  /** Mientras se arma una de 12, a cuánto quedará al completarla. */
  protected con12(v: VistaProducto) { const p = v.belleza!.precios; return this.tamano() === 12 && this.caja.activa().tarifa === 6 && p.caja12 < p.caja6 ? soles(p.caja12) : ''; }
  protected imagen(ev: Event) { return (ev.currentTarget as HTMLElement).querySelector('img'); }

  protected ir(slug: string) {
    const r = this.riel().nativeElement;
    const el = r.querySelector<HTMLElement>(`[data-paso="${slug}"]`);
    if (el) r.scrollTo({ left: el.offsetLeft - r.offsetLeft, behavior: 'smooth' });
    this.paso.set(slug);
  }
  protected correr(s: number) { const r = this.riel().nativeElement; r.scrollBy({ left: s * r.clientWidth * 0.8, behavior: 'smooth' }); }
  protected mirar() {
    this.contar();
    const r = this.riel().nativeElement;
    const celdas = [...r.children] as HTMLElement[];
    const primera = celdas.find((c) => c.offsetLeft - r.offsetLeft + c.offsetWidth * 0.6 > r.scrollLeft);
    this.paso.set(primera?.dataset['paso'] ?? '');
  }
}
