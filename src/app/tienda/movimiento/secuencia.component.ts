import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { PreferenciasService } from './preferencias';
import {
  Caja,
  DatosEscena,
  Encaje,
  anclaEnLienzo,
  cuadroCercano,
  cuadroEn,
  encajar,
  juegoActivo,
  leerEscena,
  ordenPrecarga,
  rutaCuadro,
  sinQuietos,
} from './matematica';

/**
 * Dibuja la secuencia de `public/escenas/<nombre>/` según `p` (0..1), venga de donde venga el avance:
 * scroll, cursor o un botón. Ocupa todo su contenedor (que debe tener `position`).
 *   <n-secuencia nombre="llena" [p]="e.tramo(.3, .9)" />
 * Para encadenar varias, apilarlas y ocultar con `[visible]`; todas se descargan por adelantado.
 */
@Component({
  selector: 'n-secuencia',
  exportAs: 'nSecuencia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="dibujo"
      [class.oculta]="!visible()"
      [attr.role]="textoAlt() ? 'img' : null"
      [attr.aria-label]="textoAlt() || null"
    >
      @if (srcFijo(); as src) {
        <img
          class="fijo"
          [class.tapado]="dibujado()"
          [src]="src"
          alt=""
          decoding="async"
          loading="lazy"
          (error)="fijoRoto.set(true)"
          [style.object-fit]="encaje() === 'cubrir' ? 'cover' : 'contain'"
          [style.object-position]="foco()[0] * 100 + '% ' + foco()[1] * 100 + '%'"
        />
      }
      <canvas #lienzo aria-hidden="true" [class.listo]="dibujado()"></canvas>
    </div>
  `,
  styles: `
    :host,
    .dibujo,
    .fijo,
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      max-width: none;
    }
    canvas {
      opacity: 0;
    }
    canvas.listo {
      opacity: 1;
    }
    .tapado,
    .oculta {
      visibility: hidden;
    }
  `,
})
export class SecuenciaComponent {
  readonly nombre = input.required<string>();
  readonly p = input(0);
  readonly encaje = input<Encaje>('contener');
  readonly foco = input<[number, number]>([0.5, 0.5]);
  readonly visible = input(true, { transform: booleanAttribute });
  /** Imagen si la escena todavía no existe. */
  readonly respaldo = input('');
  readonly alt = input('');
  /** Con movimiento reducido se ve la imagen fija; `cuadroQuieto` (0..1) elige mejor un cuadro concreto. */
  readonly cuadroQuieto = input<number | null>(null);

  private pref = inject(PreferenciasService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');

  readonly datos = signal<DatosEscena | null>(null);
  /** Avisa una vez que se leyó escena.json, p. ej. para teñir la página con su `fondo`. */
  readonly cargada = output<DatosEscena>();
  /** true cuando se buscó la escena y no está: la página muestra su propio respaldo. */
  readonly falta = signal(false);
  readonly dibujado = signal(false);
  readonly fijoRoto = signal(false);
  private readonly medida = signal({ ancho: 0, alto: 0 });
  private readonly quieta = this.pref.quieto;
  private readonly avance = computed(() => (this.quieta() ? (this.cuadroQuieto() ?? 1) : this.p()));
  private readonly activo = computed(() => {
    const d = this.datos();
    return d ? juegoActivo(d, this.pref.angosto()) : null;
  });
  /** Cuadros del juego que se muestra (el celular puede llevar menos que la computadora). */
  readonly cuadros = computed(() => this.activo()?.cuadros ?? 0);
  /** Anclas del juego que se muestra; su cuadro se compara directo con `cuadro()`. */
  readonly anclas = computed(() => this.activo()?.anclas ?? {});
  /** true cuando se muestra el juego de celular (para elegir las capas que van encima). */
  readonly enCelular = computed(() => {
    const d = this.datos();
    return !!d && this.pref.angosto() && d.movil !== d.pc;
  });
  /** Cuadro pedido, numerado desde 1 en la cuenta del juego que se muestra. */
  readonly cuadro = computed(() =>
    this.activo() ? cuadroEn(this.avance(), this.cuadros()) + 1 : 0,
  );

  protected readonly textoAlt = computed(() =>
    this.visible() ? this.alt() || this.datos()?.alt || '' : '',
  );
  protected readonly srcFijo = computed(() => {
    const d = this.datos();
    if (d)
      return !d.fijo || this.fijoRoto() || !this.quieta() || this.cuadroQuieto() !== null
        ? ''
        : `escenas/${this.nombre()}/${d.fijo}`;
    return this.falta() ? this.respaldo() : '';
  });

  private juego = computed(() => this.activo()?.juego ?? null);
  /** Rectángulo que ocupa el cuadro dentro del contenedor, en píxeles. */
  readonly rect = computed<Caja | null>(() => {
    const j = this.juego();
    const m = this.medida();
    return j && m.ancho ? encajar(j, m, this.encaje(), this.foco()) : null;
  });

  private imagenes: (HTMLImageElement | undefined)[] = [];
  private listos = new Set<number>();
  private turno = 0; // invalida descargas viejas al cambiar de juego o salir
  private pintado = -1;
  private cerca = signal(false);
  /** Hasta que la persona se mueve solo se baja el primer cuadro: la primera pantalla no paga la escena. */
  readonly movido = signal(false);

  constructor() {
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const ro = new ResizeObserver(() =>
        this.medida.set({ ancho: this.host.clientWidth, alto: this.host.clientHeight }),
      );
      ro.observe(this.host);
      const io = new IntersectionObserver(
        (e) => {
          if (e.some((x) => x.isIntersecting)) {
            this.cerca.set(true);
            io.disconnect();
          }
        },
        { rootMargin: '150% 0px' },
      );
      const mirar = () => io.observe(this.host);
      const mover = () => {
        this.movido.set(true);
        mirar();
      };
      // Más abajo de la primera pantalla: espera a que la persona baje o a que lo visible ya haya cargado.
      let espera: ReturnType<typeof setTimeout> | undefined;
      if (this.host.getBoundingClientRect().top < innerHeight) mirar();
      else espera = setTimeout(mirar, 3500);
      if (scrollY > 0) mover();
      else addEventListener('scroll', mover, { once: true, passive: true });
      salir.onDestroy(() => {
        clearTimeout(espera);
        ro.disconnect();
        io.disconnect();
        removeEventListener('scroll', mover);
        this.soltar();
      });
    });

    // escena.json: solo cuando el bloque está cerca de verse.
    effect((limpiar) => {
      const n = this.nombre();
      if (!n || !this.cerca()) return;
      const corte = new AbortController();
      limpiar(() => corte.abort());
      fetch(`escenas/${n}/escena.json`, { signal: corte.signal })
        .then((r) => (r.ok ? r.json() : null))
        .catch((e) => {
          if (e?.name === 'AbortError') throw e;
          return null;
        })
        .then((j) => {
          const d = leerEscena(j);
          this.datos.set(d);
          this.falta.set(!d);
          if (d) this.cargada.emit(d);
        })
        .catch(() => {
          /* se pidió otra */
        });
    });

    effect(() => {
      const j = this.juego();
      const quieta = this.quieta();
      const ahorro = this.pref.ahorro();
      const uno = this.cuadroQuieto();
      const movido = this.movido();
      untracked(() => {
        this.soltar();
        if (!j) return;
        const total = this.cuadros();
        if (quieta) {
          if (uno !== null) this.descargar(j.ruta, [cuadroEn(uno, total)]);
          return;
        }
        if (!movido) {
          if (this.visible()) this.descargar(j.ruta, [0]);
          return;
        }
        const cola = [...new Set(ordenPrecarga(total).map((i) => sinQuietos(i, j.quietos)))];
        this.descargar(j.ruta, ahorro ? cola.slice(0, Math.max(2, Math.ceil(total / 4))) : cola);
      });
    });

    effect(() => {
      this.rect();
      this.avance();
      if (this.visible()) untracked(() => this.pintar());
    });
  }

  /** Posición en píxeles (dentro del contenedor) de un ancla de escena.json, o null si no está. */
  ancla(nombre: string): { x: number; y: number; alto: number } | null {
    const a = this.anclas()[nombre];
    const r = this.rect();
    return a && r ? anclaEnLienzo(a, r) : null;
  }

  private descargar(patron: string, cola: number[]) {
    const turno = this.turno;
    const siguiente = (): void => {
      const i = cola.shift();
      if (i === undefined || turno !== this.turno) return;
      const img = new Image();
      img.decoding = 'async';
      img.fetchPriority = 'low'; // las fotos de la página van primero
      img.src = `escenas/${this.nombre()}/${rutaCuadro(patron, i)}`;
      img
        .decode()
        .then(() => {
          if (turno !== this.turno) return;
          this.imagenes[i] = img;
          this.listos.add(i);
          if (this.visible()) this.pintar();
        })
        .catch(() => {
          /* cuadro perdido: se usa el vecino */
        })
        .finally(siguiente);
    };
    for (let k = 0; k < 6; k++) siguiente();
  }

  private pintar() {
    const total = this.cuadros();
    const r = this.rect();
    const c = this.lienzo().nativeElement;
    if (!total || !r) return;
    const i = cuadroCercano(
      this.listos,
      sinQuietos(cuadroEn(this.avance(), total), this.juego()?.quietos),
      total,
    );
    const img = i < 0 ? undefined : this.imagenes[i];
    if (!img) return;
    // Nunca más píxeles que los del cuadro original.
    const e = Math.min(devicePixelRatio || 1, 2, Math.max(1, img.naturalWidth / r.ancho));
    const m = this.medida();
    const w = Math.round(m.ancho * e);
    const h = Math.round(m.alto * e);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
      this.pintado = -1;
    }
    if (this.pintado === i) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, r.x * e, r.y * e, r.ancho * e, r.alto * e);
    this.pintado = i;
    if (!this.dibujado()) this.dibujado.set(true);
  }

  private soltar() {
    this.turno++;
    this.imagenes = [];
    this.listos.clear();
    this.pintado = -1;
    this.dibujado.set(false);
  }
}
