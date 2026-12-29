import { Directive, ElementRef, effect, inject, input, output, DestroyRef } from '@angular/core';

let abiertas = 0;
const bloquear = (n: number) => {
  abiertas = Math.max(0, abiertas + n);
  document.documentElement.classList.toggle('n-hoja-abierta', abiertas > 0);
};

/**
 * Convierte un <dialog> en hoja o panel: foco encerrado, Escape y página quieta detrás.
 *   <dialog [nHoja]="abierta()" (cerrada)="abierta.set(false)">…</dialog>
 */
@Directive({
  selector: 'dialog[nHoja]',
  host: { '(cancel)': 'cancelar($event)', '(close)': 'alCerrar()', '(click)': 'fuera($event)' },
})
export class HojaDirective {
  readonly nHoja = input.required<boolean>();
  /** false = solo se cierra con sus botones (ni Escape ni toque afuera). */
  readonly descartable = input(true);
  readonly cerrada = output<void>();
  private el = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  private activa = false;

  constructor() {
    effect(() => {
      const abrir = this.nHoja();
      if (abrir && !this.activa) {
        this.activa = true;
        if (typeof this.el.showModal === 'function') this.el.showModal(); else this.el.setAttribute('open', '');
        bloquear(1);
      } else if (!abrir && this.activa) this.apagar();
    });
    inject(DestroyRef).onDestroy(() => { if (this.activa) this.apagar(); });
  }
  private apagar() {
    this.activa = false;
    bloquear(-1);
    if (typeof this.el.close === 'function') { if (this.el.open) this.el.close(); } else this.el.removeAttribute('open');
  }
  protected cancelar(ev: Event) { if (!this.descartable()) ev.preventDefault(); }
  protected alCerrar() { if (this.activa) { this.activa = false; bloquear(-1); this.cerrada.emit(); } }
  protected fuera(ev: MouseEvent) { if (this.descartable() && ev.target === this.el) this.cerrada.emit(); }
}
