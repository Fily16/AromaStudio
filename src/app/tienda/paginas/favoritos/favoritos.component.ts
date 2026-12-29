import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { FavoritosService } from '../../nucleo/favoritos.service';
import { AvisosService, BotonComponent, TarjetaProductoComponent, usarSeo } from '../../ui';

/** Lo guardado en este navegador, en la misma lista del catálogo. La marca de cada tarjeta lo quita. */
@Component({
  selector: 'n-favoritos',
  imports: [BotonComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favoritos.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './favoritos.component.css'],
})
export class FavoritosComponent {
  private favoritos = inject(FavoritosService);
  private avisos = inject(AvisosService);
  private catalogo = inject(CatalogoService);
  private bolsa = inject(BolsaService);
  private contenido = inject(ContenidoService);
  protected readonly lista = computed(() => this.contenido.seccion('favoritos', 'lista'));
  protected readonly vacio = computed(() => this.contenido.seccion('favoritos', 'vacio'));
  protected readonly productos = this.favoritos.productos;
  /** Los perfumes guardados aparecen cuando responde el servidor: mientras tanto no se dice «vacío». */
  protected readonly esperando = computed(() => !this.productos().length && this.favoritos.pendientes() && this.catalogo.estadoPerfumes() === 'cargando');
  /** Los de belleza que todavía no están en la bolsa. */
  protected readonly paraBolsa = computed(() => this.productos().filter((v) => v.estado === 'disponible' && !this.bolsa.cantidadDe(v)));

  constructor() { usarSeo('favoritos'); }

  protected todosABolsa() {
    this.avisos.mostrar(this.bolsa.belleza.agregarVarios(this.paraBolsa().map((v) => v.belleza!.slug)), { texto: 'Ver bolsa', ruta: '/cart' });
  }
}
