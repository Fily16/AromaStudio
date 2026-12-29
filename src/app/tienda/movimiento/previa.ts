/**
 * Relevo de la primera pantalla que viene pintada en el HTML (herramientas/previas.mjs) por la página real.
 * Se llama cuando la página ya está dibujada, oculta debajo: espera las fotos que se ven, para que el cambio no se note.
 */
export async function quitarPrevia(doc: Document): Promise<void> {
  const previa = doc.getElementById('previa') as (HTMLElement & { toque?: [string, number] }) | null;
  const raiz = doc.querySelector('app-root');
  const w = doc.defaultView;
  if (!previa || !raiz || !w) return;
  const aLaVista = (x: Element) => {
    const r = x.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < w.innerHeight && r.right > 0 && r.left < w.innerWidth;
  };
  // Si lo pintado solo dice «cargando» (perfumes), la página real ya muestra más: no se espera a sus fotos.
  const cargando = [...previa.querySelectorAll('.n-hueso')].some(aLaVista);
  const fotos = cargando ? [] : [...raiz.querySelectorAll('img')].filter(aLaVista);
  await Promise.race([
    Promise.all(fotos.map((i) => i.decode().catch(() => undefined))),
    new Promise((listo) => w.setTimeout(listo, 1500)),
  ]);
  const toque = previa.toque;
  // Las filas que se corren con el dedo (categorías, fotos) quedan donde la persona las dejó.
  const corridas = [...previa.querySelectorAll<HTMLElement>('*')].filter((x) => x.scrollLeft > 0);
  for (const x of corridas) {
    const mismas = (en: ParentNode) => [...en.querySelectorAll<HTMLElement>(`${x.tagName}[class="${x.className}"]`)];
    const real = mismas(raiz)[mismas(previa).indexOf(x)];
    if (real) real.scrollLeft = x.scrollLeft;
  }
  previa.remove();
  // Lo que se tocó antes de tiempo se cumple ahora.
  if (toque) {
    const el = raiz.querySelectorAll<HTMLElement>(toque[0])[toque[1]];
    el?.focus({ preventScroll: true });
    el?.click();
  }
}
