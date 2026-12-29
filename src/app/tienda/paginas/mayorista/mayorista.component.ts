import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { soles } from '../../nucleo/texto';
import { ImagenComponent, LogoComponent, usarEncabezado, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { FOTOS } from '../servicio-comun/fotos';
import { foto } from '../servicio-comun/textos';
import { CuentaRapidaComponent } from './cuenta-rapida.component';
import { HojaPedidoComponent } from './hoja-pedido.component';
import { PilaComponent } from './pila.component';
import { SeisDoceComponent } from './seis-doce.component';

/** Para negocio: la página entera es una hoja de pedido. El orden de las secciones es el de tienda.json. */
@Component({
  selector: 'n-mayorista',
  imports: [AccionComponent, CuentaRapidaComponent, HojaPedidoComponent, ImagenComponent, LogoComponent, PilaComponent, RouterLink, SeisDoceComponent],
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
  protected readonly lista = computed(() => this.catalogo.paraCaja().map((v) => v.belleza!));
  protected readonly desde = computed(() => soles(Math.min(...this.lista().map((p) => p.precios.caja12))));
  protected readonly perfumes = computed(() => this.catalogo.destacadosPerfumes().slice(0, 4));
  protected readonly fotos = computed(() => {
    const s = this.contenido.seccion('mayorista', 'pedido');
    return [foto(s, 'entrega', FOTOS.entrega)!, foto(s, 'mostrador', FOTOS.mostrador)!];
  });

  constructor() {
    usarSeo('mayorista');
    usarEncabezado({ tono: '#303024' });
    eventoVerPagina('Mayorista');
  }
  protected llevar(slug: string) { this.hoja()?.llevar(slug); }
}
