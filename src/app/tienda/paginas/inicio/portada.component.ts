import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Enlace, Seccion } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { PreferenciasService, usarPrevia } from '../../movimiento';
import { EstrellaComponent, ImagenComponent, LogoComponent } from '../../ui';
import { elegir, frase } from './comun';
/** Envases que asoman: alto (vh), centro (%), giro (°), cuánto quedan dentro de la caja (vh). */
import PLAN from './portada.plan.json';

/** 1. La primera pantalla es el frente de la caja: los envases asoman detrás y abajo están los dos caminos. */
@Component({
  selector: 'n-inicio-portada',
  imports: [EstrellaComponent, ImagenComponent, LogoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="n-titular">{{ titular() }}</h1>
    <div class="fondo-caja" aria-hidden="true"></div>
    @for (s of sitios(); track s.v.clave) {
      <a
        class="envase"
        [routerLink]="s.v.ruta"
        [style.--h]="s.alto"
        [style.--x]="s.x"
        [style.--g]="s.giro + 'deg'"
        [style.--d]="s.dentro"
        [style.--i]="$index"
        [style.aspect-ratio]="s.v.imagen.ancho + '/' + s.v.imagen.alto"
        [attr.aria-label]="s.v.marca + ' ' + s.v.nombreCorto"
      >
        <span><n-imagen [imagen]="s.v.imagen" alt="" prioridad apoyo="50% 100%" /></span>
      </a>
    }
    <div class="frente n-oscuro" data-sin-flotante>
      <svg
        class="panel"
        viewBox="0 0 1440 414"
        preserveAspectRatio="xMidYMin slice"
        aria-hidden="true"
      >
        <path d="M-900 0H606C636 0 640 40 676 40H764C800 40 804 0 834 0H2400V1400H-900Z" />
      </svg>
      <div class="logo" #logo><n-logo [claro]="true" /></div>
      <div class="base">
        <p class="como">
          <b>{{ texto('como', 'Cajas de 6 o 12') }}</b>
          @if (desde(); as d) {
            <span>{{ d }}</span>
          }
        </p>
        <nav aria-label="Cómo quieres comprar">
          @for (c of caminos(); track c.id) {
            <a [routerLink]="ruta(c.enlace!).ruta" [queryParams]="ruta(c.enlace!).parametros"
              ><span
                >{{ c.titulo }} <small>{{ c.texto }}</small></span
              ><n-estrella
            /></a>
          }
        </nav>
      </div>
    </div>
  `,
  styleUrl: './portada.component.css',
  host: { '[class.ya-pintada]': 'previa' },
})
export class PortadaComponent {
  readonly s = input.required<Seccion>();
  /** false cuando el logo gigante sale por arriba: ahí el encabezado muestra el suyo. */
  readonly logoALaVista = output<boolean>();
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private pref = inject(PreferenciasService);
  private logo = viewChild.required<ElementRef<HTMLElement>>('logo');

  protected readonly titular = computed(() =>
    frase(this.s(), 'titular', 'Belleza coreana. La caja la armas tú.'),
  );
  /** El precio más bajo del catálogo de belleza, siempre con lo que significa al lado. */
  protected readonly desde = computed(() => {
    const p = this.catalogo.belleza().map((v) => v.belleza!.precios.caja12);
    return p.length
      ? this.texto('desde', 'Desde {precio} por unidad en caja de 12').replace(
          '{precio}',
          soles(Math.min(...p)),
        )
      : '';
  });
  protected readonly caminos = computed(() =>
    this.contenido.seccion('inicio', 'caminos').items.filter((i) => i.enlace),
  );
  protected readonly sitios = computed(() => {
    const plan = this.pref.angosto() ? PLAN.cel : PLAN.pc;
    const vs = elegir(
      this.catalogo.belleza(),
      this.s().productos.length ? this.s().productos : plan.map((p) => p.slug),
      plan.length,
    );
    return vs.map((v, i) => ({
      v,
      alto: plan[i].alto,
      x: plan[i].x,
      giro: plan[i].giro,
      dentro: plan[i].dentro,
    }));
  });

  /** El HTML ya la trajo pintada: no repite la entrada. */
  protected readonly previa = usarPrevia();

  constructor() {
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const io = new IntersectionObserver(
        ([e]) => this.logoALaVista.emit(e.isIntersecting || e.boundingClientRect.top > 0),
        { rootMargin: '-70px 0px 0px' },
      );
      io.observe(this.logo().nativeElement);
      salir.onDestroy(() => io.disconnect());
    });
  }
  protected texto(clave: string, respaldo: string) {
    return frase(this.s(), clave, respaldo);
  }
  protected ruta(e: Enlace) {
    return this.contenido.destino(e);
  }
}
