import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../../nucleo/contenido.service';
import { PedidoStore } from '../../nucleo/pedido.store';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent } from '../../ui';
import { ComoPagarComponent } from './como-pagar.component';

/** Pedido ya registrado, de belleza, perfumes o los dos: código, WhatsApp para coordinar, recibo y cómo pagar. Aquí ya no se puede volver a pedir. */
@Component({
  selector: 'n-pedido-listo',
  imports: [RouterLink, BotonComponent, ComoPagarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedido-listo.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './pedido-listo.component.css'],
})
export class PedidoListoComponent {
  protected readonly s = inject(PedidoStore);
  private avisos = inject(AvisosService);
  private contenido = inject(ContenidoService);
  protected readonly soles = soles;
  protected readonly listo = computed(() => this.contenido.seccion('bolsa', 'listo'));
  protected readonly cierre = computed(() => this.contenido.seccion('bolsa', 'cierre').textos);
  protected readonly tp = computed(() => this.contenido.seccion('bolsa', 'perfumes').textos);
  protected readonly tituloBelleza = computed(() => this.contenido.seccion('bolsa', 'belleza').titulo);
  protected readonly tituloPerfumes = computed(() => this.contenido.seccion('bolsa', 'perfumes').titulo);
  /** Ya tocó «Enviar por WhatsApp»: el pedido está registrado igual, así que solo se ofrece abrirlo otra vez. */
  protected readonly abierto = signal(false);

  protected enviar() { this.s.enviarWhatsApp(); this.abierto.set(true); }

  protected copiar(codigo: string) {
    navigator.clipboard?.writeText(codigo).then(
      () => this.avisos.mostrar({ ok: true, mensaje: this.listo().textos['copiado'] }),
      () => this.avisos.mostrar({ ok: false, mensaje: `Tu código es ${codigo}.` }),
    );
  }
  protected async descargar(formato: 'excel' | 'pdf') { this.avisos.mostrar(await this.s.descargarLista(formato)); }
}
