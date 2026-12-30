import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, booleanAttribute, computed, inject, input, viewChild } from '@angular/core';
import { VistaProducto } from '../nucleo/modelos';
import { BolsaService } from '../nucleo/bolsa.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { montosEnteros, soles } from '../nucleo/texto';
import { trackContact } from '../../shared/whatsapp.util';
import { AvisosService } from './avisos.component';
import { BotonComponent } from './boton.component';
import { CantidadComponent } from './cantidad.component';
import { despejar } from './despejar';

/**
 * El botón de compra de un producto, igual en toda la tienda: «Agregar» y, en el mismo lugar, «− 1 +» cuando ya está en
 * la bolsa. Sin precio confirmado, «Consultar» por WhatsApp; con el encargo cerrado, lo dice y no se puede tocar.
 * Llena el ancho de su contenedor.
 *   <n-comprar [producto]="v" />
 *   <n-comprar [producto]="v" grande />
 *   <n-comprar [producto]="v" discreto />   dentro de la bolsa: borde en vez de fondo, y sin el aviso «Ver bolsa»
 */
@Component({
  selector: 'n-comprar',
  imports: [BotonComponent, CantidadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = producto();
    @if (v.accion.tipo === 'consultar') {
      <a nBoton ancho [chico]="!grande()" [href]="bolsa.enlaceConsulta(v)" target="_blank" rel="noopener" [attr.aria-label]="'Consultar por WhatsApp el precio de ' + v.nombreCorto" (click)="consultar()">{{ t('consultar', 'Consultar') }}</a>
    } @else if (dentro()) {
      <n-cantidad ancho [alto]="grande()" [valor]="dentro()" [minimo]="0" [nombre]="v.nombreCorto" (cambio)="cambiar($event)" />
    } @else {
      <button [nBoton]="discreto() ? 'linea' : 'tinta'" ancho type="button" [chico]="!grande()" [disabled]="!v.accion.habilitada" [attr.aria-label]="v.accion.texto + ': ' + v.nombreCorto" (click)="agregar()">{{ v.accion.tipo === 'agregar-stock' ? t('agregar', 'Agregar') : v.accion.texto }}</button>
    }
  `,
  styles: `:host { display: block; }`,
})
export class ComprarComponent {
  readonly producto = input.required<VistaProducto>();
  /** 52 px de alto, para la ficha. */
  readonly grande = input(false, { transform: booleanAttribute });
  readonly discreto = input(false, { transform: booleanAttribute });
  protected readonly bolsa = inject(BolsaService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private condiciones = inject(CondicionesService);
  private destino = inject(EnvioService);
  private injector = inject(Injector);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private contador = viewChild(CantidadComponent);
  protected readonly dentro = computed(() => this.bolsa.cantidadDe(this.producto()));

  protected t(clave: string, respaldo: string, valores?: Record<string, string>) { return montosEnteros(this.contenido.t(clave, respaldo, valores)); }
  protected agregar() {
    const r = this.bolsa.agregar(this.producto());
    if (!r.ok || !this.discreto()) this.avisos.mostrar({ ...r, mensaje: r.mensaje + (r.ok ? this.envio() : '') }, { texto: 'Ver bolsa', ruta: '/cart' });
    if (r.ok) this.tras(() => this.contador()?.enfocar());
    despejar(this.el);
  }
  /** En belleza, con destino: cuánto falta para el envío gratis o que ya lo es. */
  private envio() {
    const c = this.condiciones, v = { destino: this.destino.destino(), falta: soles(c.faltan()) };
    return !this.producto().belleza ? '' : c.gratis() ? ` ${this.t('envio_gratis', '', v)}` : c.faltan() ? ` ${this.t('envio_gratis_falta', '', v)}` : '';
  }
  protected cambiar(d: 1 | -1) {
    const r = this.bolsa.cambiar(this.producto(), d);
    if (!r.ok) this.avisos.mostrar(r);
    if (!this.dentro()) this.tras(() => this.el.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }));
  }
  protected consultar() { trackContact({ content_name: `Consultar precio: ${this.producto().nombreCorto}` }); }
  private tras(hacer: () => void) { afterNextRender(hacer, { injector: this.injector }); }
}
