import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';

/**
 * «¿No sabes qué piel tienes?» plegado en la ficha: los mismos pasos del filtro «Tu piel» (tienda.json → catalogo/piel,
 * `guia_titulo`, `guia_1`, `guia_2`, `guia_3` y `guia_nota`). Sin esos textos no ocupa espacio.
 */
@Component({
  selector: 'n-guia-piel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pasos().length) {
      <details><summary>{{ titulo() }}</summary><ol>@for (p of pasos(); track p) { <li>{{ p }}</li> }</ol>@if (s().textos['guia_nota']; as n) { <p>{{ n }}</p> }</details>
    }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.45; }
    summary { width: fit-content; padding-block: 12px; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; cursor: pointer; }
    ol { padding-left: 1.2em; } li + li { margin-top: 6px; } p { margin-top: 8px; color: var(--n-gris); } details[open] { padding-bottom: 10px; }
  `,
})
export class GuiaPielComponent {
  private contenido = inject(ContenidoService);
  protected readonly s = computed(() => this.contenido.seccion('catalogo', 'piel'));
  protected readonly titulo = computed(() => this.contenido.t('guia_piel'));
  protected readonly pasos = computed(() => { const t = this.s().textos; return t['guia_titulo'] ? ['guia_1', 'guia_2', 'guia_3'].map((k) => t[k]).filter(Boolean) : []; });
}
