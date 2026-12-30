import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, signal } from '@angular/core';
import { FotoCliente, ClientesService } from '../nucleo/clientes.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EstrellasComponent } from './opiniones.component';

/**
 * Pedidos recibidos: fotos de compradores con su ciudad y lo que dijeron. Sin fotos ni opiniones, o con el interruptor apagado, no pinta nada.
 *   <n-clientes />                  portada: tira de fotos y 3 opiniones
 *   <n-clientes [slug]="b.slug" />  ficha: 3 fotos y 1 opinión, para que el envío siga cerca; primero las del mismo producto
 *   <n-clientes linea />            bolsa: una sola opinión
 */
@Component({
  selector: 'n-clientes',
  imports: [EstrellasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (linea()) {
      @if (opiniones()[0]; as o) { <p class="una"><n-estrellas [valor]="o.estrellas" /> «{{ o.texto }}» <span>{{ o.nombre }}, {{ o.ciudad }}</span></p> }
    } @else if (fotos().length || opiniones().length) {
      <section [attr.aria-labelledby]="id()">
        <h2 [class]="slug() ? 'n-t3' : 'n-t2'" [id]="id()">{{ t('clientes_titulo') }}</h2>
        @if (fotos().length) {
          <ul class="fotos" [class.tira]="!slug()" [attr.tabindex]="slug() ? null : 0" [attr.aria-label]="t('clientes_fotos')">
            @for (f of fotos(); track f.ruta) { <li><img [src]="f.ruta" [alt]="'Pedido recibido en ' + f.ciudad" width="3" height="4" loading="lazy" (error)="rota(f)"><p>{{ f.ciudad }}@if (!slug() && nombre(f.producto); as n) {<span>{{ n }}</span>}</p></li> }
          </ul>
        }
        @if (opiniones().length) {
          <ul class="dicen">@for (o of opiniones(); track $index) {
            <li><p><n-estrellas [valor]="o.estrellas" /> <b>{{ o.nombre }}</b>, {{ o.ciudad }}</p><p>{{ o.texto }}</p>@if (nombre(o.producto); as n) { <p class="compro">Compró: {{ n }}</p> }</li>
          }</ul>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; margin-block: 20px 22px; } :host([data-ficha]) { margin-bottom: 4px; } :host([data-linea]) { margin-block: 14px 0; } :host:empty { display: none; } ul { list-style: none; padding: 0; } p { line-height: 1.45; text-wrap: pretty; } n-estrellas { margin-right: 6px; }
    .fotos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; } .fotos p { margin-top: 6px; font-size: .875rem; line-height: 1.35; } .fotos span { display: block; color: var(--n-gris); }
    img { display: block; width: 100%; height: auto; aspect-ratio: 3 / 4; object-fit: cover; background: var(--n-foto); border-radius: var(--n-radio); }
    .tira { grid: auto / auto-flow 44%; gap: 10px; margin: 14px calc(-1 * var(--n-margen)) 0; padding-inline: var(--n-margen); overflow-x: auto; scroll-snap-type: x proximity; scroll-padding-inline: var(--n-margen); overscroll-behavior-x: contain; } .tira li { scroll-snap-align: start; }
    .dicen { display: grid; gap: 14px; margin-top: 16px; font-size: var(--n-t-chico); } .dicen li { padding-top: 14px; border-top: 1px solid var(--n-linea); } .dicen p + p { margin-top: 4px; } .compro, .una span { color: var(--n-gris); font-size: .875rem; } .una { font-size: var(--n-t-chico); }
    @media (min-width: 720px) { :host(:not([data-ficha], [data-linea])) { margin-block: 28px 40px; } .tira { grid: auto / auto-flow 23%; } :host(:not([data-ficha])) .dicen { grid-template-columns: repeat(3, 1fr); gap: 24px; } }
    @media (min-width: 1000px) { .tira { grid: auto / auto-flow 15.5%; gap: 14px; } }
  `,
  host: { '[attr.data-ficha]': "slug() ? '' : null", '[attr.data-linea]': "linea() ? '' : null" },
})
export class ClientesComponent {
  private clientes = inject(ClientesService);
  private contenido = inject(ContenidoService);
  readonly slug = input('');
  readonly linea = input(false, { transform: booleanAttribute });
  private readonly rotas = signal<string[]>([]);
  private readonly todo = computed(() => this.clientes.para(this.slug()));
  protected readonly fotos = computed(() => this.todo().fotos.filter((f) => !this.rotas().includes(f.ruta)).slice(0, this.slug() ? 3 : 8));
  protected readonly opiniones = computed(() => this.todo().opiniones.slice(0, this.slug() ? 1 : 3));
  protected readonly id = computed(() => (this.slug() ? 't-clientes-ficha' : 't-clientes'));
  /** Una foto que no carga se va: no queda un hueco gris. */
  protected rota(f: FotoCliente) { this.rotas.update((l) => [...l, f.ruta]); }
  protected nombre(producto: string) { return this.contenido.producto(producto)?.nombreCorto ?? producto; }
  protected t(clave: string) { return this.contenido.t(clave); }
}
