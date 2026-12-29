import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ImagenComponent, TonoDirective, usarSeo } from '../../ui';

/** El índice: los nombres ocupan todo el ancho; al señalar una marca aparecen sus envases en sus colores. */
@Component({
  selector: 'n-marcas',
  imports: [ImagenComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cabeza n-marco"><h1 class="n-t3">{{ s('cabecera').titulo }}</h1><p class="n-chico">{{ s('cabecera').texto }}</p></div>
    @if (s('belleza').visible) {
      <h2 class="n-solo-lector">{{ s('belleza').titulo }}</h2>
      <ul class="indice">
        @for (m of piel(); track m.slug) {
          <li><a [routerLink]="['/marca', m.slug]" [nTono]="m.productos[0].tono">
            <b>{{ m.nombre }}</b><span class="cuantos"><span class="n-solo-lector">, </span>{{ m.belleza }}<span class="n-solo-lector"> {{ m.belleza === 1 ? 'producto' : 'productos' }}</span></span>
            <span class="muestras" aria-hidden="true">@for (v of m.productos; track v.clave) { <span [nTono]="v.tono"><n-imagen [imagen]="v.imagen" alt="" apoyo="50% 100%" /></span> }</span>
          </a></li>
        }
      </ul>
    }
    @if (s('perfumes').visible && perfumes().length) {
      <section class="perfumes n-marco"><h2 class="n-t2">{{ s('perfumes').titulo }}</h2>
        <ul>@for (m of perfumes(); track m.slug) { <li><a class="n-t3" [routerLink]="['/marca', m.slug]">{{ m.nombre }}<small>{{ m.perfumes }}</small></a></li> }</ul>
      </section>
    }
  `,
  styleUrl: './marcas.component.css',
})
export class MarcasComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected s(id: string) { return this.contenido.seccion('marcas', id); }
  protected readonly piel = computed(() => this.catalogo.marcas().filter((m) => m.belleza)
    .map((m) => ({ ...m, productos: this.catalogo.belleza().filter((v) => v.marcaSlug === m.slug) })));
  protected readonly perfumes = computed(() => this.catalogo.marcas().filter((m) => m.perfumes).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  constructor() { usarSeo('marcas'); eventoVerPagina('Marcas'); }
}
