import { ChangeDetectionStrategy, Component, booleanAttribute, computed, effect, input, signal } from '@angular/core';
import { ImagenEditable } from '../nucleo/modelos';
import { IMAGEN_RESPALDO } from '../nucleo/validar-contenido';
import { cdnImage } from '../../shared/img.util';

/**
 * Imagen editable del contenido, con versión de celular y respaldo neutro si falla.
 *   <n-imagen [imagen]="p.recorte" encaje="contener" />
 * `prioridad` solo para la imagen principal de la primera pantalla.
 */
@Component({
  selector: 'n-imagen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (imagen(); as i) {
      <picture>
        @if (!rota() && i.srcMovil) { <source media="(max-width: 700px)" [srcset]="url(i.srcMovil, 500)"> }
        <img [src]="rota() ? respaldo : url(i.src, 1200)" [alt]="alt() ?? i.alt" [attr.width]="i.ancho" [attr.height]="i.alto"
             [style.object-fit]="encaje() === 'cubrir' ? 'cover' : 'contain'" [style.object-position]="posicion()"
             [attr.loading]="prioridad() ? 'eager' : 'lazy'" [attr.fetchpriority]="prioridad() ? 'high' : null"
             (error)="rota.set(true)">
      </picture>
    }
  `,
  styles: `:host, picture { display: block; } picture { width: 100%; height: 100%; } img { display: block; width: 100%; height: 100%; max-width: none; }`,
})
export class ImagenComponent {
  readonly imagen = input.required<ImagenEditable | null | undefined>();
  readonly encaje = input<'contener' | 'cubrir'>('contener');
  /** Reemplaza el texto alternativo; '' si la imagen repite el texto de al lado. */
  readonly alt = input<string | null>(null);
  readonly prioridad = input(false, { transform: booleanAttribute });
  /** Dónde se apoya la imagen cuando no trae foco propio. */
  readonly apoyo = input('50% 50%');

  protected readonly respaldo = IMAGEN_RESPALDO;
  protected readonly rota = signal(false);
  protected readonly posicion = computed(() => this.imagen()?.foco ?? this.apoyo());

  constructor() { effect(() => { this.imagen()?.src; this.rota.set(false); }); }
  protected url(src: string, ancho: number): string { return cdnImage(src, ancho); }
}
