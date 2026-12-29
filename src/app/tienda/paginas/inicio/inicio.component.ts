import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { surtido } from '../../nucleo/cuenta-bolsa';
import { eventoVerPagina } from '../../nucleo/eventos';
import { plural, soles } from '../../nucleo/texto';
import { VistosService } from '../../nucleo/vistos.service';
import { AcordeonComponent, ImagenComponent, TarjetaProductoComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';

/**
 * Inicio PROVISIONAL: sencillo y con datos reales, hasta que entre el diseño elegido.
 * Las secciones, su orden y sus textos salen de tienda.json → paginas.inicio.
 */
@Component({
  selector: 'n-inicio',
  imports: [AccionComponent, AcordeonComponent, ImagenComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private vistos = inject(VistosService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly soles = soles;
  protected readonly plural = plural;

  protected readonly secciones = computed(() => this.contenido.secciones('inicio'));
  protected readonly categorias = computed(() => this.catalogo.categorias().filter((c) => c.imagen));
  /** Los que elija el dueño en la sección «productos»; si no eligió, uno de cada tipo hasta 8. */
  protected readonly productos = computed(() => {
    const elegidos = this.contenido.seccion('inicio', 'productos').productos;
    const slugs = elegidos.length ? elegidos : surtido(this.catalogo.paraBolsa().map((v) => v.belleza!), 8).map((p) => p.slug);
    return slugs.map((s) => this.catalogo.bellezaPorSlug(s)).filter((v) => v !== null);
  });
  protected readonly ejemplo = computed(() => this.catalogo.paraBolsa()[0] ?? null);
  protected readonly perfumes = computed(() => this.catalogo.destacadosPerfumes().slice(0, 4));
  protected readonly recientes = computed(() => this.vistos.otros('', 4));
  protected t(clave: string, respaldo: string) { return this.contenido.t(clave, respaldo); }

  constructor() {
    usarSeo('inicio');
    eventoVerPagina('Inicio');
  }
}
