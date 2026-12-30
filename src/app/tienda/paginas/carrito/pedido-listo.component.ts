import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../../nucleo/envio.service';
import { PedidoGuardado, conEncargo } from '../../nucleo/pedido-guardado';
import { PedidoStore } from '../../nucleo/pedido.store';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, EntregadosComponent } from '../../ui';
import { ComoPagarComponent } from './como-pagar.component';

/** Pedido ya registrado, de belleza, perfumes o los dos: código, WhatsApp para coordinar, recibo y cómo pagar. Aquí ya no se puede volver a pedir. */
@Component({
  selector: 'n-pedido-listo',
  imports: [RouterLink, BotonComponent, ComoPagarComponent, EntregadosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedido-listo.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './pedido-listo.component.css'],
})
export class PedidoListoComponent {
  protected readonly s = inject(PedidoStore);
  private avisos = inject(AvisosService);
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  protected readonly soles = soles;
  protected readonly listo = computed(() => this.contenido.seccion('bolsa', 'listo'));
  protected readonly cierre = computed(() => this.contenido.seccion('bolsa', 'cierre').textos);
  protected readonly tp = computed(() => this.contenido.seccion('bolsa', 'perfumes').textos);
  protected readonly tituloBelleza = computed(() => this.contenido.seccion('bolsa', 'belleza').titulo);
  protected readonly tituloPerfumes = computed(() => this.contenido.seccion('bolsa', 'perfumes').titulo);
  /** Ya tocó «Enviar por WhatsApp»: el pedido está registrado igual, así que solo se ofrece abrirlo otra vez. */
  protected readonly abierto = signal(false);

  /** El del destino de este pedido, no el que se elija después en otra página. */
  private costo(e: PedidoGuardado['entrega']) { return this.envio.costoDe(e.tipo === 'SHALOM' ? PROVINCIA : e.destino); }
  protected costoEnvio(p: PedidoGuardado): string {
    const c = this.costo(p.entrega);
    if (p.envioGratis) return `Envío a ${p.entrega.destino}: gratis.`;
    return c ? `Envío aparte: aprox. ${this.envio.sumadoA(0, c)}. ${this.contenido.t('envio_exacto')}` : 'Envío: ' + this.cierre()['costo_envio'].replace('Se confirma', 'se confirma');
  }
  /** A nombre de quién sale el Yape: se dice al confirmar, junto al RUC. */
  protected readonly titular = computed(() => this.contenido.t('titular'));
  /** No hay nada que pagar antes. */
  protected soloAlRecibir(p: PedidoGuardado): boolean { return p.alRecibir && !conEncargo(p); }
  /** Lo que paga en la puerta, con el envío: «S/ 194 (envío gratis)» o «aprox. S/ 74 a S/ 79 (con envío)». Si se sumó a otro pedido, lo de ahora. */
  protected enLaPuerta(p: PedidoGuardado): string {
    const b = (p.belleza?.total ?? 0) + (conEncargo(p) ? 0 : p.totalEnviado);
    return p.envioGratis ? `${soles(b)} (envío gratis)` : `aprox. ${this.envio.sumadoA(b, this.costo(p.entrega))} (con envío)`;
  }

  /** Los perfumes por encargo tienen su propio plazo. */
  protected llega(p: PedidoGuardado): string {
    return p.canal === 'CONSOLIDADO' ? '' : this.envio.llega(p.entrega.tipo === 'SHALOM' ? PROVINCIA : p.entrega.destino || 'Lima', this.soloAlRecibir(p));
  }

  protected enviar() { this.s.enviarWhatsApp(); this.abierto.set(true); }

  protected copiar(codigo: string) {
    navigator.clipboard?.writeText(codigo).then(
      () => this.avisos.mostrar({ ok: true, mensaje: this.listo().textos['copiado'] }),
      () => this.avisos.mostrar({ ok: false, mensaje: `Tu código es ${codigo}.` }),
    );
  }
  protected async descargar(formato: 'excel' | 'pdf') { this.avisos.mostrar(await this.s.descargarLista(formato)); }
}
