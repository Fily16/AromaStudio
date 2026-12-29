import { Directive, ElementRef, inject } from '@angular/core';
import { Router, ViewTransitionInfo } from '@angular/router';

/** Para `withViewTransitions`: el panel no se anima y tampoco los cambios de filtros en la misma página. */
export function alCambiarPagina(info: ViewTransitionInfo): void {
  const url = inject(Router).currentNavigation()?.finalUrl?.toString() ?? '';
  const ruta = (s: ViewTransitionInfo['from']): string => {
    let r: typeof s | null = s;
    const partes: string[] = [];
    while (r) {
      partes.push(...r.url.map((u) => u.path));
      r = r.firstChild;
    }
    return partes.join('/');
  };
  const de = ruta(info.from);
  const a = ruta(info.to);
  if (url.startsWith('/admin') || de.startsWith('admin') || a.startsWith('admin') || de === a)
    info.transition.skipTransition();
}

/**
 * En el enlace de una tarjeta: al tocarla, su imagen viaja hasta la ficha.
 * La imagen de la tarjeta lleva `data-viaja`; la de la ficha, `style="view-transition-name: n-producto"`.
 */
@Directive({ selector: '[nViaja]', host: { '(click)': 'preparar()' } })
export class ViajaDirective {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  preparar() {
    document
      .querySelectorAll<HTMLElement>('[data-viaja]')
      .forEach((x) => (x.style.viewTransitionName = ''));
    const img =
      this.el.querySelector<HTMLElement>('[data-viaja]') ??
      this.el.closest('[data-tarjeta]')?.querySelector<HTMLElement>('[data-viaja]');
    if (img) img.style.viewTransitionName = 'n-producto';
  }
}
