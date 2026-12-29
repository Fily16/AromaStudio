import { Directive, ElementRef, afterNextRender, inject, input, DestroyRef } from '@angular/core';
import { PreferenciasService } from './preferencias';

/**
 * Entrada de un bloque al llegar a la pantalla.
 *   nRevela="solapa"  se despliega desde su borde superior, como la tapa de una caja (planos, bloques)
 *   nRevela="asoma"   sube desde detrás de un borde (productos; el padre debe recortar)
 * `[turno]` escalona en ms. Lo que ya está en pantalla al cargar NO se anima, y sin JS nada se oculta.
 */
@Directive({
  selector: '[nRevela]',
  host: { '[attr.data-revela]': 'nRevela() || "solapa"', '[style.--n-turno]': 'turno() + "ms"' },
})
export class RevelaDirective {
  readonly nRevela = input<'solapa' | 'asoma' | ''>('solapa');
  readonly turno = input(0);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const pref = inject(PreferenciasService);
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      if (pref.quieto() || typeof IntersectionObserver !== 'function') return;
      if (el.getBoundingClientRect().top < innerHeight * 0.92) return;
      el.classList.add('n-espera');
      const mostrar = () => {
        el.classList.add('n-visto');
        el.classList.remove('n-espera');
        io.disconnect();
      };
      // Se observa con margen generoso: un salto rápido o un ancla nunca deja huecos vacíos.
      const io = new IntersectionObserver(
        (e) => {
          if (e.some((x) => x.isIntersecting || x.boundingClientRect.top < 0)) mostrar();
        },
        { rootMargin: '0px 0px -6% 0px' },
      );
      io.observe(el);
      el.addEventListener('focusin', mostrar, { once: true });
      salir.onDestroy(() => io.disconnect());
    });
  }
}
