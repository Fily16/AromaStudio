import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { elegir } from '../../../nucleo/elegir';
import { VistaProducto } from '../../../nucleo/modelos';
import { PielService } from '../../../nucleo/piel.service';
import { paraPiel } from '../../frase';

/** «S/ 148.00 por 100 ml» o «S/ 35.56 por 10 g», para comparar envases distintos; '' si el tamaño no se entiende. */
export function porMedida({ precio, tamano }: Pick<VistaProducto, 'precio' | 'tamano'>): string {
  const m = /^(\d+(?:[.,]\d+)?)\s*(ml|g)$/i.exec(tamano.trim()), n = m ? parseFloat(m[1].replace(',', '.')) : 0;
  const de = m?.[2].toLowerCase() === 'g' ? 10 : 100;
  return n && precio.valor ? `S/\u00a0${((precio.valor / n) * de).toFixed(2)} por ${de}\u00a0${m![2].toLowerCase()}` : '';
}

/** «¿Cuál elegir?»: los de una categoría, uno por renglón, con lo que los separa. Todo sale de sus fichas (belleza.json → distinto). */
@Component({
  selector: 'n-comparar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (v of productos(); track v.clave) {
        <li>
          @if (v.clave === empieza()) { <p class="marca">{{ marca() }}</p> }
          <a [routerLink]="v.ruta"><b>{{ v.tipoProducto }}</b><span>{{ v.marca }} {{ v.nombreCorto }}</span></a>
          <p>{{ v.belleza!.distinto }}</p>
          <p class="piel">{{ piel(v) }}</p>
          <p class="precio"><b>{{ v.precio.texto }}</b><span>{{ v.tamano }}</span><span>{{ porMedida(v) }}</span></p>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    ul { list-style: none; margin: 14px 0 6px; padding: 0; border-bottom: 1px solid var(--n-linea); font-size: var(--n-t-chico); line-height: 1.4; }
    li { display: grid; grid-template-columns: 1fr auto; gap: 2px 16px; padding-block: 12px; border-top: 1px solid var(--n-linea); }
    a { min-height: 44px; color: inherit; text-decoration: none; } a b { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .2em; }
    b { font-weight: 600; } a b, a span, .precio b, .precio span { display: block; } span, .piel { color: var(--n-gris); font-size: .875rem; }
    .marca { font-weight: 600; } p { text-wrap: pretty; } li p:not(.precio) { grid-column: 1; } li p.marca { grid-column: 1 / -1; } .precio { grid-column: 2; grid-row: 1; text-align: right; font-variant-numeric: tabular-nums; } .marca ~ .precio { grid-row: 2; }
    @media (min-width: 1000px) {
      li { grid-template-columns: 1.3fr 2fr 1.1fr 7.5em; gap: 24px; padding-block: 14px; } li p:not(.precio), .precio { grid-column: auto; grid-row: auto; } li p.marca { grid-column: 1 / -1; margin-bottom: -20px; } .marca ~ .precio { grid-row: auto; }
    }
  `,
})
export class CompararComponent {
  readonly productos = input.required<VistaProducto[]>();
  private contenido = inject(ContenidoService);
  private tuPiel = inject(PielService);
  /** El que se recomienda de esta categoría a quien no sabe cuál; '' si está apagado o ninguno sirve a todas las pieles. (palancas.ayudaElegir) */
  protected readonly empieza = computed(() => (this.contenido.palanca('ayudaElegir') && elegir(this.productos(), this.tuPiel.piel(), this.productos()[0]?.categoria ?? '', true)?.v.clave) || '');
  protected readonly marca = computed(() => this.contenido.seccion('catalogo', 'elegir').textos['marca'] ?? '');
  protected readonly porMedida = porMedida;
  protected piel(v: VistaProducto) { return paraPiel(v.belleza?.piel ?? []) || 'Su ficha no dice para qué piel'; }
}
