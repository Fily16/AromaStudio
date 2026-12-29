import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { TarjetaProductoComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';

/** 404: el mensaje, dos salidas y unos productos para seguir. */
@Component({
  selector: 'n-no-encontrada',
  imports: [AccionComponent, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = seccion();
    <div class="cabeza n-marco">
      <h1 class="n-t2">{{ s.titulo }}</h1>
      <p class="n-cuerpo">{{ s.texto }}</p>
      <div class="acciones">@for (a of s.acciones; track a.texto) { <n-accion [enlace]="a" [variante]="$first ? 'tinta' : 'linea'" /> }</div>
    </div>
    <div class="n-estante">@for (v of productos(); track v.clave) { <n-tarjeta [producto]="v" /> }</div>
  `,
  styles: `
    :host { display: block; padding-bottom: clamp(40px, 6vw, 90px); }
    .cabeza { display: grid; gap: 14px; justify-items: start; padding-block: clamp(36px, 5vw, 80px); }
    .acciones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
  `,
})
export class NoEncontradaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly seccion = computed(() => this.contenido.seccion('no-encontrada', 'mensaje'));
  protected readonly productos = computed(() => this.catalogo.belleza().slice(0, 4));
  constructor() { usarSeo('no-encontrada'); }
}
