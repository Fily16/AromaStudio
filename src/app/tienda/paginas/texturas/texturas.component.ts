import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, linkedSignal, signal, untracked, viewChildren } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { cdnImage } from '../../../shared/img.util';
import { EscenaComponent, PreferenciasService, SecuenciaComponent } from '../../movimiento';
import { BotonComponent, ImagenComponent, TarjetaProductoComponent, TonoDirective, usarSeo } from '../../ui';
import { portadaTextura } from '../materia/materia';
import { TexturaRenderService } from '../materia/textura-render.service';
import { siguienteTextura } from './sala';

const EMPIEZA = 0.12;

/** La sala: una textura a la vez, a pantalla completa. Los nombres son los mandos; en celular también se desliza. */
@Component({
  selector: 'n-texturas',
  imports: [BotonComponent, EscenaComponent, ImagenComponent, RouterLink, SecuenciaComponent, TarjetaProductoComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './texturas.component.html',
  styleUrl: './texturas.component.css',
})
export class TexturasComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private router = inject(Router);
  private location = inject(Location);
  private ruta = inject(ActivatedRoute);
  private render = inject(TexturaRenderService);
  private pref = inject(PreferenciasService);
  private toma = viewChildren(SecuenciaComponent);
  private mandos = viewChildren<ElementRef<HTMLElement>>('mando');

  protected s(id: string) { return this.contenido.seccion('texturas', id); }
  private pedida = toSignal(this.ruta.queryParamMap.pipe(map((p) => p.get('ver') ?? '')), { initialValue: '' });
  private ver = linkedSignal(() => this.pedida());
  protected readonly salas = computed(() => this.catalogo.texturas().map((t) => {
    const portada = portadaTextura(t.slug, this.catalogo.belleza());
    // La foto oficial manda si llena la pantalla; si no, la escena 3D a sangre, en su propio color.
    const carpeta = portada?.modo === 'llenar' ? '' : this.render.carpeta(t.slug), r = carpeta ? this.render.escena(t.slug) : null;
    return { ...t, portada, escena: r === null ? '' : carpeta, tono: (r?.fondo || portada?.producto.tono) ?? null };
  }));
  /** Avance de la escena 3D: corre sola una vez al entrar. Empieza un poco adelantada para no abrir con el cuadro vacío. */
  protected readonly avance = signal(EMPIEZA);
  protected readonly actual = computed(() => this.salas().find((t) => t.slug === this.ver()) ?? this.salas()[0] ?? null);
  /** La nueva entra barriendo por encima de la anterior; al terminar queda solo la última. */
  private capas = signal<string[]>([]);
  protected readonly vistas = computed(() => this.capas().map((c) => this.salas().find((t) => t.slug === c)!).filter(Boolean));
  protected readonly PIEZAS = ['bulbo', 'rosca', 'pipeta', 'frasco'];
  protected readonly sentido = signal<'adelante' | 'atras'>('adelante');
  protected readonly productos = computed(() => this.catalogo.belleza().filter((v) => v.belleza!.textura === this.actual()?.slug));

  constructor() {
    usarSeo('texturas');
    eventoVerPagina('Texturas');
    effect(() => { for (const t of this.catalogo.texturas()) if (t.escena) untracked(() => this.render.pedir(t.slug)); });
    // En celular los nombres se deslizan: el elegido siempre queda a la vista.
    effect(() => {
      const el = this.mandos().find((m) => m.nativeElement.dataset['slug'] === this.actual()?.slug)?.nativeElement, riel = el?.parentElement;
      if (el && riel && riel.scrollWidth > riel.clientWidth) riel.scrollTo({ left: el.offsetLeft - (riel.clientWidth - el.offsetWidth) / 2, behavior: this.pref.quieto() ? 'instant' : 'smooth' });
    });
    effect((limpiar) => {
      const con = !!this.actual()?.escena, sec = this.toma().at(-1);
      if (!con || !sec) return;
      sec.movido.set(true); // baja todos los cuadros sin esperar al scroll
      this.avance.set(this.pref.quieto() ? 1 : EMPIEZA);
      if (this.pref.quieto() || !sec.dibujado()) return;
      let id = 0, inicio = 0;
      const paso = (t: number) => {
        inicio ||= t + 260;
        const x = Math.min(1, Math.max(0, (t - inicio) / 1700));
        this.avance.set(EMPIEZA + (1 - EMPIEZA) * (1 - (1 - x) ** 2));
        if (x < 1) id = requestAnimationFrame(paso);
      };
      id = requestAnimationFrame(paso);
      limpiar(() => cancelAnimationFrame(id));
    });
    effect(() => {
      const a = this.actual()?.slug;
      if (!a) return;
      untracked(() => {
        const antes = this.capas().at(-1);
        if (antes === a) return;
        const orden = this.salas().map((t) => t.slug);
        if (antes) this.sentido.set(orden.indexOf(a) >= orden.indexOf(antes) ? 'adelante' : 'atras');
        this.capas.set(antes ? [antes, a] : [a]);
      });
    });
  }
  protected lista(slug: string) { if (this.capas().at(-1) === slug) this.capas.set([slug]); }

  protected elegir(slug: string, foco = false) {
    this.ver.set(slug);
    // Solo cambia la dirección (para compartirla); navegar de verdad dispararía la transición de página.
    this.location.replaceState(this.router.createUrlTree(['/texturas'], { queryParams: { ver: slug } }).toString());
    if (foco) this.mandos().find((m) => m.nativeElement.dataset['slug'] === slug)?.nativeElement.focus();
  }
  protected mover(paso: number, foco = false) {
    const n = siguienteTextura(this.salas().map((t) => t.slug), this.actual()?.slug ?? '', paso);
    if (n) this.elegir(n, foco);
  }
  protected tecla(ev: KeyboardEvent) {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (paso) { ev.preventDefault(); this.mover(paso, true); return; }
    const t = this.salas();
    if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); this.elegir(t[ev.key === 'Home' ? 0 : t.length - 1].slug, true); }
  }
  /** Trae la foto en cuanto se señala el nombre, para que el barrido no muestre un vacío. */
  protected preparar(src: string | undefined) { if (src) new Image().src = cdnImage(src, 1200); }

  private desdeX = 0; private desdeY = 0;
  protected toque(ev: TouchEvent) { this.desdeX = ev.changedTouches[0].clientX; this.desdeY = ev.changedTouches[0].clientY; }
  protected fin(ev: TouchEvent) {
    const x = ev.changedTouches[0].clientX - this.desdeX, y = ev.changedTouches[0].clientY - this.desdeY;
    if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.4) this.mover(x < 0 ? 1 : -1);
  }
}
