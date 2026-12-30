import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, output, signal } from '@angular/core';
import { DISTRITOS_LIMA } from '../../../data/distritos-lima';
import { ContenidoService } from '../../nucleo/contenido.service';
import { EnvioService } from '../../nucleo/envio.service';
import { PedidoStore } from '../../nucleo/pedido.store';
import { montosEnteros, soles } from '../../nucleo/texto';
import { BotonComponent, SiAlgoComponent, SinCobroComponent, VendeComponent } from '../../ui';
import { AgenciaShalomComponent } from './agencia-shalom.component';

/** Segundo paso, para belleza y perfumes: nombre, celular y entrega. El estado vive en PedidoStore, que da la página. */
@Component({
  selector: 'n-datos-pedido',
  imports: [AgenciaShalomComponent, BotonComponent, SiAlgoComponent, SinCobroComponent, VendeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datos-pedido.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './datos-pedido.component.css'],
})
export class DatosPedidoComponent {
  protected readonly s = inject(PedidoStore);
  private contenido = inject(ContenidoService);
  private host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly soles = soles;
  protected readonly entero = montosEnteros;
  protected readonly distritos = DISTRITOS_LIMA;
  protected readonly envio = inject(EnvioService);
  protected readonly datos = computed(() => this.contenido.seccion('bolsa', 'datos'));
  protected readonly cierre = computed(() => this.contenido.seccion('bolsa', 'cierre').textos);
  protected readonly tp = computed(() => this.contenido.seccion('bolsa', 'perfumes').textos);
  protected readonly titulos = { belleza: computed(() => this.contenido.seccion('bolsa', 'belleza').titulo), perfumes: computed(() => this.contenido.seccion('bolsa', 'perfumes').titulo) };
  /** Lo que se registra ahora: si los perfumes tienen que esperar, solo la belleza. */
  protected readonly ahora = this.s.ahora;

  protected readonly dos = computed(() => this.ahora().belleza > 0 && this.ahora().perfumes > 0);
  /** Los perfumes por encargo tienen su propio plazo. */
  protected readonly dias = computed(() => (this.ahora().perfumes > 0 && !this.s.esStock() ? '' : this.envio.dias(this.envio.destino())));
  /** Venían de una compra anterior en este dispositivo. */
  protected readonly recordados = signal(!!this.s.nombre());
  /** El pedido salió por WhatsApp sin código. */
  readonly enviado = output<void>();

  /** Recibe otra persona. Si no, el nombre y el celular son los de quien compra y solo falta el DNI. */
  protected readonly otro = this.s.recibeOtro;

  protected olvidar() { this.s.olvidarDatos(); this.recordados.set(false); }
  protected yaEnvie() { this.s.terminarSinCodigo(); this.enviado.emit(); }

  protected confirmar(ev: Event) {
    ev.preventDefault();
    if (this.s.enviando()) return;
    this.s.confirmar();
    // Falta un dato: el foco va directo a ese campo.
    if (this.s.error() && !this.s.enviando()) this.host.querySelector<HTMLElement>('input:invalid, select:invalid')?.focus();
  }
}
