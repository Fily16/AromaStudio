import { Injectable, computed, inject, signal } from '@angular/core';
import { DISTRITOS_LIMA, distritoEscrito } from '../../data/distritos-lima';
import { CartService } from '../../services/cart.service';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { ContenidoService } from './contenido.service';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { CostoEnvio, CostosEnvioService } from './costos-envio';
import { fechasCortas, fechasEnFrase, fechasMinimas, hoyEnLima, llegadaEntre } from './fechas';
import { soles } from './texto';

export type { CostoEnvio } from './costos-envio';

const CLAVE = 'nurevia_destino_v1';
export const PROVINCIA = 'provincia';

/**
 * A dónde va el pedido y cuánto cuesta enviarlo. Se pregunta una sola vez (ficha, bolsa o «Tus datos») y se
 * recuerda en este navegador. Con `precioFijo` en envios.json el
 * monto es ese; sin él es un rango aproximado y el exacto se confirma por WhatsApp antes de pagar.
 */
@Injectable({ providedIn: 'root' })
export class EnvioService {
  private readonly costos = inject(CostosEnvioService).costos;
  private belleza = inject(BolsaBellezaService);
  private cart = inject(CartService);
  private contenido = inject(ContenidoService);
  private readonly elegido = signal('');
  /** Un distrito de la lista, `PROVINCIA`, o '' si no se sabe. */
  readonly destino = this.elegido.asReadonly();
  /** Dijo que es para Lima o Callao y le falta el distrito. (interruptor `destinoSimple`) */
  private readonly enLima = signal(false);
  readonly zona = computed(() => (this.aProvincia() ? 'provincia' : this.destino() || this.enLima() ? 'lima' : ''));
  readonly aProvincia = computed(() => this.destino() === PROVINCIA);
  /** null = sin destino, o un distrito del que no hay dato. */
  readonly costo = computed(() => this.costoDe(this.destino()));
  /** Lo que lleva la bolsa, perfumes incluidos: a provincia, el precio fijo vale hasta cierta cantidad. */
  private readonly unidades = computed(() => this.belleza.unidades() + this.cart.cartItems().reduce((s, i) => s + i.quantity, 0) + this.cart.promoItems().reduce((s, p) => s + p.quantity * Math.max(1, p.promo.items.length), 0));
  /** Hasta cuántas unidades vale el precio fijo de provincia; 0 = no hay precio fijo. */
  readonly hastaUnidades = computed(() => (this.costos().fijo ? this.costos().hastaUnidades : 0));
  /** «aprox. », delante del monto; '' si se sabe el precio. */
  aprox(c = this.costo()): string { return c && !c.clase ? 'aprox. ' : ''; }
  /** «S/ 15», «desde S/ 20», «S/ 10 a S/ 15» o ''. */
  readonly rango = computed(() => this.sumadoA(0));
  /** En ese destino la belleza se paga al recibir: distritos de Lima y Callao con tarifa. */
  alRecibir(destino: string): boolean { return destino !== PROVINCIA && this.costos().pagoAlRecibir && !!this.costoDe(destino); }
  /** A provincia: el envío al pedir y el resto cuando llega a la agencia. (tienda.json → palancas) */
  readonly adelanto = computed(() => this.contenido.palanca('provinciaAdelanto') && !!this.costos().provincia);
  /** «1 a 2 días», contados desde que se confirma el pago; '' si envios.json no lo dice. No vale para perfumes por encargo. */
  dias(destino: string): string { return !destino ? '' : this.costos().plazo[destino === PROVINCIA ? 'provincia' : 'lima']; }
  private readonly hoy = signal(hoyEnLima());
  private entre(destino: string) { return destino && this.contenido.palanca('fechaLlegada') ? llegadaEntre(this.dias(destino), this.hoy()) : null; }
  /**
   * «Si pagas hoy, llega» · «entre el sáb 2 y el mié 6 de enero». Cuenta desde lo mismo que `dias`: el pago o, si se paga al
   * recibir, la confirmación. null sin destino o sin el interruptor `fechaLlegada`. No vale para perfumes por encargo.
   */
  fechas(destino: string, alRecibir = this.alRecibir(destino), clave = alRecibir ? 'fecha_confirma' : destino === PROVINCIA && this.adelanto() ? 'fecha_adelanto' : 'fecha_paga'): { si: string; cuando: string; nota: string } | null {
    const e = this.entre(destino);
    return e && { si: this.contenido.t(clave), cuando: fechasEnFrase(e), nota: this.contenido.t('fecha_nota') };
  }
  /** «sáb 2 ene al mié 6 ene», para la franja; '' sin el interruptor. */
  fechasCortas(destino: string): string { const e = this.entre(destino); return e ? fechasCortas(e) : ''; }
  /** «entre el jue 31 y el sáb 2», cuando todavía no hay destino; '' sin el interruptor. */
  fechaLima(): string { const e = this.entre('Lima'); return e ? fechasEnFrase(e, false) : ''; }
  /** «jue 31 a sáb 2», para la línea de una lista; '' sin el interruptor. */
  fechasMinimas(destino: string): string { const e = this.entre(destino); return e ? fechasMinimas(e) : ''; }
  /** Lo mismo en una frase; sin destino, los dos plazos. `alRecibir`: no hay pago previo desde el cual contar. */
  llega(destino: string, alRecibir = false): string {
    const { lima, provincia: lejos } = this.costos().plazo, d = this.dias(destino);
    const desde = destino === PROVINCIA && this.adelanto() ? 'desde que pagas el envío' : alRecibir ? (destino ? 'desde que lo confirmamos por WhatsApp' : 'desde que queda confirmado') : 'desde que confirmas el pago';
    const f = this.fechas(destino, alRecibir);
    if (f) return `${f.si} ${f.cuando}. ${this.contenido.t('fecha_detalle', '', { dias: d })}`;
    return d ? `Llega en ${d} ${desde}.` : !destino && lima && lejos ? `Llega en ${lima} a Lima y en ${lejos} a provincia, ${desde}.` : '';
  }

  /** Para una lista, en una línea de celular: «Lima 1 a 2 días, provincia 2 a 5.» o, con destino, su envío. */
  enLista(gratis = false): string {
    const d = this.destino(), { lima, provincia: lejos } = this.costos().plazo, dias = this.dias(d);
    if (!d && this.contenido.palanca('destinoSimple') && lima && lejos && this.cuestaDesde('lima') && this.cuestaDesde('provincia'))
      return this.contenido.t('destino_lista', '', { lima: this.cuestaDesde('lima'), dias_lima: lima, provincia: this.cuestaDesde('provincia'), dias_provincia: lejos });
    if (!d) return lima && lejos ? `Lima ${lima}, provincia ${lejos.replace(/ días?$/, '')}.` : '';
    return `${this.aProvincia() ? 'Provincia' : d}: ${[gratis ? 'envío gratis' : this.rango() && `envío ${this.aprox()}${this.rango()}`, dias].filter(Boolean).join(', ') || 'el envío se confirma por WhatsApp'}.`;
  }

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(CLAVE, () => this.leer());
    // La página puede quedar abierta de un día para otro.
    document.addEventListener('visibilitychange', () => this.hoy.set(hoyEnLima()));
  }

  aLima(): void { this.enLima.set(true); this.elegir(''); }
  /** «desde S/ 15» y «S/ 20», antes de elegir. */
  cuestaDesde(zona: 'lima' | 'provincia'): string {
    const lima = [...this.costos().distritos.values()].map((c) => c.desde), lejos = this.costoDe(PROVINCIA);
    return zona === 'provincia' ? this.aprox(lejos) + this.sumadoA(0, lejos) : lima.length ? `desde ${soles(Math.min(...lima))}` : '';
  }
  elegir(destino: string): void {
    const d = valido(destino);
    if (d) this.enLima.set(false);
    if (d === this.elegido()) return;
    this.elegido.set(d);
    guardar(CLAVE, { destino: d });
  }
  /** `unidades`: las del pedido; sin decirlo, las de la bolsa. Con precio fijo y más de las que cubre, a provincia es «desde». */
  costoDe(destino: string, unidades = this.unidades()): CostoEnvio | null {
    const { provincia: lejos, distritos, hastaUnidades } = this.costos();
    if (destino !== PROVINCIA) return distritos.get(destino) ?? null;
    return lejos?.clase && unidades > hastaUnidades ? { ...lejos, clase: 'desde' } : lejos;
  }
  /** El total con el envío: «S/ 79», «desde S/ 340» o «S/ 74 a S/ 79». '' si no se sabe. */
  sumadoA(total: number, c = this.costo()): string {
    return !c ? '' : c.clase === 'desde' ? `desde ${soles(total + c.desde)}` : c.desde === c.hasta ? soles(total + c.desde) : `${soles(total + c.desde)} a ${soles(total + c.hasta)}`;
  }

  private leer(): void {
    const d = (leerGuardado(CLAVE) as { destino?: unknown } | null)?.destino;
    this.elegido.set(typeof d === 'string' ? valido(d) : '');
  }
}

/** El distrito como va en la lista, o '' si no está. */
export function valido(destino: string): string {
  if (destino === PROVINCIA) return destino;
  const d = distritoEscrito(destino);
  return DISTRITOS_LIMA.includes(d) ? d : '';
}
