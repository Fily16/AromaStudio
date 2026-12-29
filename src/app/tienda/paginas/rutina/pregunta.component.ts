import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { PreferenciasService } from '../../movimiento';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { ImagenEditable } from '../../nucleo/modelos';
import { RutinaService, recomendar } from '../../nucleo/rutina.service';
import { ImagenComponent, tintaSobre } from '../../ui';
import { FOTOS } from '../servicio-comun/fotos';
import { foto, txt } from '../servicio-comun/textos';
import { distintos, enPie, opcionesElegidas } from './guia';

/**
 * Una pregunta por pantalla. Abajo, los envases reales de la tienda: los que no van contigo se hunden
 * al señalar una respuesta y se quedan abajo al elegirla, hasta que queda uno por paso.
 */
@Component({
  selector: 'n-pregunta-rutina',
  imports: [ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pregunta.component.html',
  styleUrl: './pregunta.component.css',
  host: { '[style.--letra]': 'letra()', '[style.background]': 'fondos().antes' },
})
export class PreguntaRutinaComponent {
  /** true cuando la pregunta cambió por una acción: el foco pasa al enunciado. */
  readonly llevarFoco = input(false);
  readonly responder = output<string>();
  readonly saltar = output<void>();
  readonly atras = output<void>();
  /** Color vigente, para que el encabezado lo acompañe. */
  readonly cambiaTono = output<string>();

  protected readonly r = inject(RutinaService);
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private quieto = inject(PreferenciasService).quieto;
  private enunciado = viewChild<ElementRef<HTMLElement>>('enunciado');
  private campo = viewChild<ElementRef<HTMLElement>>('campo');

  protected readonly s = computed(() => this.contenido.seccion('rutina', 'buscador'));
  protected readonly t = computed(() => {
    const s = this.s();
    return { atras: txt(s, 'atras', 'Atrás'), saltar: txt(s, 'saltar', 'Saltar') };
  });
  protected readonly productos = computed(() => this.catalogo.belleza());
  /** Respuesta mirada con el cursor o el foco: solo muestra qué pasaría. */
  protected readonly mirada = signal('');
  protected readonly tocada = signal('');

  private readonly supuesto = computed(() => {
    const p = this.r.pregunta();
    const op = this.tocada() || this.mirada();
    const n = this.r.indice();
    const respuestas = p && op ? { ...this.r.respuestas(), [p.id]: op } : this.r.respuestas();
    const vistas = n + (op ? 1 : 0);
    return { elegidas: opcionesElegidas(this.r.preguntas().slice(0, vistas), respuestas), vistas };
  });
  protected readonly dePie = computed(() => {
    const { elegidas, vistas } = this.supuesto();
    return enPie(this.productos(), this.contenido.tienda().pasos, elegidas, vistas, this.r.preguntas().length);
  });
  protected readonly conteo = computed(() => `${this.dePie().size === this.productos().length ? 'Son' : 'Quedan'} ${this.dePie().size}${this.dePie().size === this.productos().length ? ' productos' : ` de ${this.productos().length}`}`);

  /** El plano toma el color del producto que va ganando en el paso que toca, sin repetir uno parecido al anterior. */
  protected readonly tono = computed(() => {
    const pasos = this.contenido.tienda().pasos;
    let antes = '';
    for (let n = 0; n <= this.r.indice(); n++) {
      const r = recomendar(this.productos(), pasos, opcionesElegidas(this.r.preguntas().slice(0, n), this.r.respuestas()), 5);
      const paso = r[[0, 1, 3][n] ?? n % r.length];
      const tonos = [paso?.elegido, ...(paso?.alternativas ?? []), ...r.map((x) => x.elegido)].filter((x) => !!x).map((x) => x!.producto.tono);
      antes = tonos.find((t) => !antes || distintos(t, antes)) ?? tonos[0] ?? '#C6DE2B';
    }
    return antes;
  });
  protected readonly letra = computed(() => tintaSobre(this.tono()));
  protected readonly fondos = signal({ antes: '', ahora: '', desde: 50 });
  protected readonly retrato = computed<ImagenEditable>(() => {
    const id = this.r.pregunta()?.id ?? '';
    const base = ({ piel: FOTOS.aceite, objetivo: FOTOS.serum, protector: FOTOS.protector } as Record<string, ImagenEditable>)[id];
    return foto(this.s(), id, base ?? FOTOS.solLima)!;
  });
  private y = 50;

  constructor() {
    effect(() => {
      const ahora = this.tono();
      this.r.indice();
      this.cambiaTono.emit(ahora);
      untracked(() => { this.tocada.set(''); this.mirada.set(''); this.fondos.update((f) => (f.ahora === ahora ? f : { antes: f.ahora || ahora, ahora, desde: this.y })); });
    });
    let vista = -1;
    afterRenderEffect(() => {
      const i = this.r.indice();
      if (i !== vista && this.llevarFoco()) this.enunciado()?.nativeElement.focus({ preventScroll: true });
      vista = i;
    });
  }

  protected elegir(id: string, ev: Event) {
    if (this.tocada()) return;
    this.tocada.set(id);
    const b = (ev.currentTarget as HTMLElement).getBoundingClientRect(), c = this.campo()?.nativeElement.getBoundingClientRect();
    if (c?.height) this.y = Math.round(((b.top + b.height / 2 - c.top) / c.height) * 100);
    // Un instante para ver qué envases se hunden antes de pasar a lo siguiente.
    if (this.quieto()) this.responder.emit(id); else setTimeout(() => this.responder.emit(id), 520);
  }
}
