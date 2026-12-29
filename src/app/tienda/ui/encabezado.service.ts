import { DestroyRef, Directive, ElementRef, Injectable, afterNextRender, effect, inject, input, signal } from '@angular/core';

export interface TemaEncabezado {
  /** Color del encabezado mientras la página está arriba; null = blanco. */
  tono: string | null;
  /** false = la página ya muestra el logo en grande (Inicio) y el encabezado lo oculta. */
  logo: boolean;
  /** true = conserva el tono aunque se haya bajado (lo usa `nCubre`). */
  sostener?: boolean;
}
const NORMAL: TemaEncabezado = { tono: null, logo: true };

@Injectable({ providedIn: 'root' })
export class EncabezadoService {
  readonly tema = signal<TemaEncabezado>(NORMAL);
  /** Página que mandó por última vez; así la que se va no borra lo que puso la nueva. */
  duena: object = NORMAL;
  poner(parcial: Partial<TemaEncabezado>): void { this.tema.update((t) => ({ ...t, ...parcial })); }
}

/**
 * En el constructor de una página: `usarEncabezado({ tono: p.tono })`.
 * Devuelve una función para cambiarlo después. Al salir vuelve a lo normal.
 */
export function usarEncabezado(inicial: Partial<TemaEncabezado>): (t: Partial<TemaEncabezado>) => void {
  const s = inject(EncabezadoService);
  const mio: TemaEncabezado = { ...NORMAL, ...inicial };
  s.duena = mio;
  s.tema.set(mio);
  // Solo limpia si nadie más lo cambió: la página nueva se crea antes de destruir la vieja.
  inject(DestroyRef).onDestroy(() => { if (s.duena === mio) s.tema.set(NORMAL); });
  return (t) => { if (s.duena === mio) s.poner(t); };
}

/**
 * El encabezado toma el color de la sección que tiene debajo. `<section [nCubre]="v.tono">`
 * Solo en planos lisos de color a todo el ancho; las secciones blancas no lo necesitan.
 */
@Directive({ selector: '[nCubre]' })
export class CubreDirective {
  readonly nCubre = input.required<string>();
  constructor() {
    const s = inject(EncabezadoService);
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const salir = inject(DestroyRef);
    let mio = '';
    let pedir = () => {};
    effect(() => { this.nCubre(); pedir(); });
    const soltar = () => { if (mio && s.tema().tono === mio) s.poner({ tono: null, sostener: false }); mio = ''; };
    afterNextRender(() => {
      let pedido = 0;
      const mirar = () => {
        pedido = 0;
        const linea = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--n-encabezado-h')) || 64;
        const r = el.getBoundingClientRect();
        const debajo = r.top <= linea + 2 && r.bottom > linea + 2;
        if (debajo) { if (mio !== this.nCubre() || s.tema().tono !== mio) { mio = this.nCubre(); s.poner({ tono: mio, sostener: true }); } }
        else soltar();
      };
      pedir = () => { pedido ||= requestAnimationFrame(mirar); };
      addEventListener('scroll', pedir, { passive: true });
      mirar();
      salir.onDestroy(() => { removeEventListener('scroll', pedir); cancelAnimationFrame(pedido); soltar(); });
    });
  }
}
