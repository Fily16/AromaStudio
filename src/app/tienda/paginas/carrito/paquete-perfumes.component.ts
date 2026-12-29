import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../models/api.models';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { VistaProducto } from '../../nucleo/modelos';
import { PedidoStore } from '../../nucleo/pedido.store';
import { MINIMO_ENCARGO } from '../../nucleo/perfumes';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, EstrellaComponent, ImagenComponent } from '../../ui';
import { CantidadComponent } from './cantidad.component';

/** Segundo paquete: los perfumes, con sus tres fases (bolsa, datos, listo). El estado vive en PedidoStore, que da la página. */
@Component({
  selector: 'n-paquete-perfumes',
  imports: [NgTemplateOutlet, RouterLink, BotonComponent, CantidadComponent, EstrellaComponent, ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paquete-perfumes.component.html',
  styleUrls: ['./paquete.css', './paquete-perfumes.component.css'],
})
export class PaquetePerfumesComponent {
  protected readonly s = inject(PedidoStore);
  private avisos = inject(AvisosService);
  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly soles = soles;
  protected readonly cupos = Array.from({ length: MINIMO_ENCARGO }, (_, i) => i + 1);
  protected readonly seccion = computed(() => this.contenido.seccion('bolsa', 'perfumes'));
  protected readonly datos = computed(() => this.contenido.seccion('bolsa', 'datos'));
  protected readonly listo = computed(() => this.contenido.seccion('bolsa', 'listo'));
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  protected vista(p: Product): VistaProducto { return this.catalogo.desdePerfume(p); }
  protected cantidad(id: number, delta: number) { this.avisos.mostrar(this.s.cambiarCantidad(id, delta)); }
  protected cantidadPromo(id: number, delta: number) { this.avisos.mostrar(this.s.cambiarCantidadPromo(id, delta)); }
  protected continuar() { this.s.continuar(); }
  protected volver() { this.s.volverABolsa(); }
  protected confirmar(ev: Event) { ev.preventDefault(); this.s.confirmar(); }

  /** El foco y la vista van al nuevo título. Lo llama la página en cada cambio de fase. */
  alTitulo() {
    setTimeout(() => {
      const el = this.titulo()?.nativeElement;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.closest('section')?.scrollIntoView?.({ block: 'start' });
    });
  }

  protected copiar(codigo: string) {
    const t = this.listo().textos;
    navigator.clipboard?.writeText(codigo).then(
      () => this.avisos.mostrar({ ok: true, mensaje: t['copiado'] }),
      () => this.avisos.mostrar({ ok: false, mensaje: `Tu código es ${codigo}.` }),
    );
  }
  protected async descargar(formato: 'excel' | 'pdf') { this.avisos.mostrar(await this.s.descargarLista(formato)); }
}
