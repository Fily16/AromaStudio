import { DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';

/** Animaciones de entrada (con reloj propio, no las del scroll). */
const entradas = (as: Animation[]) => as.filter((a) => a.timeline === document.timeline);

/**
 * Primera pantalla que el HTML trae ya pintada (herramientas/previas.mjs). Se llama en el constructor de la página:
 * la quita cuando la página real ya tiene listas las fotos que se ven. Devuelve si había una.
 */
export function usarPrevia(): boolean {
  const previa = document.getElementById('previa');
  if (!previa) return false;
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  inject(DestroyRef).onDestroy(() => previa.remove());
  afterNextRender(() => {
    // Lo que ya se vio entrar en la previa no vuelve a entrar en la página.
    for (const a of entradas(host.getAnimations?.({ subtree: true }) ?? [])) {
      try {
        a.finish();
      } catch {
        /* sin final: sigue igual */
      }
    }
    const fotos = [...host.querySelectorAll('img')].filter(
      (i) => i.getBoundingClientRect().top < innerHeight,
    );
    // Con conexión rápida la tienda arranca a mitad de la entrada de los envases: se deja terminar para que no salte.
    const listo = Promise.allSettled([
      ...fotos.map((i) => i.decode?.()),
      ...entradas(previa.shadowRoot?.getAnimations?.() ?? []).map((a) => a.finished),
    ]);
    const tope = new Promise((ok) => setTimeout(ok, 1500));
    void Promise.race([listo, tope]).then(() => previa.remove());
  });
  return true;
}
