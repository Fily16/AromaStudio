import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { waLink } from '../../../shared/whatsapp.util';
import { Product } from '../../../models/api.models';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { EditarPedidoStore } from '../../nucleo/editar-pedido.store';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, EstrellaComponent, HojaDirective, ImagenComponent, usarSeo } from '../../ui';
import { CantidadComponent } from '../carrito/cantidad.component';

/** /mi-pedido: un talón con dos campos enormes; el pedido encontrado sigue hacia abajo en el mismo papel. */
@Component({
  selector: 'n-mi-pedido',
  imports: [BotonComponent, CantidadComponent, EstrellaComponent, HojaDirective, ImagenComponent],
  providers: [EditarPedidoStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mi-pedido.component.html',
  styleUrl: './mi-pedido.component.css',
})
export class MiPedidoComponent {
  protected readonly s = inject(EditarPedidoStore);
  private avisos = inject(AvisosService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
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
      untracked(() => setTimeout(() => this.titulo()?.nativeElement.focus({ preventScroll: p !== 'listo' })));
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
