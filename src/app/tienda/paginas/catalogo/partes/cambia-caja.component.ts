import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CajaService } from '../../../nucleo/caja.service';
import { TamanoCaja } from '../../../nucleo/modelos';
import { AvisosService } from '../../../ui/avisos.component';

/**
 * «Precio en caja de 6 | 12»: es el tamaño de la caja que la persona está armando.
 * Al cambiarlo, todos los precios del estante pasan a ese tamaño, así lo que se ve es lo que se paga.
 */
@Component({
  selector: 'n-cambia-caja',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" aria-label="Ver precios por unidad en caja de 6 o de 12">
      <span aria-hidden="true">{{ corto() ? 'Caja de' : 'Precio en caja de' }}</span>
      @for (t of tamanos; track t) {
        <button type="button" [attr.aria-pressed]="caja.tamano() === t" [attr.aria-label]="'Caja de ' + t" (click)="cambiar(t)">{{ t }}</button>
      }
    </div>
  `,
  styles: `
    div { display: flex; align-items: center; }
    span { font-size: var(--n-t-chico); font-weight: 560; margin-right: 10px; white-space: nowrap; }
    button { min-width: 46px; height: 44px; padding: 0 12px; border: 2px solid var(--n-tinta); background: #fff; color: var(--n-tinta); cursor: pointer;
      font: 680 1.0625rem/1 var(--n-letra); font-variant-numeric: tabular-nums; transition: background var(--n-corto), color var(--n-corto); }
    button + button { margin-left: -2px; }
    [aria-pressed='true'] { background: var(--n-tinta); color: var(--n-papel); }
    @media (hover: hover) { button:hover:not([aria-pressed='true']) { background: var(--n-papel); } }
  `,
})
export class CambiaCajaComponent {
  readonly corto = input(false);
  protected readonly tamanos: TamanoCaja[] = [6, 12];
  protected readonly caja = inject(CajaService);
  private avisos = inject(AvisosService);

  protected cambiar(t: TamanoCaja) {
    const r = this.caja.cambiarTamano(t);
    // Solo se avisa si no se pudo (hay más de 6 dentro): si salió bien, los precios ya cambiaron a la vista.
    if (!r.ok) this.avisos.mostrar(r, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
}
