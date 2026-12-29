import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal, viewChild, viewChildren } from '@angular/core';
import { EspacioPlano, altoEnEspacio, moverFoco, planoCalculado } from './plano';
import { CajasRenderService } from './cajas-render.service';
import { SelloComponent } from './sello.component';
import { ProductoBelleza, TamanoCaja } from '../../nucleo/modelos';
import { EstrellaComponent, ImagenComponent, LogoComponent } from '../../ui';

/**
 * La caja Nurevia abierta, vista desde arriba. Es la planta de la tienda en tamaño grande:
 * cada espacio es un botón (quitar) y la tapa se cierra con el sello cuando está completa.
 * Usa el render si existe y, si no, la dibuja con las mismas medidas del troquel.
 */
@Component({
  selector: 'n-caja-viva',
  imports: [EstrellaComponent, ImagenComponent, LogoComponent, SelloComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './caja-viva.component.html',
  styleUrl: './caja-viva.component.css',
})
export class CajaVivaComponent {
  readonly tamano = input.required<TamanoCaja>();
  readonly espacios = input.required<(ProductoBelleza | null)[]>();
  readonly cerrada = input(false);
  /** Espacios con un envase todavía en el aire: se muestran vacíos hasta que aterriza. */
  readonly enVuelo = input<ReadonlySet<number>>(new Set());
  /** Espacio sobre el que se está arrastrando algo. */
  readonly destino = input<number | null>(null);
  readonly quitar = output<number>();
  readonly mover = output<{ de: number; a: number }>();
  readonly agarrar = output<{ indice: number; ev: PointerEvent }>();

  private injector = inject(Injector);
  private render = inject(CajasRenderService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private selloEl = viewChild(SelloComponent);
  private celdasEl = viewChildren<ElementRef<HTMLElement>>('celda');
  protected readonly foco = signal(0);
  protected readonly altoDe = altoEnEspacio;

  protected readonly plano = computed(() => this.render.plano(this.tamano()) ?? planoCalculado(this.tamano()));
  protected readonly celdas = computed(() => this.plano().espacios.map((zona, i) => ({ zona: enCaja(zona, this.plano().caja), p: this.espacios()[i] ?? null })));
  /** El sello, en % de la caja. El cuadro del render es más grande que la estrella (56 % de su ancho) y la zona trae un poco de aire. */
  protected readonly sello = computed(() => {
    const p = this.plano();
    if (!p.sello) return null;
    const z = enCaja(p.sello, p.caja), ancho = (z.ancho * (this.tamano() === 12 ? 0.904 : 0.935)) / 0.555;
    return { zona: z, ancho, x: z.x + z.ancho / 2 - ancho / 2, y: z.y + z.alto / 2 };
  });
  /** Desde el golpe del sello se ve la caja entera: un solo cambio de clase, un solo cuadro. */
  protected readonly entera = computed(() => this.cerrada() && !!this.tapa()?.entera && !!this.selloEl()?.golpe());
  protected readonly llenos = computed(() => this.espacios().filter(Boolean).length);
  protected readonly resumen = computed(() => `Tu caja de ${this.tamano()}: ${this.llenos()} de ${this.tamano()} espacios llenos`);
  /** La imagen trae margen para la sombra: se agranda para que la caja ocupe todo el componente. */
  protected readonly encuadre = computed(() => {
    const c = this.plano().caja;
    return { left: (-c.x / c.ancho) * 100, top: (-c.y / c.alto) * 100, width: 1e4 / c.ancho, height: 1e4 / c.alto };
  });

  protected readonly foto = computed(() => this.render.foto(this.tamano()));
  protected readonly tapa = computed(() => this.render.tapa(this.tamano()));

  constructor() {
    effect(() => this.render.pedir(this.tamano()));
    // Tres antes de llenarse: alcanza para bajar la tapa y la caja entera sin quitarle paso a lo que se ve al entrar.
    effect(() => { if (this.llenos() >= this.tamano() - 3) this.render.pedirCierre(this.tamano()); });
  }

  /** Dónde está un espacio en la pantalla (para que el envase vuele hasta ahí). */
  rectDe(i: number): DOMRect | null { return this.celdasEl()[i]?.nativeElement.getBoundingClientRect() ?? null; }
  imagenDe(i: number): HTMLImageElement | null { return this.celdasEl()[i]?.nativeElement.querySelector('img') ?? null; }
  /** Espacio que está bajo un punto de la pantalla; -1 si el punto cae en la caja pero no en un espacio, null si cae fuera. */
  espacioEn(x: number, y: number): number | null {
    const dentro = (r: DOMRect) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    if (!dentro(this.host.getBoundingClientRect())) return null;
    return this.celdasEl().findIndex((c) => dentro(c.nativeElement.getBoundingClientRect()));
  }
  elemento(): HTMLElement { return this.host; }

  protected tecla(ev: KeyboardEvent, i: number) {
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && this.espacios()[i]) { ev.preventDefault(); this.quitar.emit(i); this.enfocar(i); return; }
    const a = moverFoco(i, ev.key, this.tamano());
    if (!ev.key.startsWith('Arrow')) return;
    ev.preventDefault();
    if (a === i) return;
    if (ev.shiftKey && this.espacios()[i]) this.mover.emit({ de: i, a });
    this.enfocar(a);
  }
  /** El botón cambia al llenar o vaciar un espacio: el foco se pone cuando ya está el nuevo. */
  private enfocar(i: number) {
    this.foco.set(i);
    afterNextRender(() => this.celdasEl()[i]?.nativeElement.querySelector('button')?.focus(), { injector: this.injector });
  }
}

/** Pasa un espacio medido sobre la imagen completa a % de la caja sola. */
function enCaja(e: EspacioPlano, c: EspacioPlano): EspacioPlano {
  return { x: ((e.x - c.x) / c.ancho) * 100, y: ((e.y - c.y) / c.alto) * 100, ancho: (e.ancho / c.ancho) * 100, alto: (e.alto / c.alto) * 100 };
}
