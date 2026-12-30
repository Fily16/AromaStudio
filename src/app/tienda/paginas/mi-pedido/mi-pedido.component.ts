import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { waLink } from '../../../shared/whatsapp.util';
import { Order, Product } from '../../../models/api.models';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { EditarPedidoStore } from '../../nucleo/editar-pedido.store';
import { EnvioService, PROVINCIA } from '../../nucleo/envio.service';
import { PerfumesService } from '../../nucleo/perfumes.service';
import { destinoGuardado, envioDelServidor } from '../../nucleo/pedido-guardado';
import { montosEnteros, soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, CantidadComponent, HojaDirective, ImagenComponent, usarSeo } from '../../ui';
import { RenglonComponent } from '../carrito/renglon.component';
import { UltimoPedidoComponent } from './ultimo-pedido.component';

/** /mi-pedido: el último pedido de belleza (si hay) y, debajo, cambiar el de perfumes con código y celular. */
@Component({
  selector: 'n-mi-pedido',
  imports: [BotonComponent, CantidadComponent, HojaDirective, ImagenComponent, RenglonComponent, UltimoPedidoComponent],
  providers: [EditarPedidoStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mi-pedido.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './mi-pedido.component.css'],
})
export class MiPedidoComponent {
  protected readonly s = inject(EditarPedidoStore);
  protected readonly bolsa = inject(BolsaBellezaService);
  private avisos = inject(AvisosService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private envios = inject(EnvioService);
  private perfumes = inject(PerfumesService);
  protected readonly soles = soles;
  protected readonly buscar = computed(() => this.contenido.seccion('mi-pedido', 'buscar'));
  protected readonly editar = computed(() => this.contenido.seccion('mi-pedido', 'editar').textos);
  protected readonly listo = computed(() => this.contenido.seccion('mi-pedido', 'listo'));
  protected readonly belleza = computed(() => this.contenido.seccion('mi-pedido', 'belleza'));
  protected readonly hayCambios = computed(() => {
    const firma = (l: { id: number; n: number }[]) => l.map((x) => `${x.id}:${x.n}`).sort().join();
    return firma(this.s.lineas().map((l) => ({ id: l.productId, n: l.quantity })))
      !== firma((this.s.pedido()?.items ?? []).map((i) => ({ id: i.product.id, n: i.quantity })));
  });
  /** Puede faltar en pedidos viejos. */
  protected readonly deBelleza = computed(() => this.s.pedido()?.beautyItems ?? []);
  protected readonly alRecibir = computed(() => !!this.s.pedido()?.payOnDelivery);
  /** El envío que calculó el servidor para el pedido guardado; con cambios sin guardar o gratis, no se dice. */
  protected readonly envio = computed(() => (this.s.pedido()?.freeShipping || (this.s.paso() === 'editar' && this.hayCambios()) ? null : envioDelServidor(this.s.pedido())));
  /**
   * A provincia con más unidades de las que cubre el precio fijo, el servidor manda el envío en null: «desde S/ 20».
   * Si la respuesta no dice a dónde va ni lo sabe este navegador, se dice con «Si va a provincia».
   */
  protected readonly envioDesde = computed(() => {
    const o = this.s.pedido() as (Order & { shippingPen?: number | null }) | null;
    if (!o || o.shippingPen !== null || o.freeShipping || (this.s.paso() === 'editar' && this.hayCambios())) return '';
    const enPack = (id: number | null) => Math.max(1, this.perfumes.promociones().find((x) => x.id === id)?.items.length ?? 1);
    const unidades = [...o.items, ...(o.beautyItems ?? [])].reduce((t, x) => t + x.quantity, 0) + (o.promos ?? []).reduce((t, x) => t + x.quantity * enPack(x.promotionId), 0);
    const c = this.envios.costoDe(PROVINCIA, unidades), va = o.deliveryMethod || destinoGuardado(o.orderCode);
    if (c?.clase !== 'desde' || va === 'LIMA' || (!va && o.payOnDelivery)) return '';
    return montosEnteros(this.editar()[va ? 'envio_desde' : 'envio_desde_provincia'].replace('{monto}', this.envios.sumadoA(0, c)));
  });
  protected readonly totalBelleza = computed(() => this.deBelleza().reduce((t, b) => t + b.subtotalPen, 0));
  protected readonly llevaPerfumes = computed(() => !!(this.s.pedido()?.items.length || this.s.packs().length));
  protected readonly cambiarBelleza = computed(() => waLink(this.belleza().textos['cambiar_mensaje'].replace('{codigo}', this.s.pedido()?.orderCode ?? '')));
  protected readonly preguntar = computed(() => waLink(`Hola, Nurevia. No encuentro mi pedido con el código ${this.s.codigo().trim().toUpperCase().slice(0, 20)}. ¿Me ayudan?`));
  protected readonly avisoWhatsapp = computed(() =>
    waLink(`Hola, Nurevia. Cambié mi pedido ${this.s.pedido()?.orderCode ?? ''}. ${this.s.separacionExtra() ? `Quiero coordinar el adelanto adicional de ${soles(this.s.separacionExtra())}.` : 'Quiero coordinar el pago y la entrega.'}`));
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  constructor() {
    usarSeo('mi-pedido');
    let paso = this.s.paso();
    effect(() => {
      const p = this.s.paso();
      if (p === paso) return;
      paso = p;
      untracked(() => setTimeout(() => {
        this.titulo()?.nativeElement.focus({ preventScroll: true });
        if (typeof scrollTo === 'function') scrollTo({ top: 0 });
      }));
    });
  }

  protected destino = (e: Parameters<ContenidoService['destino']>[0]) => this.contenido.destino(e);
  protected vista(p: Product) { return this.catalogo.desdePerfume(p); }
  protected enviar(ev: Event) { ev.preventDefault(); this.s.buscar(); }
  protected cantidad(i: number, delta: number) { this.avisos.mostrar(this.s.cambiarCantidad(i, delta)); }
  protected elegir(p: Product) {
    const agrega = this.s.selector() === 'agregar';
    this.s.elegir(p);
    if (agrega) this.avisos.mostrar({ ok: true, mensaje: `${this.vista(p).nombreCorto} agregado. Falta guardar los cambios.` });
  }
}
