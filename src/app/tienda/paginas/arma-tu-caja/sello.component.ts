import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, effect, inject, input, signal, viewChild } from '@angular/core';
import { PreferenciasService } from '../../movimiento';

const CUADROS = 24, POR_SEGUNDO = 30, RUTA = 'escenas/sello/pc/', GOLPE = 13;

/** El sello de oro cayendo sobre la tapa (24 cuadros en un lienzo). Se precarga cuando falta poco para completar. */
@Component({
  selector: 'n-sello',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #lienzo width="600" height="600"></canvas>`,
  styles: `:host { position: absolute; display: block; pointer-events: none; } canvas { width: 100%; height: 100%; display: block; }
    /* Viene de cerca y llega a su máxima velocidad: el golpe es el corte a la caja entera. */
    :host(.cae) canvas { animation: cae var(--caida) cubic-bezier(.55, 0, .9, .55) both; }
    @keyframes cae { from { transform: scale(2.9); } to { transform: scale(1); } }`,
  host: { '[style.--caida]': 'CAIDA', '[class.puesto]': 'puesto()', '[class.cae]': 'cayendo()' },
})
export class SelloComponent implements OnDestroy {
  /** Pide los cuadros. */
  readonly preparar = input(false);
  /** Empieza a caer (con `retraso` en ms). */
  readonly caer = input(false);
  readonly retraso = input(0);
  /** Con `corta` termina en el golpe: quien lo usa cambia de imagen en ese mismo instante. */
  readonly corta = input(false);
  readonly puesto = signal(false);
  /** Tocó la tapa. */
  readonly golpe = signal(false);
  protected readonly cayendo = signal(false);
  protected readonly CAIDA = `${Math.round((GOLPE / POR_SEGUNDO) * 1000)}ms`;
  private lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private pref = inject(PreferenciasService);
  private cuadros: HTMLImageElement[] = [];
  private reloj = 0; private raf = 0;

  constructor() {
    effect(() => { if (this.preparar() || this.caer()) this.cargar(); });
    effect(() => {
      const caer = this.caer();
      this.parar();
      this.puesto.set(caer && this.pref.quieto());
      this.golpe.set(caer && this.pref.quieto());
      this.cayendo.set(false);
      if (caer && !this.pref.quieto()) this.reloj = window.setTimeout(() => this.animar(), this.retraso());
    });
  }
  ngOnDestroy() { this.parar(); }

  private cargar() {
    if (this.cuadros.length || typeof Image !== 'function') return;
    this.cuadros = Array.from({ length: CUADROS }, (_, i) => { const m = new Image(); m.src = `${RUTA}${String(i + 1).padStart(3, '0')}.webp`; return m; });
  }
  private parar() { clearTimeout(this.reloj); cancelAnimationFrame(this.raf); this.lienzo().nativeElement.getContext?.('2d')?.clearRect(0, 0, 600, 600); }
  private animar() {
    const ctx = this.lienzo().nativeElement.getContext('2d'), inicio = performance.now(), corta = this.corta();
    this.cayendo.set(corta);
    const paso = () => {
      const i = Math.floor(((performance.now() - inicio) / 1000) * POR_SEGUNDO);
      // El último dibujo se queda puesto: desaparece junto con la tapa, en el mismo cuadro en que entra la caja entera.
      if (i >= GOLPE) { this.golpe.set(true); if (corta) return; }
      const m = this.cuadros[Math.min(i, CUADROS - 1)];
      if (m?.complete && m.naturalWidth) { ctx?.clearRect(0, 0, 600, 600); ctx?.drawImage(m, 0, 0, 600, 600); }
      if (i < CUADROS) this.raf = requestAnimationFrame(paso);
      else { this.puesto.set(true); ctx?.clearRect(0, 0, 600, 600); }
    };
    paso();
  }
}
