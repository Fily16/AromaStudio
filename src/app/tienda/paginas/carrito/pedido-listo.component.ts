import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CondicionesService } from '../../nucleo/condiciones.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { CostoEnvio, EnvioService, PROVINCIA } from '../../nucleo/envio.service';
import { PedidoGuardado, conAdelanto, conEncargo, cuentaDe } from '../../nucleo/pedido-guardado';
import { PedidoStore } from '../../nucleo/pedido.store';
import { montosEnteros, soles } from '../../nucleo/texto';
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
  private condiciones = inject(CondicionesService);
  protected readonly soles = soles;
  protected readonly listo = computed(() => this.contenido.seccion('bolsa', 'listo'));
  protected readonly cierre = computed(() => this.contenido.seccion('bolsa', 'cierre').textos);
  protected readonly tp = computed(() => this.contenido.seccion('bolsa', 'perfumes').textos);
  protected readonly tituloBelleza = computed(() => this.contenido.seccion('bolsa', 'belleza').titulo);
  protected readonly tituloPerfumes = computed(() => this.contenido.seccion('bolsa', 'perfumes').titulo);
  /** Ya tocó «Enviar por WhatsApp»: el pedido está registrado igual, así que solo se ofrece abrirlo otra vez. */
  protected readonly abierto = signal(false);

  /** El del destino de este pedido, no el que se elija después en otra página. */
  private costo(p: PedidoGuardado): CostoEnvio | null {
    if (p.envio) return { desde: p.envio.monto, hasta: p.envio.monto, gratisDesde: 0, clase: p.envio.desde ? 'desde' : 'exacto' };
    return this.envio.costoDe(p.entrega.tipo === 'SHALOM' ? PROVINCIA : p.entrega.destino, cuentaDe(p).unidades);
  }
  /** Si se sumó a otro, los montos son los del pedido entero. */
  protected readonly cuenta = cuentaDe;
  /** Con precio fijo: su envío y el total final. */
  protected exacto(p: PedidoGuardado) {
    const c = p.envioGratis || (p.sumado && !p.completo) ? null : this.costo(p);
    return c?.clase ? { dt: `Envío ${p.entrega.tipo === 'SHALOM' ? 'por Shalom' : `a ${p.entrega.destino}`}`, envio: this.envio.sumadoA(0, c), total: this.envio.sumadoA(cuentaDe(p).total + this.extra(p), c) } : null;
  }
  protected costoEnvio(p: PedidoGuardado): string {
    const c = this.costo(p);
    if (p.envioGratis) return `Envío a ${p.entrega.destino}: gratis.`;
    if (c?.clase) return c.clase === 'desde' ? this.contenido.t('envio_exacto') : '';
    return c ? `Envío aparte: ${this.envio.aprox(c)}${this.envio.sumadoA(0, c)}. ${this.contenido.t('envio_exacto')}` : 'Envío: ' + this.cierre()['costo_envio'].replace('Se confirma', 'se confirma');
  }
  /** A nombre de quién sale el Yape: se dice al confirmar, junto al RUC. */
  protected readonly titular = computed(() => this.contenido.t('titular'));
  protected t(k: string) { return this.contenido.t(k); }
  protected readonly empaque = computed(() => this.contenido.t('regalo_empaque'));
  protected extra(p: PedidoGuardado): number { return p.empaque?.monto ?? 0; }
  /** A provincia: el envío al pedir y el resto cuando llega. */
  protected readonly adelanto = conAdelanto;
  protected fraseAdelanto(p: PedidoGuardado): string {
    return montosEnteros(p.sumado && !p.completo ? this.contenido.t('adelanto_sumar') : this.condiciones.frase(cuentaDe(p).total + this.extra(p), this.costo(p)));
  }
  /** No hay nada que pagar antes. */
  protected soloAlRecibir(p: PedidoGuardado): boolean { return p.alRecibir && !conEncargo(p); }
  /** Lo que paga en la puerta, con el envío: «S/ 194 (envío gratis)» o «aprox. S/ 74 a S/ 79 (con envío)». Si se sumó a otro pedido, por el pedido entero. */
  protected enLaPuerta(p: PedidoGuardado): string {
    const c = cuentaDe(p), b = (c.encargo ? c.belleza : c.total) + this.extra(p);
    return p.envioGratis ? `${soles(b)} (envío gratis)` : `${this.envio.aprox(this.costo(p))}${this.envio.sumadoA(b, this.costo(p))} (con envío)`;
  }

  /** Los perfumes por encargo tienen su propio plazo. */
  protected llega(p: PedidoGuardado): string {
    if (conEncargo(p)) return '';
    const d = p.entrega.tipo === 'SHALOM' ? PROVINCIA : p.entrega.destino || 'Lima', recibir = this.soloAlRecibir(p), f = this.envio.fechas(d, recibir, recibir ? 'fecha_lista' : this.adelanto(p) ? 'fecha_adelanto' : 'fecha_paga');
    return f ? `${f.si} ${f.cuando}. ${f.nota}` : this.envio.llega(d, recibir);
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
