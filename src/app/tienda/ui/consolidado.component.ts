import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';
import { BotonComponent } from './boton.component';
import { HojaDirective } from './hoja.directive';
import { ZonaPerfumesService } from './zona-perfumes.service';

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

/**
 * Aviso del pedido abierto, solo en páginas de perfumes (una vez por sesión y por plazo; lo decide ConsolidadoStateService).
 * Botones, Escape, tocar afuera o irse de la página: cualquier cierre se recuerda.
 */
@Component({
  selector: 'n-aviso-consolidado',
  imports: [BotonComponent, HojaDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (zona.dentro() && cs.modalVisible() && cs.state(); as s) {
      <dialog [nHoja]="true" (cerrada)="cs.closeModal()" aria-labelledby="n-consolidado">
        @if (cs.imageUrl(); as img) { <img [src]="img" alt="" (error)="$any($event.target).remove()"> }
        <div class="cuerpo">
          <h2 id="n-consolidado" class="n-t2">El pedido de perfumes cierra en</h2>
          @if (s.title || s.extended) { <p class="n-chico">{{ s.title }}{{ s.title && s.extended ? '. ' : '' }}{{ s.extended ? 'Ampliamos el plazo.' : '' }}</p> }
          @let p = partes();
          <div class="reloj" role="timer" aria-live="off">
            <span><b class="n-cifra">{{ p.d }}</b>días</span><span><b class="n-cifra">{{ p.h }}</b>horas</span><span><b class="n-cifra">{{ p.m }}</b>min</span><span><b class="n-cifra">{{ p.s }}</b>seg</span>
          </div>
          @if (s.description) { <p class="n-cuerpo">{{ s.description }}</p> }
          <a nBoton ancho routerLink="/catalogo" [queryParams]="{ tipo: 'perfume' }" (click)="cs.closeModal()">Hacer mi pedido</a>
          <button type="button" class="n-enlace" (click)="cs.closeModal()">Seguir viendo</button>
        </div>
      </dialog>
    }
  `,
  styles: `
    dialog { margin: auto; padding: 0; border: 0; width: min(440px, calc(100vw - 32px)); max-height: 92dvh; background: #fff; color: var(--n-tinta); }
    dialog[open] { animation: abre var(--n-largo) var(--n-pliegue); transform-origin: 50% 0; }
    @keyframes abre { from { transform: perspective(1100px) rotateX(-60deg); opacity: 0; } }
    dialog::backdrop { background: #303024b8; }
    img { width: 100%; max-height: 220px; object-fit: cover; }
    .cuerpo { padding: 28px 24px 14px; } h2 { margin-bottom: 12px; } p { margin-bottom: 14px; }
    .reloj { display: grid; grid-template-columns: repeat(4, 1fr); border: 2px solid var(--n-tinta); margin-bottom: 18px; }
    .reloj span { display: grid; gap: 6px; padding: 14px 6px 10px; text-align: center; font-size: var(--n-t-minimo); } .reloj span + span { border-left: 1px solid var(--n-linea); }
    .reloj b { font-size: 2.2rem; } .n-enlace { display: flex; margin: 8px auto 0; cursor: pointer; font: inherit; }
  `,
})
export class AvisoConsolidadoComponent {
  protected readonly cs = inject(ConsolidadoStateService);
  protected readonly zona = inject(ZonaPerfumesService);
  protected readonly partes = computed(() => partesDe(this.cs.remainingMs() ?? 0));
  constructor() {
    let visto = false;
    effect(() => {
      const a = this.zona.dentro() && this.cs.modalVisible();
      if (visto && !this.zona.dentro() && this.cs.modalVisible()) untracked(() => this.cs.closeModal());
      visto = a;
    });
  }
}
