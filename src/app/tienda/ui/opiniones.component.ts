import { ChangeDetectionStrategy, Component, DOCUMENT, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, startWith, switchMap } from 'rxjs';
import { Opiniones, OpinionesService, mesOpinion, nota } from '../nucleo/opiniones.service';

const TRAZO = 'm10 1.500 2.600 5.400 5.900.800-4.300 4.100 1.100 5.900L10 14.900l-5.300 2.800 1.100-5.900L1.500 7.700l5.900-.8z';

/** Estrellas de una nota real, de 1 a 5. Nunca se usa sin una opinión detrás. */
@Component({
  selector: 'n-estrellas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (i of lista(); track i) { <svg viewBox="0 0 20 20" aria-hidden="true"><path [attr.d]="trazo" /><path class="llena" [attr.d]="trazo" [style.clip-path]="'inset(0 ' + (100 - parte(i)) + '% 0 0)'" /></svg> }
  `,
  styles: `
    :host { display: inline-flex; gap: 2px; vertical-align: -.14em; } svg { width: 1.0625em; height: 1.0625em; }
    path { fill: none; stroke: var(--n-borde); stroke-width: 1; } .llena { fill: var(--n-tinta); stroke: var(--n-tinta); }
  `,
  host: { role: 'img', '[attr.aria-label]': 'dicho()' },
})
export class EstrellasComponent {
  readonly valor = input.required<number>();
  protected readonly trazo = TRAZO;
  /** 1 para dibujar una sola (al elegir la nota). */
  readonly cuantas = input(5);
  protected readonly lista = computed(() => [1, 2, 3, 4, 5].slice(0, this.cuantas()));
  protected readonly dicho = computed(() => `${nota(this.valor())} de 5 estrellas`);
  protected parte(i: number) { return Math.round(Math.min(1, Math.max(0, this.valor() - i + 1)) * 100); }
}

/** «4,7 · 23 opiniones», junto a la marca, con salto al bloque. Va en un renglón que ya existe: al llegar no mueve nada. */
@Component({
  selector: 'n-opiniones-corto',
  imports: [EstrellasComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (datos(); as d) { <a [routerLink]="[]" queryParamsHandling="preserve" fragment="opiniones"><n-estrellas [valor]="d.average" /> {{ nota(d.average) }} <span>({{ d.count }}<span class="n-solo-lector"> {{ d.count === 1 ? 'opinión' : 'opiniones' }}</span>)</span></a> }`,
  styles: `a { display: inline-block; padding: 13px 0; margin: -13px 0; color: inherit; font-size: var(--n-t-chico); text-decoration: none; } a:hover { text-decoration: underline; text-underline-offset: .25em; }`,
})
export class OpinionesCortoComponent {
  private opiniones = inject(OpinionesService);
  readonly slug = input<string>();
  readonly productId = input<number | null>();
  protected readonly nota = nota;
  protected readonly datos = pedir(this.opiniones, () => (this.slug() || this.productId() ? { slug: this.slug(), productId: this.productId() } : null));
}

/**
 * Opiniones de compradores, de la más nueva a la más vieja, tal como las da el servidor. Sin opiniones no se pinta nada.
 *   <n-opiniones [slug]="b.slug" [nombre]="…" />   ficha   ·   <n-opiniones tienda />   Nosotros
 *   <n-opiniones tienda corto />                   portada: la nota y las 3 últimas, con enlace a todas
 */
@Component({
  selector: 'n-opiniones',
  imports: [EstrellasComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (datos(); as d) {
      <section id="opiniones" aria-labelledby="t-opiniones">
        <div class="cabeza">
          <h2 class="n-t2" id="t-opiniones">Opiniones de compradores</h2>
          <p class="nota"><b class="n-cifra">{{ nota(d.average) }}</b> <n-estrellas [valor]="d.average" /> <span>{{ d.count }} {{ d.count === 1 ? 'opinión' : 'opiniones' }}</span></p>
          @if (!corto() && d.count > 4) {
            <dl>@for (s of cinco; track s) { <div><dt>{{ s }}<span class="n-solo-lector"> {{ s === 1 ? 'estrella' : 'estrellas' }}</span></dt><dd><i aria-hidden="true"><b [style.width.%]="100 * (d.stars[s] || 0) / d.count"></b></i>{{ d.stars[s] || 0 }}</dd></div> }</dl>
          }
          <p class="regla">Solo opina quien compró. Publicamos las buenas y las malas.</p>
        </div>
        <ul>
          @for (o of vistas(); track o.id) {
            <li>
              <p class="quien"><n-estrellas [valor]="o.rating" /> <b>{{ o.name }}</b>@if (o.place) {, {{ o.place }}}<span>{{ mes(o.month) }}</span></p>
              <p class="dice">{{ o.text }}</p>
              @if (tienda() && o.bought) { <p class="compro">Compró: @if (o.productSlug) { <a [routerLink]="['/belleza', o.productSlug]">{{ o.bought }}</a> } @else if (o.productId) { <a [routerLink]="['/producto', o.productId]">{{ o.bought }}</a> } @else { {{ o.bought }} }</p> }
              @if (o.reply) { <p class="responde"><b>Respuesta de Nurevia:</b> {{ o.reply }}</p> }
            </li>
          }
        </ul>
        @if (corto()) { @if (d.count > 3) { <a class="n-enlace" routerLink="/nosotros" fragment="opiniones">Ver las {{ d.count }} opiniones</a> } }
        @else if (d.reviews.length > cuantas()) { <button type="button" class="n-enlace" (click)="cuantas.set(100)">Ver más opiniones</button> }
      </section>
    }
  `,
  styles: `
    :host { display: block; } :host:empty { display: none; } p { line-height: 1.45; }
    .cabeza { display: grid; gap: 8px; align-content: start; } .nota { display: flex; align-items: baseline; gap: 8px; font-size: 1.0625rem; } .nota b { font-size: 1.375rem; } .nota span, .regla, .quien span, .compro { color: var(--n-gris); font-size: .875rem; }
    dl { display: grid; gap: 2px; max-width: 320px; font-size: .875rem; } dl div { display: grid; grid-template-columns: 14px 1fr; } dd { display: grid; grid-template-columns: 1fr 26px; gap: 10px; align-items: center; text-align: right; }
    dd i { height: 6px; background: var(--n-linea); } dd i b { display: block; height: 100%; background: var(--n-tinta); }
    ul { list-style: none; padding: 0; margin-top: 14px; } li { padding-block: 16px; border-top: 1px solid var(--n-linea); max-width: 68ch; }
    .quien n-estrellas { margin-right: 8px; } .quien span { display: block; margin-top: 2px; } .dice { margin-top: 6px; overflow-wrap: anywhere; } .compro { margin-top: 6px; } .compro a { color: inherit; }
    .responde { margin-top: 10px; padding-left: 12px; border-left: 2px solid var(--n-linea); font-size: var(--n-t-chico); } button { font: inherit; }
    section { scroll-margin-top: calc(var(--n-encabezado-h) + 16px); }
    @media (min-width: 900px) { section { display: grid; grid-template-columns: 4fr 8fr; gap: 0 24px; } ul { margin-top: 0; } section > .n-enlace { grid-column: 2; justify-self: start; } }
  `,
})
export class OpinionesComponent {
  private opiniones = inject(OpinionesService);
  private doc = inject(DOCUMENT);
  readonly slug = input<string>();
  readonly productId = input<number | null>();
  readonly tienda = input(false, { transform: (x: unknown) => x === '' || !!x });
  readonly corto = input(false, { transform: (x: unknown) => x === '' || !!x });
  /** Nombre del producto, para los buscadores: su nota se escribe en datos estructurados solo si hay opiniones. */
  readonly nombre = input('');
  protected readonly nota = nota;
  protected readonly mes = mesOpinion;
  protected readonly cinco = [5, 4, 3, 2, 1];
  protected readonly datos = pedir(this.opiniones, () => (this.tienda() ? {} : this.slug() || this.productId() ? { slug: this.slug(), productId: this.productId() } : null));
  protected readonly cuantas = linkedSignal<Opiniones | null, number>({ source: this.datos, computation: () => 3 });
  protected readonly vistas = computed(() => this.datos()?.reviews.slice(0, this.corto() ? 3 : this.cuantas()) ?? []);

  constructor() {
    effect((alSalir) => {
      const d = this.datos(), name = this.nombre();
      if (!d || !name || this.tienda()) return;
      const s = this.doc.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name, aggregateRating: { '@type': 'AggregateRating', ratingValue: d.average, reviewCount: d.count, bestRating: 5, worstRating: 1 } });
      this.doc.head.append(s);
      alSalir(() => s.remove());
    });
    // Llegó con «#opiniones» en la dirección (o tocó la nota) antes de que hubiera bloque: se baja a él cuando aparece.
    let bajo = false;
    effect(() => {
      if (!this.datos() || bajo || this.corto() || this.doc.location.hash !== '#opiniones') return;
      bajo = true;
      setTimeout(() => this.doc.getElementById('opiniones')?.scrollIntoView?.());
    });
  }
}

function pedir(s: OpinionesService, de: () => Parameters<OpinionesService['de']>[0] | null) {
  return toSignal(toObservable(computed(de, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) })).pipe(switchMap((q) => (q ? s.de(q).pipe(startWith(null)) : of(null)))), { initialValue: null });
}
