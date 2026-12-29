import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { SecuenciaComponent } from '../../movimiento';

/**
 * Puntos de descanso de `public/escenas/pila/`: 1, 2, 3 y 4 cajas apoyadas, y la pila completa (cuadros 1, 9, 21, 29 y 48 de PC;
 * en celular caen también en cuadros quietos). Entre uno y otro la caja nueva entra translúcida: ahí nunca se queda parada.
 */
const DESCANSOS = [0, 8 / 47, 20 / 47, 28 / 47, 1];
/** Parte del recorrido en que entra cada caja. */
const ENTRADAS = [0.14, 0.36, 0.58, 0.8];
/** Avance por segundo: unos 24 cuadros. */
const RITMO = 24 / 47;

/**
 * Cajas Nurevia que se apilan mientras el bloque cruza la pantalla (sin fijarla: la escena fijada de esta página es la de 6 a 12).
 * El scroll decide cuántas cajas hay; la caída de cada una se completa sola, aunque la persona se detenga a medio camino.
 */
@Component({
  selector: 'n-pila',
  imports: [SecuenciaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<n-secuencia nombre="pila" [p]="p()" [cuadroQuieto]="1" respaldo="escenas/caja/cerrada.webp" />`,
  styles: `:host { position: relative; display: block; }`,
})
export class PilaComponent {
  protected readonly p = signal(0);
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      let medida = 0, caida = 0, antes = 0, meta = 0;
      const caer = (ahora: number) => {
        const falta = meta - this.p();
        // Con scroll rápido se acumulan cajas: caen más deprisa para no quedarse atrás.
        const paso = RITMO * Math.max(1, Math.abs(falta) * 3.5) * Math.min(0.05, (ahora - antes) / 1000);
        antes = ahora;
        if (Math.abs(falta) <= paso) { this.p.set(meta); caida = 0; return; }
        this.p.update((p) => p + Math.sign(falta) * paso);
        caida = requestAnimationFrame(caer);
      };
      const medir = () => {
        medida = 0;
        const r = el.getBoundingClientRect();
        // Empieza cuando la primera caja ya se ve (está en la mitad baja del cuadro) y termina con la pila bajo el encabezado.
        const desde = innerHeight - r.height * 0.7, hasta = 64 - r.height * 0.14;
        const avance = (desde - r.top) / Math.max(1, desde - hasta);
        meta = DESCANSOS[ENTRADAS.filter((x) => avance >= x).length];
        if (r.bottom < 0 || r.top > innerHeight) { this.p.set(meta); return; }
        if (!caida && meta !== this.p()) { antes = performance.now(); caida = requestAnimationFrame(caer); }
      };
      const mover = () => { medida ||= requestAnimationFrame(medir); };
      addEventListener('scroll', mover, { passive: true });
      addEventListener('resize', mover, { passive: true });
      medir();
      salir.onDestroy(() => {
        removeEventListener('scroll', mover); removeEventListener('resize', mover);
        cancelAnimationFrame(medida); cancelAnimationFrame(caida);
      });
    });
  }
}
