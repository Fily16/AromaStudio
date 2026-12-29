import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { FavoritosService } from '../../nucleo/favoritos.service';
import { VistaProducto } from '../../nucleo/modelos';
import { plural } from '../../nucleo/texto';
import { AgregarComponent, AvisosService, BotonComponent, ImagenComponent, usarEncabezado, usarSeo } from '../../ui';
import { ViajaDirective } from '../../movimiento';
import { altoEnRepisa, conPrecioDeCaja, sinFondo } from '../catalogo/partes/estante';

/** Favoritos: tu repisa. Lo guardado, parado en un mueble de cartón; el próximo lugar queda marcado. */
@Component({
  selector: 'n-favoritos',
  imports: [AgregarComponent, BotonComponent, ImagenComponent, RouterLink, ViajaDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favoritos.component.html',
  styleUrl: './favoritos.component.css',
})
export class FavoritosComponent {
  private favoritos = inject(FavoritosService);
  private avisos = inject(AvisosService);
  private catalogo = inject(CatalogoService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly caja = inject(CajaService);
  private contenido = inject(ContenidoService);
  protected readonly lista = computed(() => this.contenido.seccion('favoritos', 'lista'));
  protected readonly vacio = computed(() => this.contenido.seccion('favoritos', 'vacio'));
  protected readonly total = this.favoritos.total;
  /** Los perfumes guardados aparecen cuando responde el servidor: mientras tanto no se dice «vacío». */
  protected readonly esperando = computed(() => !this.total() && this.favoritos.pendientes() && this.catalogo.estadoPerfumes() === 'cargando');

  protected readonly repisas = computed(() => {
    const t = this.caja.tamano();
    const todos = this.favoritos.productos().map((v) => conPrecioDeCaja(v, t));
    return [
      { id: 'belleza', nombre: 'Belleza', mas: '/catalogo', productos: todos.filter((v) => v.tipo === 'belleza') },
      { id: 'perfumes', nombre: 'Perfumes', mas: '/categoria/perfumes', productos: todos.filter((v) => v.tipo === 'perfume') },
    ].filter((r) => r.productos.length);
  });
  /** Los de belleza que todavía no están en una caja. */
  protected readonly paraCaja = computed(() => this.favoritos.productos().filter((v) => v.estado === 'caja' && v.belleza && !this.caja.cantidadDe(v.belleza.slug)));
  protected readonly cabe = computed(() => this.paraCaja().length <= this.caja.faltan());
  protected readonly notaCaja = computed(() => {
    const n = this.paraCaja().length, libres = this.caja.faltan();
    if (!n) return 'Los de belleza ya están en tu caja.';
    if (this.cabe()) { const quedan = libres - n; return quedan ? `Llenas ${n} de ${plural(libres, 'espacio libre', 'espacios libres')}.` : 'Con esto completas tu caja.'; }
    return `Tienes ${plural(n, 'guardado', 'guardados')} y ${plural(libres, 'espacio libre', 'espacios libres')} en tu caja de ${this.caja.tamano()}. Agrégalos uno por uno.`;
  });

  constructor() { usarEncabezado({ tono: '#E3D8CB' }); usarSeo('favoritos'); }

  protected alto = (v: VistaProducto) => altoEnRepisa(v.imagen);
  protected recortado = sinFondo;
  protected quitar(v: VistaProducto) {
    this.favoritos.alternar(v.clave);
    this.avisos.mostrar({ ok: true, mensaje: `Quitamos ${v.nombreCorto} de tu repisa.` });
  }
  protected agregar(v: VistaProducto) {
    this.avisos.mostrar(this.bolsa.agregar(v), v.estado === 'caja' ? { texto: 'Ver mi caja', ruta: '/arma-tu-caja' } : { texto: 'Ver pedido', ruta: '/cart' });
  }
  protected todosACaja() {
    this.avisos.mostrar(this.caja.agregarVarios(this.paraCaja().map((v) => v.belleza!.slug)), { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
}
