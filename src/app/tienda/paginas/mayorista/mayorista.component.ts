import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { TRAMOS, precioEn } from '../../nucleo/cuenta-bolsa';
import { eventoVerPagina } from '../../nucleo/eventos';
import { VistaProducto } from '../../nucleo/modelos';
import { plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, CantidadComponent, ImagenComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { GananciaNegocioComponent } from './ganancia-negocio.component';

/** Para negocios: la lista de precios es la página. Se marcan cantidades y van a la misma bolsa de la tienda. */
@Component({
  selector: 'n-mayorista',
  imports: [AccionComponent, BarraCompraComponent, BotonComponent, CantidadComponent, GananciaNegocioComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mayorista.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './mayorista.component.css'],
})
export class MayoristaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private avisos = inject(AvisosService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly b = this.bolsa.belleza;
  protected readonly soles = soles;
  protected readonly plural = plural;
  protected readonly tramos = TRAMOS;
  protected readonly precioEn = precioEn;
  protected readonly secciones = computed(() => this.contenido.secciones('mayorista'));
  /** Enlace de arriba a la calculadora, que está después de la lista. */
  protected readonly ganancia = computed(() => this.secciones().find((s) => s.id === 'ganancia')?.titulo ?? '');
  protected readonly grupos = computed(() => this.catalogo.categorias()
    .map((c) => ({ slug: c.slug, nombre: c.nombre, productos: this.catalogo.belleza().filter((v) => v.categoria === c.slug) }))
    .filter((c) => c.productos.length));
  /** La columna que vale hoy para todo el pedido; ninguna mientras no haya unidades. */
  protected readonly vigente = computed(() => (this.b.unidades() ? this.b.tramo() : 0));
  protected readonly siguiente = computed(() => {
    const n = this.b.unidades(), meta = n < 6 ? 6 : 12;
    return n >= 12 ? '' : `Con ${meta - n} más, todo baja al precio desde ${meta}.`;
  });

  constructor() {
    usarSeo('mayorista');
    eventoVerPagina('Mayorista');
  }
  protected fijar(v: VistaProducto, n: number) {
    const antes = this.b.tramo(), r = this.bolsa.fijar(v, n);
    if (!r.ok || (this.b.tramo() !== antes && !this.b.vacia())) this.avisos.mostrar(r);
  }
}
