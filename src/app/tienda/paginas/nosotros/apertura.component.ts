import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EscenaComponent, PreferenciasService, tramo } from '../../movimiento';
import { Ancla, cuadroCercano } from '../../movimiento/matematica';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { Seccion } from '../../nucleo/modelos';
import { rellenar } from '../../nucleo/texto';
import { CubreDirective } from '../../ui';
import { txt } from '../servicio-comun/textos';
import { apilado, marcoCaja, repisas } from './plano';

interface Datos { anclas: Record<string, Ancla>; anclasMovil?: Record<string, Ancla>; productos: Record<string, { slug: string; giro: number; giroMovil?: number }> }
const IDS = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
/** Los cuadros de la tapa, del cerrado al vacío. */
const TAPA = { pc: [90, 70], movil: [45, 35] } as const;
/** Reparto del scroll. */
const ABRE = 0.28, SALE = [0.32, 0.62], VA = [0.6, 0.76], BAJA = [0.64, 0.9];

/**
 * Portada de Nosotros: la caja de Nurevia, cerrada y con su sello, se abre con el scroll; las doce piezas reales salen
 * una por una con su nombre, la caja se va y quedan todas de pie sobre la misma línea. El render ya trae los envases
 * mientras se mueve la tapa; con la caja quieta los pone la página, entre el fondo y el frente.
 */
@Component({
  selector: 'n-apertura',
  imports: [CubreDirective, EscenaComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <n-escena #e="nEscena" nCubre="#45A6E0" [largo]="cel() ? 340 : 400" style="--tope: calc(var(--n-encabezado-h) + var(--announce-h))">
      <div class="plano" #plano [class.apilado]="pila()" [class.quieta]="e.quieta()">
        @if (marco(); as c) {
          <div class="caja" [style.left.px]="c.x" [style.top.px]="c.y" [style.width.px]="c.ancho" [style.height.px]="c.alto" [style.transform]="hunde()" [style.visibility]="p() < fuera ? 'visible' : 'hidden'">
            <img class="capa" [class.tapada]="pintada()" [src]="ruta() + (e.quieta() ? 'llena.webp' : 'cerrada.webp')" [alt]="e.quieta() ? 'Caja de Nurevia abierta con doce productos de belleza' : 'Caja de Nurevia cerrada con su sello dorado'" fetchpriority="high">
            <canvas #lienzo class="capa" aria-hidden="true"></canvas>
            @if (movido() && !e.quieta()) {
              @for (x of piezas(); track x.id) { <img class="capa" [src]="ruta() + 'sombras/' + x.nn + '.webp'" alt="" decoding="async" [style.opacity]="sueltas() ? x.sombra : 0"> }
            }
          </div>
        }
        <div class="lineas" aria-hidden="true">
          @for (y of bases(); track $index) { <i [style.top.px]="y" [style.transform]="'scaleX(' + linea() + ')'"></i> }
        </div>
        @if (movido() && !e.quieta()) {
          <div class="piezas" (pointerover)="mirar($event)" (pointerleave)="mira.set('')" (focusin)="mirar($event)" (focusout)="mira.set('')">
            @for (x of piezas(); track x.id) {
              <a [routerLink]="x.v.ruta" [attr.data-id]="x.id" [attr.aria-label]="x.v.marca + ' ' + x.v.nombreCorto" [class.lista]="p() > .92"
                 [style.width.px]="x.ancho" [style.height.px]="x.alto" [style.visibility]="sueltas() ? 'visible' : 'hidden'" [style.transform]="x.transform">
                <img [src]="cel() ? x.v.imagen.srcMovil ?? x.v.imagen.src : x.v.imagen.src" alt="" decoding="async" (load)="cargadas.set(cargadas() + 1)">
              </a>
            }
          </div>
          @if (marco(); as c) {
            <img class="frente" [src]="ruta() + 'frente.webp'" alt="" aria-hidden="true" [style.left.px]="c.x" [style.top.px]="c.y" [style.width.px]="c.ancho" [style.height.px]="c.alto" [style.transform]="hunde()" [style.visibility]="sueltas() && p() < fuera ? 'visible' : 'hidden'">
          }
        }
        <div class="cabeza" #franja>
          <h1>{{ s().titulo }}</h1>
          <div class="dice">
            <p class="n-cuerpo" [class.ahora]="momento() === 0">{{ s().texto }}</p>
            <p class="una" aria-hidden="true" [class.ahora]="momento() === 1">
              @if (saliendo(); as v) { <span class="n-chico">{{ v.marca }}</span><b class="n-t3">{{ v.nombreCorto }}</b> }
            </p>
            <div class="fin" [class.ahora]="momento() === 2 || e.quieta()">
              @if (mirada(); as v) { <p><span class="n-chico">{{ v.marca }}</span><b class="n-t3">{{ v.nombreCorto }}</b></p> }
              @else { <p class="n-t3">{{ cuantas() }}</p> }
              <a class="n-enlace" routerLink="/belleza">{{ txt(s(), 'todos', 'Ver todos') }}</a>
            </div>
          </div>
        </div>
      </div>
    </n-escena>
  `,
  styles: `
    :host { display: block; background: #45a6e0; color: var(--n-tinta); }
    .plano { position: relative; height: 100%; min-height: 480px; overflow: hidden; background: #45a6e0; }
    .plano.quieta { height: calc(100svh - var(--n-encabezado-h) - var(--announce-h, 0px)); min-height: 600px; }
    .caja, .frente, .piezas a { position: absolute; }
    .capa, .frente { max-width: none; } .capa { position: absolute; inset: 0; width: 100%; height: 100%; } .tapada { visibility: hidden; }
    .piezas a { left: 0; top: 0; transform-origin: 50% 100%; will-change: transform; } .piezas img { display: block; width: 100%; height: 100%; }
    .piezas a img { transition: transform var(--n-medio) var(--n-salida); }
    @media (hover: hover) { .piezas a.lista:hover img { transform: translateY(-5%); } }
    .lineas i { position: absolute; left: 0; right: 0; height: 2px; background: var(--n-tinta); transform-origin: 0 50%; }
    .cabeza { position: absolute; left: 0; top: 0; right: 0; padding: clamp(18px, 4.4svh, 44px) var(--n-margen) 0; pointer-events: none; }
    .cabeza a { pointer-events: auto; }
    h1 { max-width: 7em; font-size: clamp(3rem, min(7.3vw, 13.2svh), 9rem); line-height: .88; font-weight: 700; font-stretch: var(--n-ancho-titular); letter-spacing: -.045em; }
    .dice { display: grid; margin-top: clamp(14px, 2.6svh, 28px); }
    .dice > * { grid-area: 1 / 1; opacity: 0; visibility: hidden; transition: opacity var(--n-corto), visibility 0s var(--n-corto); }
    .dice > .ahora { opacity: 1; visibility: visible; transition: opacity var(--n-corto); }
    .dice > p { max-width: min(23em, 34vw); } .una span, .una b, .fin span, .fin b { display: block; } .una span, .fin span { margin-bottom: 2px; }
    .fin { width: min(400px, 30vw); } .fin .n-enlace { margin-top: 6px; }
    .plano:not(.apilado):not(.quieta) .fin { position: absolute; right: var(--n-margen); top: clamp(22px, 5svh, 52px); }
    .quieta .fin { grid-area: 2 / 1; margin-top: 18px; }
    .apilado .cabeza { background: #45a6e0; padding-block: 16px 10px; }
    .apilado h1 { font-size: clamp(2.7rem, min(14.2vw, 9.4svh), 7rem); }
    .apilado .dice { margin-top: 12px; } .apilado .dice > * { max-width: 34em; width: auto; }
    @media (max-width: 700px) { .dice > p.n-cuerpo { font-size: var(--n-t-chico); line-height: 1.35; } }
  `,
})
export class AperturaComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  protected readonly cel = inject(PreferenciasService).angosto;
  private e = viewChild.required<EscenaComponent>('e');
  private plano = viewChild.required<ElementRef<HTMLElement>>('plano');
  private franja = viewChild.required<ElementRef<HTMLElement>>('franja');
  private lienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');
  protected readonly txt = txt;
  protected readonly fuera = VA[1];

  protected readonly p = computed(() => (this.e().quieta() ? 0 : this.e().p()));
  protected readonly ruta = computed(() => `escenas/caja/${this.cel() ? 'movil-' : ''}`);
  private readonly medidas = signal<{ ancho: number; alto: number; franja: number; margen: number } | null>(null);
  protected readonly pila = computed(() => { const m = this.medidas(); return !!m && apilado(m, this.cel()); });
  protected readonly marco = computed(() => { const m = this.medidas(); return m && marcoCaja(m, this.cel()); });
  /** Hasta que la persona se mueve solo se baja la caja cerrada. */
  protected readonly movido = signal(false);
  protected readonly cargadas = signal(0);
  private readonly datos = signal<Datos | null>(null);

  private readonly doce = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const por = new Map(this.catalogo.belleza().map((v) => [v.belleza!.slug, v]));
    const a = (this.cel() && d.anclasMovil) || d.anclas;
    return IDS.flatMap((id, i) => {
      const v = por.get(d.productos[id]?.slug), ancla = a[id];
      return v?.imagen && ancla ? [{ id, i, v, ancla, giro: (this.cel() ? d.productos[id].giroMovil : null) ?? d.productos[id].giro, razon: (v.imagen.ancho ?? 1) / (v.imagen.alto ?? 3) }] : [];
    });
  });
  /** Si falta algún producto de la escena en el catálogo no se sueltan piezas: queda la caja llena del render. */
  protected readonly sueltas = computed(() => this.p() > ABRE + 0.02 && this.doce().length === 12 && this.cargadas() >= 12);
  private readonly reposos = computed(() => {
    const m = this.medidas(), l = this.doce();
    return m && l.length ? repisas(l, m, this.cel(), m.margen) : [];
  });
  protected readonly bases = computed(() => [...new Set(this.reposos().map((r) => r.base))]);
  protected readonly linea = computed(() => tramo(this.p(), 0.58, 0.72));
  protected readonly hunde = computed(() => { const t = tramo(this.p(), VA[0], VA[1]); return `translateY(${t * t * (this.medidas()?.alto ?? 0) * 1.05}px)`; });

  /** Salen de delante hacia atrás: la que sale nunca atraviesa a otra. */
  private sale(i: number) { const [a, b] = SALE, d = (b - a - 0.06) / 11; return tramo(this.p(), a + (11 - i) * d, a + (11 - i) * d + 0.06); }
  protected readonly piezas = computed(() => {
    const c = this.marco(), r = this.reposos(), l = this.doce(), m = this.medidas();
    if (!c || !m || !r.length) return [];
    return l.map((x) => {
      const q = r[x.i] ?? r[0];
      const s = this.sale(x.i), arriba = s * (2 - s);
      const paso = (BAJA[1] - BAJA[0] - 0.12) / 11;
      const t = tramo(this.p(), BAJA[0] + x.i * paso, BAJA[0] + x.i * paso + 0.12);
      const x0 = c.x + (x.ancla[1] / 100) * c.ancho, h0 = (x.ancla[3] / 100) * c.alto;
      // Suben hasta despegarse de la caja, sin meterse detrás de la franja del titular.
      const piso = c.y + (x.ancla[2] / 100) * c.alto, aire = Math.max(c.y + c.alto * 0.49, this.pila() ? m.franja + h0 + 4 : 0);
      const y0 = piso + (Math.min(piso, aire) - piso) * arriba;
      const lado = t * t * (3 - 2 * t);
      const cx = x0 + (q.x - x0) * lado, cy = y0 + (q.base - y0) * t * t, k = (h0 + (q.alto - h0) * lado) / q.alto;
      const ancho = q.alto * x.razon;
      return {
        ...x, nn: String(x.i + 1).padStart(2, '0'), ancho, alto: q.alto, sombra: 1 - tramo(s, 0, 0.5),
        transform: `translate(${(cx - ancho / 2).toFixed(1)}px, ${(cy - q.alto).toFixed(1)}px) rotate(${(x.giro * (1 - lado)).toFixed(2)}deg) scale(${k.toFixed(4)})`,
      };
    });
  });

  protected readonly momento = computed(() => (!this.sueltas() ? 0 : this.p() < 0.66 ? (this.p() < SALE[0] ? 0 : 1) : this.p() > 0.8 ? 2 : -1));
  protected readonly saliendo = computed(() => [...this.doce()].reverse().filter((x) => this.sale(x.i) > 0).at(-1)?.v ?? null);
  protected readonly mira = signal('');
  protected readonly mirada = computed(() => this.doce().find((x) => x.id === this.mira())?.v ?? null);
  protected mirar(ev: Event) { this.mira.set((ev.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset['id'] ?? ''); }
  protected readonly cuantas = computed(() => rellenar(txt(this.s(), 'cuantas', '12 de los {total} productos de belleza que puedes mezclar en tu caja.'), { total: this.catalogo.paraCaja().length }));

  /* Los cuadros de la tapa: solo se bajan los 21 que se usan. */
  private imagenes = new Map<number, HTMLImageElement>();
  private listos = signal<ReadonlySet<number>>(new Set());
  protected readonly pintada = signal(false);
  private readonly cuadro = computed(() => {
    const [cerrada, vacia] = TAPA[this.cel() ? 'movil' : 'pc'];
    return this.sueltas() ? vacia : Math.round(cerrada + (vacia + 1 - cerrada) * tramo(this.p(), 0.02, ABRE));
  });

  constructor() {
    const salir = inject(DestroyRef);
    let vivo = true;
    afterNextRender(() => {
      const el = this.plano().nativeElement, fr = this.franja().nativeElement;
      const medir = () => {
        const m = { ancho: el.clientWidth, alto: el.clientHeight, franja: fr.offsetHeight, margen: parseFloat(getComputedStyle(fr).paddingLeft) || 16 };
        const a = untracked(this.medidas);
        if (!a || a.ancho !== m.ancho || a.alto !== m.alto || a.franja !== m.franja) this.medidas.set(m);
      };
      medir();
      const ro = new ResizeObserver(medir);
      ro.observe(el); ro.observe(fr);
      const mover = () => this.movido.set(true);
      if (scrollY > 0) mover(); else addEventListener('scroll', mover, { once: true, passive: true });
      salir.onDestroy(() => { vivo = false; ro.disconnect(); removeEventListener('scroll', mover); });
    });
    effect(() => {
      if (!this.movido() || this.e().quieta() || untracked(this.datos)) return;
      fetch('escenas/caja/escena.json').then((r) => (r.ok ? r.json() : null)).then((d: Datos | null) => { if (vivo && d?.anclas && d.productos) this.datos.set(d); }).catch(() => { /* queda la caja del render */ });
    });
    effect(() => {
      const cel = this.cel();
      if (!this.movido() || this.e().quieta()) return;
      const [cerrada, vacia] = TAPA[cel ? 'movil' : 'pc'];
      this.imagenes.clear(); this.listos.set(new Set()); this.pintada.set(false); this.cargadas.set(0);
      // De grueso a fino: con pocos cuadros la tapa ya se levanta completa.
      const todos = Array.from({ length: cerrada - vacia + 1 }, (_, i) => cerrada - i);
      const cola = [...new Set([4, 2, 1].flatMap((n) => [cerrada, vacia + 1, vacia, ...todos.filter((_, i) => i % n === 0)]))];
      const juego = this.imagenes;
      const siguiente = (): void => {
        const n = cola.shift();
        if (n === undefined || !vivo || cel !== untracked(this.cel)) return;
        const img = new Image();
        img.src = `escenas/caja/${cel ? 'movil' : 'pc'}/${String(n).padStart(3, '0')}.webp`;
        img.decode().then(() => { if (vivo && cel === untracked(this.cel)) { juego.set(n, img); this.listos.update((s) => new Set(s).add(n)); } }).catch(() => { /* se usa el vecino */ }).finally(siguiente);
      };
      for (let i = 0; i < 6; i++) siguiente();
    });
    let ultimo = '';
    effect(() => {
      const c = this.lienzo()?.nativeElement, m = this.marco(), listos = this.listos();
      if (!c || !m || !listos.size) return;
      const n = cuadroCercano(listos, this.cuadro(), 200), img = this.imagenes.get(n);
      if (!img) return;
      const e = Math.min(devicePixelRatio || 1, 2, Math.max(1, img.naturalWidth / m.ancho));
      const w = Math.round(m.ancho * e), h = Math.round(m.alto * e), clave = `${img.src} ${w} ${h}`;
      if (clave === ultimo && untracked(this.pintada)) return;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
      ultimo = clave; this.pintada.set(true);
    });
  }
}
