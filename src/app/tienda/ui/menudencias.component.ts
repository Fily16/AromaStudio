import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Miga { texto: string; ruta?: string | (string | number)[]; parametros?: Record<string, string> }

/** Camino de vuelta: <n-migas [pasos]="[{texto:'Catálogo', ruta:'/catalogo'}, {texto:'Sérums'}]" />. El último es la página actual. */
@Component({
  selector: 'n-migas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Estás en">
      <ol>
        @for (m of pasos(); track $index) {
          <li>@if (m.ruta && !$last) { <a [routerLink]="m.ruta" [queryParams]="m.parametros">{{ m.texto }}</a> } @else { <span [attr.aria-current]="$last ? 'page' : null">{{ m.texto }}</span> }</li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol { display: flex; list-style: none; padding: 0; font-size: var(--n-t-minimo); line-height: 1.3; color: var(--n-gris); }
    li { display: flex; align-items: center; min-height: 44px; white-space: nowrap; } li:last-child { min-width: 0; } li:last-child span { overflow: hidden; text-overflow: ellipsis; }
    li + li::before { content: '/'; margin-inline: 8px; }
    a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; } a:hover { color: var(--n-tinta); text-decoration: underline; text-underline-offset: .25em; }
  `,
})
export class MigasComponent { readonly pasos = input.required<Miga[]>(); }

/**
 * Pregunta que se despliega (funciona sin JS). `grupo` igual en varias = solo una abierta a la vez.
 *   <n-acordeon titulo="¿Puedo mezclar productos?" grupo="ayuda">Sí. …</n-acordeon>
 */
@Component({
  selector: 'n-acordeon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details [attr.name]="grupo() || null" [open]="abierto()">
      <summary><span>{{ titulo() }}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 5.500 5 5 5-5" /></svg></summary>
      <div class="cuerpo n-cuerpo"><ng-content /></div>
    </details>
  `,
  styles: `
    :host { display: block; border-top: 1px solid var(--linea, var(--n-linea)); } :host(:last-of-type) { border-bottom: 1px solid var(--linea, var(--n-linea)); }
    summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 60px; padding-block: 14px; font-weight: 600; font-size: 1.0625rem; line-height: 1.35; cursor: pointer; list-style: none; }
    summary::-webkit-details-marker { display: none; } summary:hover span { text-decoration: underline; text-underline-offset: .25em; text-decoration-thickness: 1px; }
    svg { flex: none; width: 16px; height: 16px; margin-right: 4px; fill: none; stroke: currentColor; stroke-width: 1.5; transition: transform var(--n-medio) var(--n-salida); }
    [open] svg { transform: rotate(180deg); }
    .cuerpo { padding: 0 36px 20px 0; }
    :host([data-chico]) summary { min-height: 52px; padding-block: 10px; font-size: 1rem; } :host([data-chico]) .cuerpo { padding-bottom: 16px; font-size: var(--n-t-chico); }
  `,
  host: { '[attr.data-chico]': 'chico() ? "" : null' },
})
export class AcordeonComponent {
  readonly titulo = input.required<string>();
  readonly grupo = input('');
  readonly abierto = input(false);
  readonly chico = input(false);
}
