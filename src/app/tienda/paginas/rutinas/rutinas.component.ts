import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { RutinasService } from '../../nucleo/rutinas';
import { soles } from '../../nucleo/texto';
import { ParaEmpezarComponent, usarSeo } from '../../ui';
import { RutinaComponent } from './partes/rutina.component';

/** Todas las rutinas armadas, con un índice para ir directo a la que se busca. Contenido: contenido/rutinas.json. */
@Component({
  selector: 'n-rutinas',
  imports: [ParaEmpezarComponent, RutinaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n-marco cabeza">
      <h1 class="n-t1">{{ r.t('titulo') }}</h1>
      <p class="n-cuerpo">{{ r.t('texto') }}</p>
      <div class="indice" role="group" [attr.aria-label]="r.t('elige')">@for (x of r.todas(); track x.slug) { <button type="button" class="n-filtro" (click)="ir(x.slug)">{{ x.nombre }} <small>{{ dinero(x.total) }}</small></button> }</div>
    </div>
    <n-para-empezar plegado class="n-marco ayuda" />
    @for (x of r.todas(); track x.slug; let primera = $first) { <section class="n-marco" [id]="x.slug" [attr.aria-label]="x.nombre"><n-rutina [rutina]="x" [nivel]="2" [prioridad]="primera" /></section> }
  `,
  styles: `
    :host { display: block; } .cabeza { padding-top: clamp(14px, 2.4vw, 32px); } .cabeza p { margin-top: 8px; }
    .n-filtro { display: block; text-align: center; } small { display: block; font-size: var(--n-t-minimo); font-weight: 400; } .indice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 16px; } .n-filtro { white-space: normal; padding: 6px 8px; min-height: 48px; text-wrap: balance; }
    .ayuda { padding-top: 16px; } section { padding-top: clamp(40px, 5vw, 72px); }
    @media (min-width: 720px) { .indice { display: flex; flex-wrap: wrap; } .n-filtro { padding-inline: 18px; } }
  `,
})
export class RutinasComponent {
  protected readonly r = inject(RutinasService);
  private contenido = inject(ContenidoService);
  private rueda = inject(ViewportScroller);
  protected readonly dinero = soles;
  protected ir(slug: string) { this.rueda.scrollToAnchor(slug); }
  constructor() {
    usarSeo('catalogo');
    const titulo = inject(Title), meta = inject(Meta);
    // Su título y su descripción están en rutinas.json; el resto (dirección, imagen) es el común.
    effect(() => {
      this.contenido.tienda();
      const s = this.r.seo();
      titulo.setTitle(s.titulo);
      meta.updateTag({ name: 'description', content: s.descripcion });
      meta.updateTag({ property: 'og:title', content: s.titulo });
      meta.updateTag({ property: 'og:description', content: s.descripcion });
    });
    eventoVerPagina('Rutinas');
  }
}
