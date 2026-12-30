import { Injectable, computed, inject, signal } from '@angular/core';
import { ContenidoService } from './contenido.service';

/** «Es un regalo», marcado en la ficha, en la lista de regalos o en «Tus datos». Dura lo que dura la visita y se apaga al registrar el pedido. */
@Injectable({ providedIn: 'root' })
export class RegaloService {
  private contenido = inject(ContenidoService);
  readonly es = signal(false);
  /** Pidió el empaque con tarjeta. Se cobra aparte: nunca viene marcado. */
  readonly empaque = signal(false);
  readonly tarjeta = signal('');
  /** Presupuesto en la lista de regalos, con envío y empaque. null = sin tope. */
  readonly tope = signal<number | null>(null);
  /** Lo que cuesta el empaque; 0 = no se ofrece. (tienda.json → palancas.regalo y empaqueRegalo) */
  readonly precio = computed(() => (this.contenido.palanca('regalo') ? this.contenido.tienda().empaqueRegalo : 0));
  /** Lo que suma a este pedido. */
  readonly monto = computed(() => (this.es() && this.empaque() ? this.precio() : 0));
  terminar(): void { this.es.set(false); this.empaque.set(false); this.tarjeta.set(''); }
}
