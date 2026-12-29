/** Movimiento de un envase entre dos lugares de la pantalla. Solo transform y opacity (Web Animations). */

export interface Rect { left: number; top: number; width: number; height: number }

const quieto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Puntos del arco: sube, avanza y cae dentro. Pura, para poder probarla. */
export function arco(desde: Rect, hasta: Rect, altura: number, pasos = 14): { x: number; y: number; escala: number; giro: number }[] {
  const x0 = desde.left + desde.width / 2, y0 = desde.top + desde.height / 2;
  const x1 = hasta.left + hasta.width / 2, y1 = hasta.top + hasta.height / 2;
  const final = hasta.height / Math.max(1, desde.height);
  const giro = Math.max(-16, Math.min(16, (x1 - x0) / 26));
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const t = i / pasos;
    const bulto = 4 * t * (1 - t);
    return {
      x: (x1 - x0) * t,
      y: (y1 - y0) * t - altura * bulto,
      // Se acerca a la persona a mitad de camino y baja a su tamaño.
      escala: (1 + (final - 1) * t) * (1 + 0.22 * bulto),
      giro: giro * bulto,
    };
  });
}

/** Vuela una copia de la imagen y termina cuando aterriza. Nunca falla ni bloquea: si no se puede, resuelve al instante. */
export async function volar(src: string, desde: Rect, hasta: Rect, ms = 560): Promise<void> {
  if (!src || quieto() || !desde.width || !hasta.width || typeof document === 'undefined' || document.hidden) return;
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  Object.assign(img.style, {
    position: 'fixed', zIndex: '240', left: `${desde.left}px`, top: `${desde.top}px`, width: `${desde.width}px`, height: `${desde.height}px`,
    maxWidth: 'none', objectFit: 'contain', pointerEvents: 'none', willChange: 'transform',
  });
  document.body.appendChild(img);
  try {
    if (typeof img.animate !== 'function') return;
    const lejos = Math.hypot(hasta.left - desde.left, hasta.top - desde.top);
    const cuadros = arco(desde, hasta, Math.min(170, 40 + lejos * 0.18))
      .map((p) => ({ transform: `translate(${p.x}px, ${p.y}px) rotate(${p.giro}deg) scale(${p.escala})` }));
    const a = img.animate(cuadros, { duration: ms, easing: 'cubic-bezier(.35,.05,.45,1)', fill: 'forwards' });
    // Si la pestaña se duerme a mitad de vuelo, igual termina.
    await Promise.race([a.finished, new Promise((r) => setTimeout(r, ms + 400))]);
  } catch { /* animación cancelada: el estado final ya está en la caja */ } finally { img.remove(); }
}

/** El rectángulo que de verdad ocupa la imagen dentro de su caja con object-fit: contain. */
export function rectVisible(img: HTMLImageElement, apoyoAbajo = false): Rect {
  const r = img.getBoundingClientRect();
  if (!img.naturalWidth || !r.width || !r.height) return r;
  const e = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
  const width = img.naturalWidth * e, height = img.naturalHeight * e;
  return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) * (apoyoAbajo ? 1 : 0.5), width, height };
}

/** Golpecito de respuesta en un elemento (la caja al recibir, un botón al rechazar). */
export function golpe(el: Element | null | undefined, cuadros: Keyframe[], ms: number): void {
  if (!el || quieto() || typeof el.animate !== 'function') return;
  el.animate(cuadros, { duration: ms, easing: 'cubic-bezier(.2,.75,.2,1)' });
}
