import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Resultado } from '../nucleo/modelos';

interface Aviso { texto: string; ok: boolean; enlace?: { texto: string; ruta: string } }

/** Mensajes cortos después de una acción: `avisos.mostrar(bolsa.agregar(v), { texto: 'Ver mi caja', ruta: '/arma-tu-caja' })`. */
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
    <div class="zona n-oscuro" aria-live="polite" role="status">
      @if (s.actual(); as a) {
        <div class="aviso" [class.mal]="!a.ok">
          <span>{{ a.texto }}</span>
          @if (a.enlace; as e) { <a class="n-enlace" [routerLink]="e.ruta" (click)="s.cerrar()">{{ e.texto }}</a> }
          <button type="button" (click)="s.cerrar()" aria-label="Cerrar aviso"></button>
        </div>
      }
    </div>
  `,
  styles: `
    /* Franja pegada al borde de abajo, igual que «Comparar» y la barra de compra: no flota sobre los textos. */
    .zona { position: fixed; z-index: 260; left: 0; right: 0; bottom: var(--n-abajo); overflow: hidden; pointer-events: none; }
    .aviso { pointer-events: auto; display: flex; align-items: center; justify-content: center; gap: 6px 22px; background: var(--n-tinta); color: var(--n-papel); min-height: 52px;
      padding: 0 calc(var(--n-margen) - 14px) env(safe-area-inset-bottom, 0px) var(--n-margen); font-size: var(--n-t-chico); line-height: 1.3; animation: sube var(--n-medio) var(--n-salida); }
    .mal { box-shadow: inset 6px 0 0 #e8836f; }
    span { padding-block: 8px; } @media (max-width: 700px) { span { flex: 1; } }
    a { font-weight: 620; white-space: nowrap; }
    button { position: relative; flex: none; width: 44px; height: 44px; border: 0; background: none; color: inherit; cursor: pointer; }
    button::before, button::after { content: ''; position: absolute; left: 14px; right: 14px; top: 21px; height: 2px; background: currentColor; transform: rotate(45deg); }
    button::after { transform: rotate(-45deg); }
    @keyframes sube { from { transform: translateY(100%); } }
  `,
})
export class AvisosComponent { protected readonly s = inject(AvisosService); }
