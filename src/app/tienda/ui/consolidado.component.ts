import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AvisosPerfumesService } from '../nucleo/avisos-perfumes.service';
import { ImagenComponent } from './imagen.component';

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

/** Cierre o apertura del pedido de perfumes, con su plazo real. SOLO va en páginas de perfumes. Sin fecha no ocupa espacio. */
@Component({
  selector: 'n-aviso-consolidado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (avisos.consolidado(); as c) {
      <div role="region" aria-label="Pedido de perfumes por encargo">
        <p><b>{{ c.titulo }}</b> <time role="timer" aria-live="off">{{ plazo() }}</time></p>
        @if (c.descripcion) { <p class="n-chico">{{ c.descripcion }}</p> }
      </div>
    }
  `,
  styles: `
    div { display: flex; flex-wrap: wrap; gap: 2px 24px; align-items: baseline; padding: 14px 16px; background: var(--n-papel); border-radius: var(--n-radio); }
    b { font-weight: 600; } time { font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
  `,
})
export class AvisoConsolidadoComponent {
  protected readonly avisos = inject(AvisosPerfumesService);
  protected readonly plazo = computed(() => plazoCorto(this.avisos.consolidado()?.faltaMs ?? 0));
  constructor() { this.avisos.cargar(); }
}

/** Packs con stock y promociones del panel, como bloque. SOLO va en páginas de perfumes. Sin datos no ocupa espacio. */
@Component({
  selector: 'n-promociones-perfumes',
  imports: [ImagenComponent, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (avisos.promociones().length) {
      <section class="n-bloque" aria-labelledby="t-promos">
        <div class="n-titulo"><h2 class="n-t2" id="t-promos">Promociones de perfumes</h2></div>
        <ul class="n-marco">
          @for (p of avisos.promociones(); track p.clave) {
            <li>
              @if (p.enlace.externo; as u) { <a [href]="u" target="_blank" rel="noopener"><ng-container [ngTemplateOutlet]="cuerpo" [ngTemplateOutletContext]="{ $implicit: p }" /></a> }
              @else { <a [routerLink]="p.enlace.ruta" [queryParams]="p.enlace.parametros"><ng-container [ngTemplateOutlet]="cuerpo" [ngTemplateOutletContext]="{ $implicit: p }" /></a> }
            </li>
          }
        </ul>
      </section>
    }
    <ng-template #cuerpo let-p>
      @if (p.banner) { <img [src]="p.banner" [alt]="p.titulo" loading="lazy"> }
      @else if (p.fotos.length) { <span class="fotos">@for (f of p.fotos; track $index) { <span><n-imagen [imagen]="f" alt="" apoyo="50% 100%" /></span> }</span> }
      <b>{{ p.titulo }}</b>@if (p.detalle) { <span class="n-chico">{{ p.detalle }}</span> }<span class="ver">{{ p.accion }}</span>
    </ng-template>
  `,
  styles: `
    ul { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 28px var(--n-hueco); }
    a { display: grid; gap: 3px; color: inherit; text-decoration: none; }
    img { width: 100%; aspect-ratio: 5 / 4; object-fit: contain; background: var(--n-foto); border-radius: var(--n-radio); margin-bottom: 10px; }
    .fotos { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; aspect-ratio: 5 / 4; background: var(--n-foto); border-radius: var(--n-radio); padding: 24px 12px 18px; margin-bottom: 10px; }
    .fotos > span { min-width: 0; min-height: 0; } .fotos n-imagen { height: 100%; mix-blend-mode: multiply; }
    b { font-weight: 600; } .ver { text-decoration: underline; text-underline-offset: .25em; text-decoration-thickness: 1px; font-size: var(--n-t-chico); margin-top: 4px; }
  `,
})
export class PromocionesPerfumesComponent {
  protected readonly avisos = inject(AvisosPerfumesService);
  constructor() { this.avisos.cargar(); }
}
