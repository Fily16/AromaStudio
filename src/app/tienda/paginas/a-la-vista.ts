import { DestroyRef, ElementRef, Signal, afterRenderEffect, inject, signal } from '@angular/core';

/** ¿Se ve ese elemento? Para sacar la barra de compra solo cuando el botón principal no está en pantalla. */
export function aLaVista(ref: Signal<ElementRef<HTMLElement> | undefined>): Signal<boolean> {
  const visible = signal(true);
  let io: IntersectionObserver | undefined;
  inject(DestroyRef).onDestroy(() => io?.disconnect());
  afterRenderEffect(() => {
    const el = ref()?.nativeElement;
    io?.disconnect();
    if (!el || typeof IntersectionObserver !== 'function') { visible.set(true); return; }
    io = new IntersectionObserver(([e]) => visible.set(e.intersectionRatio >= 0.6), { threshold: [0, 0.6] });
    io.observe(el);
  });
  return visible;
}
