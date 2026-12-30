import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { CondicionesService } from '../../nucleo/condiciones.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { EnvioService } from '../../nucleo/envio.service';
import { datosRecordados } from '../../nucleo/pedido-guardado';
import { PedidoStore } from '../../nucleo/pedido.store';
import { RegaloService } from '../../nucleo/regalo.service';
import { montosEnteros, rellenar, soles } from '../../nucleo/texto';
import { BarraCompraComponent, BotonComponent, DestinoComponent, EntregadosComponent, MediosPagoComponent, RegaloComponent, SiAlgoComponent, VendeComponent } from '../../ui';
import { aLaVista } from '../a-la-vista';
import { AgenciaShalomComponent } from './agencia-shalom.component';

/** Segundo paso, para belleza y perfumes: nombre, celular y entrega. El estado vive en PedidoStore, que da la página. */
@Component({
  selector: 'n-datos-pedido',
  imports: [NgTemplateOutlet, AgenciaShalomComponent, BarraCompraComponent, BotonComponent, DestinoComponent, EntregadosComponent, MediosPagoComponent, RegaloComponent, SiAlgoComponent, VendeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datos-pedido.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './datos-pedido.component.css'],
})
export class DatosPedidoComponent {
  protected readonly s = inject(PedidoStore);
  private contenido = inject(ContenidoService);
  private host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly soles = soles;
  protected readonly envio = inject(EnvioService);
  private condiciones = inject(CondicionesService);
  private regalo = inject(RegaloService);
  protected readonly datos = computed(() => this.contenido.seccion('bolsa', 'datos'));
  protected readonly cierre = computed(() => this.contenido.seccion('bolsa', 'cierre').textos);
  protected readonly tp = computed(() => this.contenido.seccion('bolsa', 'perfumes').textos);
  protected readonly titulos = { belleza: computed(() => this.contenido.seccion('bolsa', 'belleza').titulo), perfumes: computed(() => this.contenido.seccion('bolsa', 'perfumes').titulo) };
  /** Lo que se registra ahora: si los perfumes tienen que esperar, solo la belleza. */
  protected readonly ahora = this.s.ahora;

  protected readonly dos = computed(() => this.ahora().belleza > 0 && this.ahora().perfumes > 0);
  /** Belleza al recibir y perfumes por encargo antes. */
  protected readonly mixto = computed(() => this.s.quePaga() === 'mixto');
  /** Los perfumes por encargo tienen su propio plazo. */
  protected readonly dias = computed(() => (this.ahora().perfumes > 0 && !this.s.esStock() ? '' : this.envio.dias(this.envio.destino())));
  protected readonly fechas = computed(() => (this.dias() ? this.envio.fechas(this.envio.destino(), this.s.pagaAlRecibir()) : null));
  /** Una línea bajo el destino: sin elegir, cuánto cuesta; después, cómo llega y si hace falta DNI. */
  protected readonly nota = computed(() => {
    const t = this.datos().textos, e = this.s.entrega();
    return montosEnteros(e === 'SHALOM' ? t['provincia_nota'] : e ? t['lima_nota'] : this.contenido.t(this.ahora().belleza ? 'envio_belleza' : 'envio'));
  });
  /** A provincia, antes de decir que se paga antes. */
  protected readonly garantia = computed(() => `${this.contenido.t('sello_mal_provincia')}.`);
  /** Cuánto, cómo se paga y la garantía van arriba del nombre, y el DNI se pide después por WhatsApp. (tienda.json → palancas.sinSalir) */
  protected readonly sinSalir = computed(() => this.contenido.palanca('sinSalir'));
  protected readonly simple = computed(() => this.contenido.palanca('destinoSimple'));
  protected readonly cuanto = computed(() => (!this.s.sumarAPedido() && !this.s.envioGratis() && this.envio.sumadoA(this.total())) || soles(this.total()));
  /** A provincia, todo en stock: el envío al pedir y el resto cuando llega. */
  protected readonly adelanto = this.s.conAdelanto;
  /** Lo que se registra ahora, con el empaque de regalo si lo pidió. Sin envío. */
  protected readonly total = computed(() => this.ahora().total + this.s.empaque());
  protected readonly partes = computed(() => this.condiciones.partes(this.total()));
  /** Si se suma a otro pedido, los montos exactos salen al confirmar. */
  protected readonly frase = computed(() => montosEnteros(this.s.sumarAPedido() ? this.contenido.t('adelanto_sumar') : this.condiciones.frase(this.total())));
  protected readonly cobro = computed(() => montosEnteros(this.conPartes(this.s.sumarAPedido() ? 'cobro_adelanto_sumar' : 'cobro_adelanto')));
  protected readonly barraAdelanto = computed(() => montosEnteros(this.conPartes('barra_adelanto')));
  private conPartes(k: string) { const { envio, resto } = this.partes(); return rellenar(this.datos().textos[k], { envio, resto }); }
  protected contenidoT(k: string) { return this.contenido.t(k); }
  /** El empaque también se ofrece a provincia. */
  protected readonly conEmpaque = computed(() => !!this.regalo.precio());
  protected readonly empaque = computed(() => this.contenido.t('regalo_empaque'));
  /** Con qué se paga por adelantado. */
  protected readonly medios = computed(() => this.contenido.t('pago'));
  /** Pedido mixto: lo que se paga en la puerta, con el envío. */
  protected readonly alRecibir = computed(() => { const b = this.ahora().belleza + this.s.empaque(); return (!this.s.envioGratis() && this.envio.sumadoA(b)) || soles(b); });
  /** Venían de una compra anterior en este dispositivo. */
  protected readonly recordados = signal(!!datosRecordados()?.nombre);
  /** El pedido salió por WhatsApp sin código. */
  readonly enviado = output<void>();

  /** Recibe otra persona. Si no, el nombre y el celular son los de quien compra y solo falta el DNI. */
  protected readonly otro = this.s.recibeOtro;

  /** Celular: «Confirmar pedido» siempre a la vista. La barra sale si el botón de la página no se ve, y se quita con el teclado abierto. */
  private readonly principal = viewChild<string, ElementRef<HTMLElement>>('principal', { read: ElementRef });
  private readonly principalALaVista = aLaVista(this.principal);
  private readonly teclado = signal(false);
  protected readonly barra = computed(() => !!this.principal() && !this.principalALaVista() && !this.s.sinRegistro() && !this.teclado());

  constructor() {
    const vv = globalThis.visualViewport;
    if (!vv) return;
    let alto = vv.height, ancho = vv.width;
    const mirar = () => {
      if (vv.width !== ancho) { ancho = vv.width; alto = vv.height; } // giró el teléfono
      alto = Math.max(alto, vv.height);
      this.teclado.set(alto - vv.height > 140);
    };
    vv.addEventListener('resize', mirar);
    inject(DestroyRef).onDestroy(() => vv.removeEventListener('resize', mirar));
  }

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
