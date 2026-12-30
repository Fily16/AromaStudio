/**
 * Al sumar un producto pueden aparecer abajo la barra de compra o un aviso. Si tapan lo que se acaba de tocar, la página
 * sube lo justo: si no, el producto «desaparece» y el toque siguiente cae en «Ver bolsa».
 */
export function despejar(el: HTMLElement): void {
  if (el.closest('n-barra-compra')) return;
  setTimeout(() => {
    const alto = (s: string) => (document.querySelector<HTMLElement>(s)?.offsetHeight ?? 0);
    const libre = innerHeight - alto('n-barra-compra[data-visible]') - (innerWidth < 1000 ? alto('n-avisos .zona') : 0);
    const r = el.getBoundingClientRect(), falta = r.bottom + 12 - libre;
    if (!r.height || falta <= 0 || r.top > innerHeight) return;
    scrollBy({ top: falta, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, 60);
}
