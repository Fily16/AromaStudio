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
    <div class="hoja">
      <h1 class="n-t1">{{ s.titulo }}</h1>
      <p class="apoyo">{{ s.texto }}</p>
      <div class="acciones">@for (a of s.acciones; track a.texto) { <n-accion [enlace]="a" [variante]="$first ? 'tinta' : 'linea'" /> }</div>
    </div>
    <h2 class="n-t2 n-marco">{{ s.textos['productos'] }}</h2>
    <div class="n-estante">@for (v of productos(); track v.clave) { <n-tarjeta [producto]="v" /> }</div>
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `.hoja { padding-bottom: 40px; } h2 { margin-bottom: 16px; }`,
})
export class NoEncontradaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly seccion = computed(() => this.contenido.seccion('no-encontrada', 'mensaje'));
  protected readonly productos = computed(() => this.catalogo.belleza().slice(0, 4));
  constructor() { usarSeo('no-encontrada'); }
}
