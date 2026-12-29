import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CajaService } from '../../../nucleo/caja.service';
import { soles } from '../../../nucleo/texto';
import { AvisosService } from '../../../ui/avisos.component';
import { BotonComponent } from '../../../ui/boton.component';
import { BarraCompraComponent } from '../../../ui/flotantes.component';
import { PlantaCajaComponent } from '../../../ui/planta-caja.component';

/** En celular, la caja va debajo del estante: cada + llena un espacio a la vista, con cuánto falta y cuánto suma. */
@Component({
  selector: 'n-bandeja-caja',
  imports: [BarraCompraComponent, BotonComponent, PlantaCajaComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <n-barra-compra [visible]="caja.llenos() > 0">
      <n-planta [tamano]="caja.tamano()" [espacios]="caja.espacios()" [style.width.px]="caja.tamano() === 6 ? 60 : 92" aria-hidden="true" />
      <p aria-live="polite"><b>{{ falta() }}</b><span>{{ soles(caja.total()) }} hasta ahora</span>@if (corta(); as c) { <span>{{ c }}</span> }</p>
      <a nBoton routerLink="/arma-tu-caja" [estrella]="caja.completa()">{{ caja.completa() ? 'Pedir' : 'Ver caja' }}</a>
    </n-barra-compra>
  `,
  styles: `
    n-planta { flex: none; } p { flex: 1; min-width: 0; line-height: 1.25; font-size: var(--n-t-chico); }
    span { display: block; } b { display: block; font-weight: 660; } a { min-height: 48px; padding-inline: 20px; font-size: 1rem; }
  `,
})
export class BandejaCajaComponent {
  protected readonly caja = inject(CajaService);
  protected readonly soles = soles;
  /** Cuánto baja al completar 12, o cuánto ya se ahorra (misma regla que en el pedido). */
  protected readonly corta = computed(() => this.caja.frasePrecio(this.caja.activa(), true));
  private avisos = inject(AvisosService);

  constructor() {
    let antes = this.caja.llenos();
    // Donde se ve la bandeja, ella ya cuenta lo que pasó: el aviso de «Agregado» sobra y taparía productos.
    effect(() => {
      const ahora = this.caja.llenos();
      if (ahora > antes && typeof matchMedia === 'function' && matchMedia('(max-width: 980px)').matches) this.avisos.cerrar();
      antes = ahora;
    });
  }
  protected readonly falta = computed(() => {
    const n = this.caja.faltan();
    return n === 0 ? 'Tu caja está completa' : n === 1 ? 'Te falta 1' : `Te faltan ${n}`;
  });
}
