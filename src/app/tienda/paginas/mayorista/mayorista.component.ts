import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { precioEn } from '../../nucleo/cuenta-bolsa';
import { soles } from '../../nucleo/texto';
import { ImagenComponent, LogoComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { CuentaRapidaComponent } from './cuenta-rapida.component';
import { HojaPedidoComponent } from './hoja-pedido.component';

/** Para negocios: precios por cantidad, cuenta rápida y hoja de pedido. El orden de las secciones es el de tienda.json. */
@Component({
  selector: 'n-mayorista',
  imports: [AccionComponent, CuentaRapidaComponent, HojaPedidoComponent, ImagenComponent, LogoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mayorista.component.html',
  styleUrl: './mayorista.component.css',
})
export class MayoristaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private hoja = viewChild(HojaPedidoComponent);
  protected readonly consolidado = inject(ConsolidadoStateService);
  protected readonly soles = soles;
  protected readonly secciones = computed(() => this.contenido.secciones('mayorista'));
  protected readonly lista = computed(() => this.catalogo.paraBolsa().map((v) => v.belleza!));
  protected readonly desde = computed(() => soles(Math.min(...this.lista().map((p) => p.precios.caja12))));
  protected readonly perfumes = computed(() => this.catalogo.destacadosPerfumes().slice(0, 4));

  constructor() {
    usarSeo('mayorista');
    eventoVerPagina('Mayorista');
  }
  protected readonly precioEn = precioEn;
  protected llevar(slug: string) { this.hoja()?.llevar(slug); }
}
