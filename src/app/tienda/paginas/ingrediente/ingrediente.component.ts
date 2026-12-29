import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { BotonComponent, ImagenComponent, MigasComponent, TarjetaProductoComponent, TonoDirective, usarEncabezado, usarSeo } from '../../ui';
import { EscenaComponent } from '../../movimiento';

/** Bajo la lupa: el ingrediente de cerca (o los envases que lo llevan) y la frase exacta de cada ficha. */
@Component({
  selector: 'n-ingrediente',
  imports: [BotonComponent, EscenaComponent, ImagenComponent, MigasComponent, RouterLink, TarjetaProductoComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as i) {
      @if (macro(); as m) {
        <n-escena class="lente" [largo]="190">
          <n-imagen class="macro" [imagen]="m" encaje="cubrir" prioridad />
          <div class="placa"><n-migas [pasos]="migas()" /><h1>{{ i.nombre }}</h1>@if (i.texto) { <p class="n-cuerpo">{{ i.texto }}</p> }</div>
        </n-escena>
      } @else {
        <section class="cabeza">
          <n-migas class="n-marco" [pasos]="migas()" />
          <div class="lupa">@for (v of lista(); track v.clave) { <a class="columna" [routerLink]="v.ruta" [nTono]="v.tono" [attr.aria-label]="v.marca + ' ' + v.nombreCorto"><n-imagen [imagen]="v.imagen" alt="" prioridad apoyo="50% 100%" /></a> }</div>
          <div class="nombre n-marco"><h1>{{ i.nombre }}</h1>@if (i.texto) { <p class="n-cuerpo">{{ i.texto }}</p> }</div>
        </section>
      }
      @if (fotos(); as f) {
        <section class="fotos"><header class="n-marco"><h2 class="n-t2">{{ f.titulo }}</h2><p class="n-cuerpo">{{ f.texto }}</p></header>
          <ul [attr.aria-label]="f.titulo" tabindex="0">@for (x of f.items; track x.id) { <li><n-imagen [imagen]="x.imagen!" encaje="cubrir" /><span class="n-t3">{{ x.titulo }}</span></li> }</ul>
        </section>
      }

      @if (s('citas').visible && i.citas.length) {
        <section class="citas n-marco"><h2 class="n-t3">{{ s('citas').titulo }}</h2>
          <ul>@for (c of i.citas; track c.slug + c.frase) {
            <li><p class="n-t2">{{ c.frase }}</p><a [routerLink]="['/belleza', c.slug]"><i aria-hidden="true" [style.background]="tono(c.slug)"></i><span>{{ c.marca }} <b>{{ c.producto }}</b></span></a></li>
          }</ul>
        </section>
      }
      @if (s('productos').visible) {
        <section><h2 class="n-t2 n-marco titulo">{{ s('productos').titulo }}</h2>
          <div class="n-estante">@for (v of lista(); track v.clave) { <n-tarjeta [producto]="v" /> }</div>
        </section>
      }
      @if (s('otros').visible) {
        <section class="otros"><h2 class="n-t3">{{ s('otros').titulo }}</h2>
          <p class="n-t2">@for (o of otros(); track o.slug) { <a [routerLink]="['/ingrediente', o.slug]">{{ o.nombre }}</a>{{ $last ? '.' : ', ' }} }</p>
        </section>
      }
    } @else {
      <div class="n-marco falta"><h1 class="n-t1">No tenemos ese ingrediente</h1><p class="n-cuerpo">Ningún producto de la tienda dice llevarlo.</p><a nBoton routerLink="/ingredientes">Ver ingredientes</a></div>
    }
  `,
  styleUrl: './ingrediente.component.css',
})
export class IngredienteComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly actual = computed(() => this.catalogo.ingrediente(this.slug()));
  protected readonly macro = computed(() => { const i = this.actual(); return i?.imagen ?? null; });
  /** Fotos propias del ingrediente: una sección de la página con su mismo slug. */
  protected readonly fotos = computed(() => { const x = this.s(this.slug()); return x.visible && x.items.some((i) => i.imagen) ? x : null; });
  protected readonly lista = computed(() => this.catalogo.belleza().filter((v) => v.belleza!.ingredientesSlugs.includes(this.slug())));
  protected readonly otros = computed(() => this.catalogo.ingredientes().filter((i) => i.slug !== this.slug()).slice(0, 14));
  protected readonly migas = computed(() => [{ texto: 'Ingredientes', ruta: '/ingredientes' }, { texto: this.actual()?.nombre ?? '' }]);
  protected s(id: string) { return this.contenido.seccion('ingrediente', id); }
  protected tono(slug: string) { return this.catalogo.bellezaPorSlug(slug)?.tono ?? null; }
  constructor() {
    usarSeo('ingrediente', () => this.actual()?.nombre ?? '');
    const tema = usarEncabezado({ tono: '#F6F0EA' });
    effect(() => { this.slug(); tema({ tono: '#F6F0EA' }); });
  }
}
