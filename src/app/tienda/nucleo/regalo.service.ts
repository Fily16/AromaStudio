import { Injectable, computed, inject, signal } from '@angular/core';
import { ContenidoService } from './contenido.service';
import { PielService } from './piel.service';

/** «Es un regalo», marcado en la ficha, en la lista de regalos o en «Tus datos». Dura lo que dura la visita y se apaga al registrar el pedido. */
@Injectable({ providedIn: 'root' })
export class RegaloService {
  private contenido = inject(ContenidoService);
  private piel = inject(PielService);
  readonly es = signal(false);
  /** Entró a la lista para regalar. Dura lo que dura la visita. */
  readonly busca = signal(false);
  /** Está comprando para otra persona: no se le ayuda a elegir para su propia piel. Si después elige una piel, vuelve a ser para él. */
  readonly paraOtro = computed(() => this.es() || (this.busca() && !this.piel.piel()));
  /** Pasó por Perfumes: casi todos los que buscan un regalo empiezan ahí y, si no les alcanza, siguen a otra categoría. */
  readonly vioPerfumes = signal(false);
  /** Quizá compra para alguien cuya piel no conoce: primero lo que sirve a todas. (interruptor `vuelta3`) */
  readonly sinSaberPiel = computed(() => this.contenido.palanca('vuelta3') && (this.paraOtro() || (this.vioPerfumes() && !this.piel.piel())));
  /** Pidió el empaque con tarjeta. Se cobra aparte: nunca viene marcado. */
  readonly empaque = signal(false);
  readonly tarjeta = signal('');
  /** Presupuesto en la lista de regalos, con envío y empaque. null = sin tope. */
  readonly tope = signal<number | null>(null);
  /** Lo que cuesta el empaque; 0 = no se ofrece. (tienda.json → palancas.regalo y empaqueRegalo) */
  readonly precio = computed(() => (this.contenido.palanca('regalo') ? this.contenido.tienda().empaqueRegalo : 0));
  /** Lo que suma a este pedido. */
  readonly monto = computed(() => (this.es() && this.empaque() ? this.precio() : 0));
  terminar(): void { this.es.set(false); this.busca.set(false); this.vioPerfumes.set(false); this.empaque.set(false); this.tarjeta.set(''); }
}
