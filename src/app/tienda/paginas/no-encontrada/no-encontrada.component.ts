import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { ImagenComponent, usarEncabezado, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { surtido } from '../mayorista/hoja';

/** 404: una caja de 12 con once productos y un espacio vacío. Los vecinos se asoman a mirarlo; ahí se vuelve al catálogo. */
@Component({
  selector: 'n-no-encontrada',
  imports: [AccionComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = seccion();
    <div class="cabeza n-marco">
      <h1 class="n-t1">{{ s.titulo }}</h1>
      <div>
        <p class="n-cuerpo">{{ s.texto }}</p>
        <div class="acciones">@for (a of s.acciones; track a.texto) { <n-accion [enlace]="a" [variante]="$first ? 'tinta' : 'linea'" /> }</div>
      </div>
    </div>
    <ul>
      @for (c of celdas(); track $index) {
        @if (c) {
          <li [style.--tono]="c.v.tono" [style.--mira]="c.mira"><a [routerLink]="c.v.ruta" [attr.aria-label]="c.v.marca + ' ' + c.v.nombreCorto"><n-imagen [imagen]="c.v.imagen" alt="" apoyo="50% 100%" [prioridad]="true" /></a></li>
        } @else {
          <li class="vacio"><a routerLink="/catalogo" aria-label="Llenar el espacio vacío: ir al catálogo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" /></svg></a></li>
        }
      }
    </ul>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: calc(100svh - var(--n-encabezado-h) - var(--announce-h, 0px)); }
    .cabeza { display: grid; grid-template-columns: 7fr 5fr; gap: 16px var(--n-hueco); align-items: end; padding-block: clamp(24px, 4vw, 60px) clamp(24px, 3vw, 44px); }
    .acciones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
    ul { flex: 1; list-style: none; padding: 2px 0; display: grid; grid-template-columns: repeat(6, 1fr); grid-auto-rows: minmax(210px, 1fr); gap: 2px; background: var(--n-tinta); }
    li { position: relative; overflow: hidden; background: var(--tono); }
    a { position: absolute; inset: 0; display: grid; place-items: center; } a:focus-visible { outline-offset: -6px; box-shadow: none; }
    n-imagen { position: absolute; inset: 11% 14% 0; transform-origin: 50% 100%; transform: rotate(calc(var(--mira) * 9deg)) translateX(calc(var(--mira) * 9%)); animation: mira 900ms var(--n-pliegue) 300ms backwards; transition: transform var(--n-medio) var(--n-salida); }
    @keyframes mira { from { transform: none; } }
    @media (hover: hover) { li a:hover n-imagen { transform: translateY(-4%); } }
    .vacio { background: #fff; } svg { width: clamp(44px, 6vw, 92px); fill: var(--n-tinta); transition: transform var(--n-medio) var(--n-pliegue); } .vacio a:hover svg { transform: rotate(90deg); }
    @media (max-width: 1000px) { ul { grid-template-columns: repeat(3, 1fr); grid-auto-rows: minmax(112px, 1fr); } }
    @media (max-width: 700px) { .cabeza { grid-template-columns: 1fr; padding-block: 22px; } }
  `,
})
export class NoEncontradaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly seccion = computed(() => this.contenido.seccion('no-encontrada', 'mensaje'));
  private readonly hueco = 7;
  protected readonly celdas = computed(() => {
    const porSlug = new Map(this.catalogo.belleza().map((v) => [v.belleza!.slug, v]));
    const l = surtido(this.catalogo.belleza().map((v) => v.belleza!), 11).map((p) => porSlug.get(p.slug)!);
    // Los dos de al lado se inclinan hacia el espacio vacío (misma posición en 6 y en 3 columnas).
    const c: ({ v: (typeof l)[number]; mira: number } | null)[] = l.map((v, i) => ({ v, mira: i === this.hueco - 1 ? 1 : i === this.hueco ? -1 : 0 }));
    c.splice(this.hueco, 0, null);
    return c;
  });
  constructor() { usarSeo('no-encontrada'); usarEncabezado({}); }
}
