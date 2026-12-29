import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CajaService } from '../../nucleo/caja.service';
import { BolsaService } from '../../nucleo/bolsa.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { PedidoStore } from '../../nucleo/pedido.store';
import { soles } from '../../nucleo/texto';
import { BarraCompraComponent, BotonComponent, PlantaCajaComponent, TarjetaProductoComponent, usarSeo } from '../../ui';
import { PaqueteCajasComponent } from './paquete-cajas.component';
import { PaquetePerfumesComponent } from './paquete-perfumes.component';

/** /cart: dos paquetes sobre la mesa. Belleza por WhatsApp, perfumes por la tienda; nunca se mezclan. */
@Component({
  selector: 'n-carrito',
  imports: [NgTemplateOutlet, RouterLink, BarraCompraComponent, BotonComponent, PlantaCajaComponent, TarjetaProductoComponent, PaqueteCajasComponent, PaquetePerfumesComponent],
  providers: [PedidoStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carrito.component.html',
  styleUrl: './carrito.component.css',
})
export class CarritoComponent {
  protected readonly s = inject(PedidoStore);
  private bolsa = inject(BolsaService);
  private contenido = inject(ContenidoService);
  protected readonly memoria = this.bolsa.memoria;
  protected readonly soles = soles;

  protected sec(id: string) { return this.contenido.seccion('bolsa', id); }
  protected destino = (e: Parameters<ContenidoService['destino']>[0]) => this.contenido.destino(e);

  protected readonly pedidos = this.bolsa.pedidos;
  protected readonly hayCajas = computed(() => this.pedidos().some((p) => p.tipo === 'cajas'));
  protected readonly hayPerfumes = computed(() => this.s.fase() === 'listo' || this.pedidos().some((p) => p.tipo === 'perfumes'));
  protected readonly dos = computed(() => this.hayCajas() && this.hayPerfumes());
  private readonly paquete = viewChild(PaquetePerfumesComponent);
  protected readonly cajas = viewChild(PaqueteCajasComponent);
  protected readonly caja = inject(CajaService);
  protected readonly barra = signal(false);
  private host: HTMLElement = inject(ElementRef).nativeElement;

  constructor() {
    usarSeo('bolsa');
    this.observarCierre();
    let fase = this.s.fase();
    effect(() => {
      const f = this.s.fase();
      // El pedido se registró, o un perfume dejó de venderse y hubo que volver a la bolsa.
      if (f !== fase) { fase = f; untracked(() => this.paquete()?.alTitulo()); }
    });
  }

  /** Celular: la barra de abajo aparece mientras el botón del único paquete no se ve. */
  private observarCierre() {
    let io: IntersectionObserver | undefined;
    afterRenderEffect(() => {
      const uno = !this.dos() && this.s.fase() === 'bolsa' && (this.hayCajas() || this.hayPerfumes());
      this.caja.puedePedir();
      untracked(() => {
        io?.disconnect();
        const el = uno ? this.host.querySelector('.cierre .total') : null;
        if (!el || typeof IntersectionObserver !== 'function') { this.barra.set(false); return; }
        io = new IntersectionObserver(([e]) => this.barra.set(!e.isIntersecting && e.boundingClientRect.top > 0), { rootMargin: '0px 0px -90px 0px' });
        io.observe(el);
      });
    });
    inject(DestroyRef).onDestroy(() => io?.disconnect());
  }
}
