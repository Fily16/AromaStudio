import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { leerMercado, referenciaMercado } from '../nucleo/mercado';
import { montosEnteros, soles } from '../nucleo/texto';
import MERCADO from '../../../../public/contenido/precios-mercado.json';

const mercado = leerMercado(MERCADO);

/** «En otras tiendas de Perú suele costar S/ 90 (11 avisos vistos el 29/12/2026)», solo donde es verdad y a favor. (textos.otras_tiendas) */
@Component({
  selector: 'n-otras-tiendas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ref(); as r) { <p>{{ r.dice }} <a routerLink="/ayuda" fragment="otras-tiendas">{{ r.vistos }}</a></p> }`,
  styles: `:host { display: block; } p { margin-top: 10px; font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; } a { color: var(--n-gris); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }`,
})
export class OtrasTiendasComponent {
  readonly slug = input.required<string>();
  /** El nuestro de 1 unidad. */
  readonly precio = input.required<number | null>();
  private contenido = inject(ContenidoService);
  protected readonly ref = computed(() => {
    const r = referenciaMercado(mercado, this.slug(), this.precio(), new Date());
    return r && { dice: montosEnteros(this.contenido.t('otras_tiendas', '', { monto: soles(r.mediana) })), vistos: this.contenido.t('otras_tiendas_vistos', '', { n: r.avisos, fecha: r.fecha }) };
  });
}
