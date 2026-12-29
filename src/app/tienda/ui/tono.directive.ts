import { Directive, computed, input } from '@angular/core';
import { tintaSobre } from './tono';

/** Da color a una sección: fija `--n-tono` y la letra legible sobre él. `<section [nTono]="v.tono">`. Sin tono, blanco. */
@Directive({ selector: '[nTono]', host: { '[style.--n-tono]': 'tono()', '[style.--n-tono-letra]': 'letra()' } })
export class TonoDirective {
  readonly nTono = input.required<string | null | undefined>();
  protected readonly tono = computed(() => this.nTono() || '#ffffff');
  protected readonly letra = computed(() => tintaSobre(this.tono()));
}
