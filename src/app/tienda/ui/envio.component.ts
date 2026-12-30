import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { montosEnteros } from '../nucleo/texto';

/**
 * Cuánto cuesta el envío, en una frase corta (tienda.json → textos.envio). Va cerca del precio y del botón de compra.
 *   <n-envio />
 */
@Component({
  selector: 'n-envio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: `:host { display: block; text-wrap: pretty; } :host:empty { display: none; }`,
})
export class EnvioComponent {
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => montosEnteros(this.contenido.t('envio', '')));
}
