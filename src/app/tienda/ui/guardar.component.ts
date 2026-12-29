import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { VistaProducto } from '../nucleo/modelos';
import { ComparadorService, FavoritosService } from '../nucleo/favoritos.service';
import { AvisosService } from './avisos.component';

/** Guardar en favoritos (en este navegador): una cinta que se llena. */
@Component({
  selector: 'n-favorito',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [attr.aria-pressed]="puesto()" [attr.aria-label]="(conTexto() && puesto() ? 'Guardado: ' : 'Guardar ') + producto().nombreCorto" (click)="tocar($event)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" /></svg>
      @if (conTexto()) { <span>{{ puesto() ? 'Guardado' : 'Guardar' }}</span> }
    </button>
  `,
  styles: `
    button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 44px; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; font: inherit; font-size: var(--n-t-chico); }
    svg { width: 22px; height: 22px; }
    path { fill: transparent; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: miter; transition: fill var(--n-corto); }
    [aria-pressed='true'] path { fill: currentColor; }
    button:active svg { transform: translateY(2px); }
  `,
})
export class FavoritoComponent {
  readonly producto = input.required<VistaProducto>();
  readonly conTexto = input(false);
  private favoritos = inject(FavoritosService);
  private avisos = inject(AvisosService);
  protected readonly puesto = computed(() => this.favoritos.tiene(this.producto().clave));
  protected tocar(ev: Event) {
    ev.preventDefault(); ev.stopPropagation();
    const ok = this.favoritos.alternar(this.producto().clave);
    this.avisos.mostrar({ ok: true, mensaje: ok ? 'Guardado en este navegador.' : 'Quitado de tus guardados.' }, ok ? { texto: 'Ver guardados', ruta: '/favoritos' } : undefined);
  }
}

/** Poner o quitar del comparador (hasta 3 del mismo tipo). */
@Component({
  selector: 'n-comparar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [attr.aria-pressed]="puesto()" [attr.aria-label]="(conTexto() && puesto() ? 'En comparación: ' : 'Comparar ') + producto().nombreCorto" (click)="tocar($event)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="a" d="M3 5h8v14H3z" /><path class="b" d="M13 5h8v14h-8z" /></svg>
      @if (conTexto()) { <span>{{ puesto() ? 'En comparación' : 'Comparar' }}</span> }
    </button>
  `,
  styles: `
    button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 44px; min-height: 44px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; font: inherit; font-size: var(--n-t-chico); }
    svg { width: 22px; height: 22px; }
    path { fill: transparent; stroke: currentColor; stroke-width: 1.8; transition: fill var(--n-corto); }
    [aria-pressed='true'] .a { fill: currentColor; }
  `,
})
export class CompararComponent {
  readonly producto = input.required<VistaProducto>();
  readonly conTexto = input(false);
  private comparador = inject(ComparadorService);
  private avisos = inject(AvisosService);
  protected readonly puesto = computed(() => this.comparador.tiene(this.producto().clave));
  protected tocar(ev: Event) {
    ev.preventDefault(); ev.stopPropagation();
    const r = this.comparador.alternar(this.producto());
    if (!r.ok) this.avisos.mostrar(r);
  }
}
