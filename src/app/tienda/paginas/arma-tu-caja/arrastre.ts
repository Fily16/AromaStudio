/** Arrastrar con ratón o lápiz. En pantallas táctiles no se usa: ahí deslizar mueve la repisa y tocar agrega. */
export interface Arrastre {
  src: string;
  /** Alto con el que se ve el envase mientras se lleva. */
  alto: number;
  alMover(x: number, y: number): void;
  alSoltar(x: number, y: number, rect: DOMRect): void;
  alTerminar(): void;
}

/** Empieza a seguir el puntero; solo se considera arrastre después de unos píxeles, para no estorbar al clic. */
export function seguir(ev: PointerEvent, preparar: () => Arrastre | null): void {
  if (ev.pointerType === 'touch' || ev.button !== 0) return;
  const x0 = ev.clientX, y0 = ev.clientY;
  let a: Arrastre | null = null;
  let copia: HTMLImageElement | null = null;

  const mover = (e: PointerEvent) => {
    if (!a) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return;
      a = preparar();
      if (!a) { fin(); return; }
      copia = document.createElement('img');
      copia.src = a.src; copia.alt = '';
      Object.assign(copia.style, { position: 'fixed', left: '0', top: '0', height: `${a.alto}px`, width: 'auto', maxWidth: 'none', zIndex: '240', pointerEvents: 'none', willChange: 'transform' });
      document.body.appendChild(copia);
      document.documentElement.style.cursor = 'grabbing';
    }
    e.preventDefault();
    copia!.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) rotate(${Math.max(-12, Math.min(12, e.movementX))}deg)`;
    a.alMover(e.clientX, e.clientY);
  };
  const soltar = (e: PointerEvent) => {
    if (a && copia) {
      // El clic que sigue al soltar no debe agregar ni quitar otra vez.
      const tragar = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', tragar, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', tragar, { capture: true }), 60);
      if (e.type === 'pointerup') a.alSoltar(e.clientX, e.clientY, copia.getBoundingClientRect());
    }
    fin();
  };
  const fin = () => {
    copia?.remove();
    document.documentElement.style.cursor = '';
    a?.alTerminar();
    removeEventListener('pointermove', mover);
    removeEventListener('pointerup', soltar);
    removeEventListener('pointercancel', soltar);
  };
  addEventListener('pointermove', mover);
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
}
