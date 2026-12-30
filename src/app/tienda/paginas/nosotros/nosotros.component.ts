import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ImagenComponent, OpinionesComponent, RedesComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';

/** Nosotros: solo hechos. Las cifras salen del catálogo y lo que falta (historia, equipo, RUC) se muestra cuando esté escrito. */
@Component({
  selector: 'n-nosotros',
  imports: [AccionComponent, ImagenComponent, OpinionesComponent, RedesComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="hoja">
      @for (s of secciones(); track s.id) {
        @if (s.id === 'que-hacemos') {
          <h1 class="n-t1">{{ s.titulo }}</h1>
          <p class="apoyo">{{ s.texto }}</p>
          <p class="apoyo">{{ s.textos['lima'] }}</p>
          @if (s.imagenes['principal']; as f) { <n-imagen class="foto" [imagen]="f" encaje="cubrir" prioridad tamanos="(max-width: 1440px) 92vw, 1312px" /> }
          <section>
            <h2 class="n-t2">{{ s.textos['ver_marcas'] }}</h2>
            <ul class="marcas">@for (m of marcas(); track m.slug) { <li><a [routerLink]="['/marca', m.slug]">{{ m.nombre }}</a></li> }</ul>
          </section>
        } @else {
          <section>
            <h2 class="n-t2">{{ s.titulo }}</h2>
            <div>
              @if (s.texto) { <p>{{ s.texto }}</p> }
              @for (i of s.items; track i.id) { <h3 class="n-t3">{{ i.titulo }}</h3><p>{{ i.texto }}</p> }
              @if (s.id === 'redes') { <n-redes /> }
              @if (s.acciones.length) { <div class="acciones">@for (a of s.acciones; track a.texto) { <n-accion [enlace]="a" [variante]="$first && s.id !== 'equipo' ? 'tinta' : 'linea'" /> }</div> }
            </div>
          </section>
        }
        @if (s.id === 'como-trabajamos') { <n-opiniones tienda /> }
      }
    </div>
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    .foto { margin-top: 24px; aspect-ratio: 4 / 3; overflow: hidden; }
    section { margin-top: 36px; padding-top: 24px; border-top: 1px solid var(--n-linea); } section > div { margin-top: 10px; max-width: 62ch; line-height: 1.5; }
    n-opiniones { margin-top: 36px; padding-top: 24px; border-top: 1px solid var(--n-linea); }
    h3 + p { margin-top: 2px; } p + h3 { margin-top: 18px; }
    .marcas { display: flex; flex-wrap: wrap; gap: 0 24px; margin-top: 8px; } .marcas a { display: inline-flex; align-items: center; min-width: 44px; min-height: 44px; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }
    @media (min-width: 900px) { .foto { aspect-ratio: 24 / 9; margin-top: 32px; } section { display: grid; grid-template-columns: 4fr 8fr; gap: 24px; } section > div, .marcas { margin-top: 0; } }
  `,
})
export class NosotrosComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly secciones = computed(() => this.contenido.secciones('nosotros'));
  protected readonly marcas = computed(() => this.catalogo.marcas().filter((m) => m.belleza > 0));

  constructor() {
    usarSeo('nosotros');
    eventoVerPagina('Nosotros');
  }
}
