import { DestroyRef, Directive, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { PreferenciasService } from './preferencias';
import { entre } from './matematica';

/**
 * Avance de un bloque que NO se fija, mientras cruza la pantalla: deja `--p` de 0 a 1 para usar en CSS.
 *   <section nPaso [termina]=".2">   0 cuando asoma por abajo, 1 cuando su borde superior llega al 20 % de la pantalla
 * Con movimiento reducido `--p` queda en 1 (estado final). Usar siempre `var(--p, 1)`.
 */
@Directive({ selector: '[nPaso]' })
export class PasoDirective {
  /** Altura de la pantalla (0 arriba, 1 abajo) donde el borde superior empieza y termina el recorrido. */
  readonly empieza = input(1);
  readonly termina = input(0.1);
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const quieto = inject(PreferenciasService).quieto;
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      let pedido = 0;
      let ultimo = '';
      const medir = () => {
        pedido = 0;
        const y = el.getBoundingClientRect().top / innerHeight;
        const p = quieto()
          ? '1'
          : entre((this.empieza() - y) / (this.empieza() - this.termina()), 0, 1).toFixed(4);
        if (p !== ultimo) el.style.setProperty('--p', (ultimo = p));
      };
      const pedir = () => {
        pedido ||= requestAnimationFrame(medir);
      };
      addEventListener('scroll', pedir, { passive: true });
      addEventListener('resize', pedir);
      medir();
      salir.onDestroy(() => {
        removeEventListener('scroll', pedir);
        removeEventListener('resize', pedir);
        cancelAnimationFrame(pedido);
      });
    });
  }
}
