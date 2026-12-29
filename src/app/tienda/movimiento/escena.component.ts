import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PreferenciasService } from './preferencias';
import { Encaje, avance, tramo } from './matematica';
import { SecuenciaComponent } from './secuencia.component';

/**
 * Bloque que se fija mientras la persona baja y convierte ese recorrido en un avance 0..1.
 * Con `nombre` además dibuja la secuencia de `public/escenas/<nombre>/`.
 *
 *   <n-escena #e="nEscena" nombre="arma" [largo]="450" encaje="contener">
 *     <h2 [style.opacity]="e.tramo(.1, .2)">…</h2>
 *   </n-escena>
 *
 * El contenido proyectado va ENCIMA del dibujo y también recibe la variable CSS `--p`.
 * Movimiento reducido: no se fija, `p()` vale 1 y se ve la imagen fija; quien la usa debe
 * mostrar todos sus textos en ese caso (`e.quieta()`).
 */
@Component({
  selector: 'n-escena',
  exportAs: 'nEscena',
  imports: [SecuenciaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fijado" #fijado>
      @if (nombre()) {
        <n-secuencia
          #sec
          [nombre]="nombre()"
          [p]="pCuadros()"
          [encaje]="encaje()"
          [foco]="foco()"
          [respaldo]="respaldo()"
          [alt]="alt()"
        />
      }
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      height: var(--largo);
    }
    .fijado {
      position: sticky;
      top: var(--tope, 0px);
      height: calc(100svh - var(--tope, 0px));
      overflow: hidden;
    }
    :host(.quieta) {
      height: auto;
    }
    :host(.quieta) .fijado {
      position: relative;
      top: 0;
      min-height: 100svh;
      height: auto;
    }
  `,
  host: { '[style.--largo]': 'largo() + "svh"', '[class.quieta]': 'quieta()' },
})
export class EscenaComponent {
  /** Carpeta de `public/escenas/`; '' = solo fijar el contenido. */
  readonly nombre = input('');
  /** Alto total del bloque en % de la pantalla: 300 = se queda fijo durante dos pantallas. */
  readonly largo = input(300);
  readonly encaje = input<Encaje>('contener');
  readonly foco = input<[number, number]>([0.5, 0.5]);
  /** Parte del avance que mueve los cuadros: [0, .7] deja el último cuadro quieto al final. */
  readonly tramoCuadros = input<[number, number]>([0, 1]);
  /** Imagen de respaldo si la escena todavía no existe. */
  readonly respaldo = input('');
  readonly alt = input('');
  /** Se emite en cada paso del scroll (para mover algo sin pasar por la plantilla). */
  readonly alAvanzar = output<number>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private fijado = viewChild.required<ElementRef<HTMLElement>>('fijado');
  private sec = viewChild<SecuenciaComponent>('sec');

  readonly quieta = inject(PreferenciasService).quieto;
  private readonly crudo = signal(0);
  /** Avance del scroll dentro del bloque, 0..1. */
  readonly p = computed(() => (this.quieta() ? 1 : this.crudo()));
  protected readonly pCuadros = computed(() => this.tramo(...this.tramoCuadros()));
  readonly datos = computed(() => this.sec()?.datos() ?? null);
  /** Cuadros y anclas del juego que se muestra (celular o computadora). */
  readonly cuadros = computed(() => this.sec()?.cuadros() ?? 0);
  readonly anclas = computed(() => this.sec()?.anclas() ?? {});
  readonly dibujado = computed(() => this.sec()?.dibujado() ?? false);

  constructor() {
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      let pedido = 0;
      const medir = () => {
        pedido = 0;
        const caja = this.host.getBoundingClientRect();
        const f = this.fijado().nativeElement;
        const v = avance(
          caja.top,
          caja.height,
          f.offsetHeight,
          parseFloat(getComputedStyle(f).top) || 0,
        );
        if (v === this.crudo()) return;
        this.crudo.set(v);
        this.alAvanzar.emit(v);
      };
      const pedir = () => {
        pedido ||= requestAnimationFrame(medir);
      };
      const ro = new ResizeObserver(pedir);
      ro.observe(this.fijado().nativeElement);
      addEventListener('scroll', pedir, { passive: true });
      medir();
      salir.onDestroy(() => {
        ro.disconnect();
        removeEventListener('scroll', pedir);
        cancelAnimationFrame(pedido);
      });
    });
    effect(() => this.fijado().nativeElement.style.setProperty('--p', this.p().toFixed(4)));
  }

  /** Avance 0..1 de una parte del recorrido. Con movimiento reducido vale 1. */
  tramo(desde: number, hasta: number): number {
    return tramo(this.p(), desde, hasta);
  }
  /** Lleva la página al punto `p` (0..1) del recorrido: para botones que saltan de una parte a otra. */
  irA(p: number): void {
    const f = this.fijado().nativeElement;
    const tope = parseFloat(getComputedStyle(f).top) || 0;
    const arriba = this.host.getBoundingClientRect().top + scrollY - tope;
    scrollTo({
      top: arriba + p * (this.host.offsetHeight - f.offsetHeight),
      behavior: this.quieta() ? 'instant' : 'smooth',
    });
  }
  /** Posición en píxeles (dentro del bloque) de un ancla de escena.json, o null si no está. */
  ancla(nombre: string): { x: number; y: number; alto: number } | null {
    return this.sec()?.ancla(nombre) ?? null;
  }
}
