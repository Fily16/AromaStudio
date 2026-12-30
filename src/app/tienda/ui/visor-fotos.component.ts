import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { ImagenEditable } from '../nucleo/modelos';
import { IMAGEN_RESPALDO } from '../nucleo/validar-contenido';
import { cdnImage } from '../../shared/img.util';
import { ENTERA, Medida, Vista, acercarEn, encajar, limitar, tope } from './acercar';
import { HojaDirective } from './hoja.directive';

/**
 * Las fotos de la ficha a pantalla completa, para ver la textura y la etiqueta.
 *   <n-visor-fotos #visor [fotos]="fotos()" (cerrado)="volver($event)" />   …   (click)="visor.abrir(i)"
 * Celular: dos dedos o dos toques acercan, con un dedo se arrastra o se pasa de foto. Computadora: un clic acerca a tamaño real.
 * Se cierra con su botón, Escape, el botón atrás o tocando fuera de la foto. La foto grande se pide recién al abrir;
 * si falla, queda `srcMovil`. `(cerrado)` dice qué foto se estaba viendo.
 */
@Component({
  selector: 'n-visor-fotos',
  imports: [HojaDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog [nHoja]="abierto()" (cerrada)="cerrar()" (keydown)="tecla($event)" [attr.aria-label]="t('foto_ampliar', 'Ver la foto en grande')">
      <header>
        @if (fotos().length > 1) {
          <button type="button" [attr.aria-label]="t('foto_anterior', 'Foto anterior')" (click)="pasar(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.500 5-7 7 7 7" /></svg></button>
          <p aria-live="polite"><span class="n-solo-lector">{{ t('foto_foto', 'Foto') }} </span>{{ i() + 1 }} {{ t('foto_de', 'de') }} {{ fotos().length }}</p>
          <button type="button" [attr.aria-label]="t('foto_siguiente', 'Foto siguiente')" (click)="pasar(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.500 5 7 7-7 7" /></svg></button>
        }
        <span class="aire"></span>
        @if (max() > 1) {
          <button type="button" [attr.aria-label]="cerca() ? t('foto_alejar', 'Alejar') : t('foto_acercar', 'Acercar')" (click)="alternar(0, 0)"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.200 15.200 20 20M7.500 10.500h6' + (cerca() ? '' : 'M10.500 7.500v6')" /></svg></button>
        }
        <button type="button" autofocus [attr.aria-label]="t('foto_cerrar', 'Cerrar')" (click)="cerrar()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19" /></svg></button>
      </header>
      <div class="lugar" #lugar [class.acerca]="max() > 1" [class.cerca]="cerca()" (click)="toque($event)"
           (pointerdown)="baja($event)" (pointermove)="mueve($event)" (pointerup)="sube($event)" (pointercancel)="sube($event)">
        @if (abierto()) {
          @for (f of [foto()]; track f.src) {
            <picture>
              @if (!fallo() && f.anchos) { <source type="image/avif" [attr.srcset]="avif(f.src)"> }
              <img [src]="src()" [alt]="f.alt" draggable="false" [class.suave]="suave()" [class.llega]="!real()"
                   [style.width.px]="base().ancho * vista().k" [style.height.px]="base().alto * vista().k" [style.transform]="lugarFoto()" (load)="cargo($event)" (error)="fallo.set(true)">
            </picture>
          }
        }
      </div>
      <p class="ayuda" [class.no]="max() === 1 || cerca()"><span class="dedo">{{ t('foto_ayuda_dedo', 'Toca dos veces o usa dos dedos para acercar') }}</span><span class="raton">{{ t('foto_ayuda_raton', 'Haz clic en la foto para acercar') }}</span></p>
    </dialog>
  `,
  styles: `
    dialog { margin: 0; padding: 0; border: 0; width: 100%; max-width: none; height: 100dvh; max-height: none; background: #fff; color: var(--n-tinta); overflow: hidden; }
    dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
    header { display: flex; align-items: center; gap: 4px; padding: calc(6px + env(safe-area-inset-top, 0px)) 8px 6px; min-height: 56px; } header p { min-width: 56px; text-align: center; font-size: var(--n-t-chico); font-variant-numeric: tabular-nums; } .aire { flex: 1; }
    button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--n-radio); background: none; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    @media (hover: hover) { button:hover { background: var(--n-papel); } }
    svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.5; }
    .lugar { position: relative; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; } .acerca img { cursor: zoom-in; } .cerca img { cursor: grab; }
    img { position: absolute; left: 50%; top: 50%; max-width: none; } .llega { background: var(--n-foto); }
    .suave { transition: width var(--n-medio) var(--n-salida), height var(--n-medio) var(--n-salida), transform var(--n-medio) var(--n-salida); }
    @media (prefers-reduced-motion: reduce) { .suave { transition: none; } }
    .ayuda { padding: 6px 16px calc(12px + env(safe-area-inset-bottom, 0px)); text-align: center; font-size: var(--n-t-minimo); color: var(--n-gris); } .no { visibility: hidden; }
    .raton { display: none; } @media (hover: hover) and (pointer: fine) { .raton { display: inline; } .dedo { display: none; } }
  `,
})
export class VisorFotosComponent {
  readonly fotos = input.required<ImagenEditable[]>();
  readonly cerrado = output<number>();
  private textos = inject(ContenidoService);
  private lugar = viewChild.required<ElementRef<HTMLElement>>('lugar');

  protected readonly abierto = signal(false);
  protected readonly i = signal(0);
  protected readonly foto = computed(() => this.fotos()[this.i()] ?? this.fotos()[0]);
  protected readonly fallo = signal(false);
  /** Píxeles que de verdad trae el archivo; antes de que llegue vale lo que dice el contenido. */
  protected readonly real = signal<Medida | null>(null);
  private readonly marco = signal<Medida>({ ancho: 0, alto: 0 });
  private readonly medida = computed<Medida>(() => this.real() ?? this.foto() ?? { ancho: 0, alto: 0 });
  protected readonly base = computed(() => encajar(this.medida(), this.marco(), 12));
  protected readonly max = computed(() => tope(this.medida(), this.base()));
  protected readonly vista = signal<Vista>(ENTERA);
  protected readonly cerca = computed(() => this.vista().k > 1);
  protected readonly suave = signal(false);
  protected readonly lugarFoto = computed(() => `translate(-50%, -50%) translate(${this.vista().x}px, ${this.vista().y}px)`);
  protected readonly src = computed(() => this.fallo() ? this.foto().srcMovil ?? IMAGEN_RESPALDO : cdnImage(this.foto().src, 1600));

  /** El botón atrás del celular cierra la foto: al abrir se suma un paso al historial y al cerrar se quita. */
  private marca = 0;
  private atras = (ev: Event) => {
    if (history.state?.nFoto === this.marca) return;
    ev.stopImmediatePropagation(); // La página es la misma: el enrutador no tiene nada que hacer.
    this.soltarAtras();
    this.cerrar();
  };
  private soltarAtras() { window.removeEventListener('popstate', this.atras, true); }

  constructor() {
    effect((limpiar) => {
      if (!this.abierto()) return;
      const el = this.lugar().nativeElement, medir = () => {
        this.marco.set({ ancho: el.clientWidth, alto: el.clientHeight });
        this.vista.update((v) => limitar(v, this.base(), this.marco(), this.max()));
      };
      if (typeof ResizeObserver !== 'function') return;
      const ojo = new ResizeObserver(medir);
      ojo.observe(el);
      limpiar(() => ojo.disconnect());
    });
    inject(DestroyRef).onDestroy(() => this.soltarAtras());
  }
  protected t(clave: string, respaldo: string) { return this.textos.t(clave, respaldo); }
  protected avif(src: string) { return src.replace(/\.webp$/, '.avif'); }

  abrir(i: number) {
    if (this.abierto()) return;
    this.ver(i);
    this.abierto.set(true);
    this.marca = Date.now();
    history.pushState({ ...history.state, nFoto: this.marca }, '');
    this.soltarAtras();
    window.addEventListener('popstate', this.atras, true);
  }
  protected cerrar() {
    if (!this.abierto()) return;
    this.abierto.set(false);
    if (history.state?.nFoto === this.marca) history.back();
    this.cerrado.emit(this.i());
  }
  private ver(i: number) {
    this.i.set(i); this.real.set(null); this.fallo.set(false); this.suave.set(false); this.vista.set(ENTERA); this.dedos.clear();
  }
  protected pasar(d: 1 | -1) { const n = this.fotos().length; if (n > 1) this.ver((this.i() + d + n) % n); }
  protected cargo(ev: Event) { const f = ev.target as HTMLImageElement; if (f.naturalWidth) this.real.set({ ancho: f.naturalWidth, alto: f.naturalHeight }); }

  private poner(v: Vista, suave: boolean) { this.suave.set(suave); this.vista.set(limitar(v, this.base(), this.marco(), this.max())); }
  /** De entera a tamaño real, y al revés, alrededor del punto tocado. */
  protected alternar(px: number, py: number) { this.poner(this.cerca() ? ENTERA : acercarEn(this.vista(), this.max(), px, py), true); }
  protected tecla(ev: KeyboardEvent) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const v = this.vista();
    if (this.cerca()) this.poner({ k: v.k, x: v.x - d[0] * 80, y: v.y - d[1] * 80 }, true);
    else if (d[0]) this.pasar(d[0] as 1 | -1);
  }

  /* Dedos y ratón sobre la foto. */
  private dedos = new Map<number, { x: number; y: number }>();
  private desde = { x: 0, y: 0, abierto: 0, vista: ENTERA };
  private movido = false;
  private pellizco = false;
  private tipo = '';
  private ultimo = { cuando: 0, x: 0, y: 0 };

  /** Un punto de la pantalla, contado desde el centro. */
  private punto(ev: MouseEvent) {
    const r = this.lugar().nativeElement.getBoundingClientRect();
    return { x: ev.clientX - r.left - r.width / 2, y: ev.clientY - r.top - r.height / 2 };
  }
  private empezar() {
    const [a, b] = [...this.dedos.values()];
    this.desde = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, abierto: Math.hypot(a.x - b.x, a.y - b.y) || 1, vista: this.vista() } : { ...a, abierto: 0, vista: this.vista() };
  }
  protected baja(ev: PointerEvent) {
    if (ev.button || this.dedos.size > 1) return;
    if (!this.dedos.size) this.movido = this.pellizco = false;
    this.tipo = ev.pointerType;
    this.dedos.set(ev.pointerId, this.punto(ev));
    this.lugar().nativeElement.setPointerCapture?.(ev.pointerId);
    if (this.dedos.size > 1) this.movido = this.pellizco = true;
    this.empezar();
  }
  protected mueve(ev: PointerEvent) {
    if (!this.dedos.has(ev.pointerId)) return;
    this.dedos.set(ev.pointerId, this.punto(ev));
    const { x, y, abierto, vista: v } = this.desde, [a, b] = [...this.dedos.values()];
    if (b) {
      const k = Math.min(this.max(), Math.max(1, v.k * Math.hypot(a.x - b.x, a.y - b.y) / abierto)), z = acercarEn(v, k, x, y);
      return this.poner({ k, x: z.x + (a.x + b.x) / 2 - x, y: z.y + (a.y + b.y) / 2 - y }, false);
    }
    const dx = a.x - x, dy = a.y - y;
    if (Math.hypot(dx, dy) > 8) this.movido = true;
    if (!this.movido) return;
    if (this.cerca()) this.poner({ k: v.k, x: v.x + dx, y: v.y + dy }, false);
    else if (!this.pellizco && this.fotos().length > 1) { this.suave.set(false); this.vista.set({ k: 1, x: dx, y: 0 }); } // La foto sigue al dedo.
  }
  protected sube(ev: PointerEvent) {
    if (!this.dedos.delete(ev.pointerId)) return;
    if (this.dedos.size) return this.empezar();
    if (this.cerca() || !this.movido) return;
    const p = this.punto(ev), dx = p.x - this.desde.x, dy = p.y - this.desde.y;
    if (ev.type === 'pointerup' && !this.pellizco && this.fotos().length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) this.pasar(dx < 0 ? 1 : -1);
    else this.poner(ENTERA, true);
  }
  /** Fuera de la foto, cierra. Sobre la foto: un clic o dos toques seguidos acercan. */
  protected toque(ev: MouseEvent) {
    if (this.movido) return;
    const p = this.punto(ev), v = this.vista(), b = this.base();
    if (Math.abs(p.x - v.x) > b.ancho * v.k / 2 || Math.abs(p.y - v.y) > b.alto * v.k / 2) return this.cerrar();
    if (this.tipo === 'touch') {
      const u = this.ultimo, dos = ev.timeStamp - u.cuando < 350 && Math.hypot(p.x - u.x, p.y - u.y) < 40;
      this.ultimo = { cuando: dos ? 0 : ev.timeStamp, ...p };
      if (!dos) return;
    }
    this.alternar(p.x, p.y);
  }
}
