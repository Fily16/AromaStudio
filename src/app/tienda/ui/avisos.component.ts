import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Resultado } from '../nucleo/modelos';

interface Aviso { texto: string; ok: boolean; enlace?: { texto: string; ruta: string } }

/** Mensajes cortos después de una acción: `avisos.mostrar(bolsa.agregar(v), { texto: 'Ver bolsa', ruta: '/cart' })`. */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  readonly actual = signal<Aviso | null>(null);
  private reloj: ReturnType<typeof setTimeout> | undefined;

  mostrar(r: Pick<Resultado, 'ok' | 'mensaje'>, enlace?: Aviso['enlace']): void {
    if (!r.mensaje) return;
    clearTimeout(this.reloj);
    this.actual.set({ texto: r.mensaje, ok: r.ok, enlace });
    this.reloj = setTimeout(() => this.cerrar(), r.ok ? 4200 : 7000);
  }
  cerrar(): void { clearTimeout(this.reloj); this.actual.set(null); }
}

@Component({
  selector: 'n-avisos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="zona" aria-live="polite" role="status">
      @if (s.actual(); as a) {
        <div class="aviso" [class.mal]="!a.ok">
          <p>{{ a.texto }}</p>
          @if (a.enlace; as e) { <a [routerLink]="e.ruta" (click)="s.cerrar()">{{ e.texto }}</a> }
          <button type="button" (click)="s.cerrar()" aria-label="Cerrar aviso"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg></button>
        </div>
      }
    </div>
  `,
  styles: `
    /* Celular: franja pegada al borde de abajo, encima de la barra de compra. Computadora: junto a la bolsa. */
    .zona { position: fixed; z-index: 260; inset: auto 0 var(--n-abajo); overflow: hidden; pointer-events: none; }
    .aviso { pointer-events: auto; display: flex; align-items: center; gap: 4px 16px; min-height: 56px; padding: 0 4px env(safe-area-inset-bottom, 0px) 16px;
      background: #fff; color: var(--n-tinta); border-top: 1px solid var(--n-tinta); font-size: var(--n-t-chico); line-height: 1.35; animation: entra var(--n-medio) var(--n-salida); }
    p { flex: 1; padding-block: 10px; } .mal p { color: var(--n-aviso); font-weight: 560; }
    a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; white-space: nowrap; color: inherit; text-decoration: underline; text-underline-offset: .25em; text-decoration-thickness: 1px; }
    button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; background: none; color: inherit; cursor: pointer; }
    svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; }
    @media (min-width: 1000px) {
      .zona { inset: calc(var(--n-encabezado-h) + 12px) var(--n-margen) auto auto; width: 400px; overflow: visible; }
      .aviso { border: 1px solid var(--n-tinta); border-radius: var(--n-radio); }
    }
    @keyframes entra { from { opacity: 0; } }
  `,
})
export class AvisosComponent { protected readonly s = inject(AvisosService); }
