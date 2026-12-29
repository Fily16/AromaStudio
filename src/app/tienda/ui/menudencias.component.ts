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
    ol { display: flex; flex-wrap: wrap; list-style: none; padding: 0; font-size: var(--n-t-chico); line-height: 1.2; }
    li { display: flex; align-items: center; min-height: 44px; }
    li + li::before { content: '/'; margin-inline: 9px; opacity: .55; }
    a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; text-decoration: underline; text-underline-offset: .2em; }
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
      <summary><span class="n-t3">{{ titulo() }}</span><i aria-hidden="true"></i></summary>
      <div class="cuerpo n-cuerpo"><ng-content /></div>
    </details>
  `,
  styles: `
    :host { display: block; border-bottom: 1px solid var(--n-linea); }
    summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 64px; padding-block: 14px; cursor: pointer; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    i { position: relative; flex: none; width: 20px; height: 20px; }
    i::before, i::after { content: ''; position: absolute; left: 0; right: 0; top: 9px; height: 2px; background: currentColor; transition: transform var(--n-medio) var(--n-pliegue); }
    i::after { transform: rotate(90deg); }
    [open] i::after { transform: none; }
    .cuerpo { padding: 2px 44px 26px 0; transform-origin: 50% 0; }
    [open] .cuerpo { animation: despliega var(--n-medio) var(--n-pliegue); }
    @keyframes despliega { from { transform: perspective(900px) rotateX(-50deg); opacity: 0; } }
    :host([data-chico]) summary { min-height: 52px; } :host([data-chico]) .n-t3 { font-size: 1.125rem; letter-spacing: -.01em; }
  `,
  host: { '[attr.data-chico]': 'chico() ? "" : null' },
})
export class AcordeonComponent {
  readonly titulo = input.required<string>();
  readonly grupo = input('');
  readonly abierto = input(false);
  readonly chico = input(false);
}
