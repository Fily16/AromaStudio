import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Un solo juego de iconos de línea para lo que se promete (pago, envío, original…): portada, ficha y bolsa. */
const TRAZOS = {
  pago: 'M3 7h18v11H3zM3 10.500h18M6.500 15h4',
  agencia: 'M4 8.500 12 4l8 4.500v8L12 21l-8-4.500zM4 8.500l8 4.500 8-4.500M12 13v8',
  original: 'm12 3 7 2.500v6c0 4.500-3 7.500-7 9.500-4-2-7-5-7-9.500v-6zM8.700 12l2.300 2.300 4.300-4.600',
  devolver: 'M4 9h12.500a3.750 3.750 0 0 1 0 7.500H9M7.500 5.500 4 9l3.500 3.500',
  libro: 'M4 5c3-1 6-.5 8 1 2-1.500 5-2 8-1v14c-3-1-6-.5-8 1-2-1.500-5-2-8-1zM12 6v14M7 9.500c1 0 1.700.2 2.500.5M7 13c1 0 1.700.2 2.500.5M14.500 10c.8-.3 1.500-.5 2.500-.5M14.500 13.500c.8-.3 1.500-.5 2.500-.5',
  entregado: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM8.500 14l2.500 2.500 4.500-5',
};
export type NombreIcono = keyof typeof TRAZOS;

@Component({
  selector: 'n-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="trazo()" /></svg>`,
  styles: `:host { display: block; } svg { display: block; width: var(--icono, 24px); height: var(--icono, 24px); fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter; }`,
})
export class IconoComponent {
  readonly nombre = input.required<NombreIcono>();
  protected readonly trazo = computed(() => TRAZOS[this.nombre()]);
}
