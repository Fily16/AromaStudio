import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';

/** Parte un plazo en días, horas, minutos y segundos. */
export function partesDe(ms: number): { d: number; h: number; m: number; s: number } {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}
export function plazoCorto(ms: number): string {
  const p = partesDe(ms);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${p.d ? `${p.d} d ` : ''}${dos(p.h)}:${dos(p.m)}:${dos(p.s)}`;
}

/**
 * Franja del consolidado de perfumes: solo existe si hay un cierre o una apertura con fecha real.
 * Su alto es --announce-h (App pone la clase has-announce en <html>).
 */
@Component({
  selector: 'n-franja',
  host: { '[attr.role]': "cs.announcement() ? 'region' : null", '[attr.aria-label]': "cs.announcement() ? 'Pedido de perfumes' : null" },
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cs.announcement(); as modo) {
      <a routerLink="/catalogo" [queryParams]="{ tipo: 'perfume' }">
        <span class="que">{{ texto() }}</span>
        <time role="timer" aria-live="off">{{ reloj() }}</time>
      </a>
    }
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 70; }
    a { display: flex; align-items: center; justify-content: center; gap: 12px; height: var(--announce-h); padding-inline: var(--n-margen); background: var(--n-papel); color: var(--n-tinta); border-bottom: 1px solid var(--n-linea); text-decoration: none; font-size: var(--n-t-chico); }
    .que { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    time { flex: none; font-weight: 660; font-size: 1.0625rem; font-stretch: var(--n-ancho-dato); font-variant-numeric: tabular-nums; }
    a:hover .que { text-decoration: underline; text-underline-offset: .2em; }
  `,
})
export class FranjaComponent {
  protected readonly cs = inject(ConsolidadoStateService);
  protected readonly reloj = computed(() => plazoCorto((this.cs.announcement() === 'opens' ? this.cs.remainingToOpenMs() : this.cs.remainingMs()) ?? 0));
  protected readonly texto = computed(() => {
    if (this.cs.announcement() === 'opens') return 'El pedido de perfumes abre en';
    return this.cs.state()?.extended ? 'Perfumes, plazo ampliado: cierra en' : 'El pedido de perfumes cierra en';
  });
}
