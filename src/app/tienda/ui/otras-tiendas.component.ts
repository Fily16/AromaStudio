import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { compararTiendas, leerMercado, referenciaMercado } from '../nucleo/mercado';
import { montosEnteros, soles } from '../nucleo/texto';
import { VistaProducto } from '../nucleo/modelos';
import { conclusion, enOtrasTiendas, nosConviene, tiendas } from '../nucleo/tiendas';
import MERCADO from '../../../../public/contenido/precios-mercado.json';

const mercado = leerMercado(MERCADO);
const conDatos = ([clave, valores]: ReturnType<typeof conclusion>) => [clave, '', valores] as const;

/** «En otras tiendas de Perú suele costar S/ 90 (11 avisos vistos el 29/12/2026)», solo donde es verdad y a favor. (textos.otras_tiendas) */
@Component({
  selector: 'n-otras-tiendas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ref(); as r) { <p>{{ r.dice }} @if (r.aqui) { <a [routerLink]="[]" queryParamsHandling="preserve" fragment="comparar">{{ r.vistos }}</a> } @else { <a routerLink="/ayuda" fragment="otras-tiendas">{{ r.vistos }}</a> }</p> }`,
  styles: `:host { display: block; } p { margin-top: 10px; font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; } a { color: var(--n-gris); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }`,
})
export class OtrasTiendasComponent {
  readonly slug = input.required<string>();
  /** El nuestro de 1 unidad. */
  readonly precio = input.required<number | null>();
  private contenido = inject(ContenidoService);
  protected readonly ref = computed(() => {
    if (this.contenido.palanca('compararPrecio')) {
      const c = compararTiendas(tiendas, this.slug(), this.precio(), new Date());
      if (c && this.contenido.palanca('vuelta3') && nosConviene(c, this.precio()!)) return null;
      // Donde afuera suele costar menos, sin titular: solo el enlace a los avisos.
      return c && { dice: c.clase === 'rango' ? '' : montosEnteros(this.contenido.t(...conDatos(conclusion(c, this.precio()!)))), vistos: this.contenido.t(c.clase === 'rango' ? 'comparar_ver_otras' : c.avisos === 1 ? 'comparar_ver_uno' : 'comparar_ver', '', { n: c.avisos }), aqui: true };
    }
    const r = referenciaMercado(mercado, this.slug(), this.precio(), new Date());
    return r && { dice: montosEnteros(this.contenido.t('otras_tiendas', '', { monto: soles(r.mediana) })), vistos: this.contenido.t('otras_tiendas_vistos', '', { n: r.avisos, fecha: r.fecha }), aqui: false };
  });
}

/** Lo mismo en un renglón, para la tarjeta de una lista: «Otras tiendas: S/ 90». Con la misma regla y la misma caducidad. (textos.otras_tiendas_corto) */
@Component({
  selector: 'n-otras-tiendas-corto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  styles: `:host { display: block; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); } :host:empty { display: none; } @media (min-width: 1000px) { :host { font-size: .875rem; } }`,
})
export class OtrasTiendasCortoComponent {
  readonly producto = input.required<VistaProducto>();
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => {
    const v = this.producto(), corto = (m: number) => montosEnteros(this.contenido.t('otras_tiendas_corto', '', { monto: soles(m) }));
    if (this.contenido.palanca('compararPrecio')) {
      const c = enOtrasTiendas(v);
      if (c?.clase === 'menos') return corto(c.mediana);
      // Con 1 a 4 avisos se cuentan, y solo si todos cobran más.
      return c?.clase === 'pocos' && c.todosMas ? montosEnteros(this.contenido.t(c.avisos === 1 ? 'comparar_corto_uno' : 'comparar_corto', '', { n: c.avisos, de: soles(c.de) })) : '';
    }
    const r = v.belleza && referenciaMercado(mercado, v.belleza.slug, v.belleza.precios.unidad, new Date()); return r ? corto(r.mediana) : '';
  });
}
