import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { FiltroLista, FiltrosCatalogo, ORDENES } from '../nucleo/filtros';
import { ListadoCatalogo, OpcionFaceta } from '../nucleo/catalogo.service';
import { leerPrecio } from '../nucleo/texto';
import { BotonComponent } from './boton.component';
import { HojaDirective } from './hoja.directive';
import { AcordeonComponent } from './menudencias.component';

interface Grupo { campo: FiltroLista; titulo: string; opciones: OpcionFaceta[]; activos: number }

/**
 * Panel de filtros (derecha en computadora, hoja completa en celular). Los cambios se aplican al instante.
 * Usa el `ListadoCatalogo` que la página declara en `providers`.
 *   <button (click)="abierto.set(true)">Filtros</button>
 *   <n-panel-filtros [(abierto)]="abierto" />
 */
@Component({
  selector: 'n-panel-filtros',
  imports: [AcordeonComponent, BotonComponent, HojaDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog [nHoja]="abierto()" (cerrada)="abierto.set(false)" aria-label="Filtros">
      @if (abierto()) {
        <header><h2 class="n-t3">Filtros</h2><button type="button" class="n-enlace" (click)="abierto.set(false)">Cerrar</button></header>
        <div class="cuerpo">
          <div class="tipo orden" role="group" aria-label="Ordenar por">
            <p>Ordenar por</p>
            @for (o of ordenes; track o.valor) { <button type="button" class="n-filtro" [attr.aria-pressed]="f().orden === o.valor" (click)="l.cambiar({ orden: o.valor })">{{ o.texto }}</button> }
          </div>
          @if (!soloPerfumes()) {
            <div class="tipo" role="group" aria-label="Tipo de producto">
              @for (o of tipos; track o.valor) { <button type="button" class="n-filtro" [attr.aria-pressed]="f().tipo === o.valor" (click)="l.cambiar({ tipo: o.valor })">{{ o.texto }}</button> }
            </div>
          }
          @for (g of grupos(); track g.campo) {
            <n-acordeon [titulo]="g.titulo + (g.activos ? ' (' + g.activos + ')' : '')" [abierto]="$first || g.activos > 0" [chico]="true">
              <div class="opciones">
                @for (o of g.opciones; track o.slug) {
                  <button type="button" class="n-filtro" [attr.aria-pressed]="o.activo" (click)="l.alternar(g.campo, o.slug)">{{ o.nombre }} <small>{{ o.total }}</small></button>
                }
              </div>
            </n-acordeon>
          }
          @if (conPerfumes()) {
            <n-acordeon titulo="Perfumes: para quién y cuándo" [abierto]="!!f().genero || !!f().ocasion" [chico]="true">
              <div class="opciones">
                @for (o of generos; track o.valor) { <button type="button" class="n-filtro" [attr.aria-pressed]="f().genero === o.valor" (click)="l.cambiar({ genero: f().genero === o.valor ? null : o.valor })">{{ o.texto }}</button> }
                @for (o of ocasiones; track o.valor) { <button type="button" class="n-filtro" [attr.aria-pressed]="f().ocasion === o.valor" (click)="l.cambiar({ ocasion: f().ocasion === o.valor ? null : o.valor })">{{ o.texto }}</button> }
              </div>
              <label class="nota">Nota que buscas <input class="n-campo" type="text" [value]="f().nota" (change)="l.cambiar({ nota: $any($event.target).value })" placeholder="vainilla, oud…"></label>
            </n-acordeon>
            <n-acordeon titulo="Perfumes: entrega" [abierto]="f().disponibilidad !== 'todas'" [chico]="true">
              <div class="opciones">@for (o of entregas; track o.valor) { <button type="button" class="n-filtro" [attr.aria-pressed]="f().disponibilidad === o.valor" (click)="l.cambiar({ disponibilidad: f().disponibilidad === o.valor ? 'todas' : o.valor })">{{ o.texto }}</button> }</div>
            </n-acordeon>
          }
          <n-acordeon titulo="Precio por unidad" [abierto]="f().precioMin !== null || f().precioMax !== null" [chico]="true">
            <div class="precio">
              <label>Desde S/ <input class="n-campo" inputmode="decimal" [value]="f().precioMin ?? ''" (change)="l.cambiar({ precioMin: precio($event) })"></label>
              <label>Hasta S/ <input class="n-campo" inputmode="decimal" [value]="f().precioMax ?? ''" (change)="l.cambiar({ precioMax: precio($event) })"></label>
            </div>
          </n-acordeon>
        </div>
        <footer>
          <button type="button" class="n-enlace" [disabled]="!l.activos()" (click)="l.limpiar()">Quitar filtros</button>
          <button nBoton type="button" (click)="abierto.set(false)">Ver {{ l.total() }} {{ l.total() === 1 ? 'producto' : 'productos' }}</button>
        </footer>
      }
    </dialog>
  `,
  styles: `
    dialog { margin: 0 0 0 auto; padding: 0; border: 0; width: min(440px, 100vw); max-width: none; height: 100dvh; max-height: none; background: #fff; color: var(--n-tinta); }
    dialog[open] { display: grid; grid-template-rows: auto 1fr auto; }
    dialog::backdrop { background: #30302466; }
    header, footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 20px; border-bottom: 1px solid var(--n-linea); }
    header { min-height: 56px; }
    footer { border: 0; border-top: 1px solid var(--n-linea); padding-block: 12px calc(12px + env(safe-area-inset-bottom, 0px)); }
    .n-enlace:disabled { color: var(--n-gris); text-decoration: none; cursor: default; }
    .cuerpo { overflow-y: auto; padding: 16px 20px 32px; overscroll-behavior: contain; }
    .opciones, .tipo { display: flex; flex-wrap: wrap; gap: 8px; } .tipo { padding-bottom: 16px; } .orden p { flex-basis: 100%; font-weight: 600; } @media (min-width: 720px) { .orden { display: none; } }
    label { display: block; font-size: var(--n-t-chico); } input { margin-top: 4px; }
    .precio { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .nota { margin-top: 16px; }
  `,
})
export class PanelFiltrosComponent {
  readonly abierto = model(false);
  /** Cuando la página ya es solo de perfumes o de una categoría. */
  readonly soloPerfumes = input(false);
  /** Grupos que la página no debe ofrecer (ej. ['categorias'] en /categoria/serums). */
  readonly ocultar = input<FiltroLista[]>([]);
  protected readonly l = inject(ListadoCatalogo);
  protected readonly f = this.l.filtros;
  protected readonly conPerfumes = computed(() => this.soloPerfumes() || this.f().tipo === 'perfume');

  protected readonly ordenes = ORDENES;
  protected readonly tipos: { valor: FiltrosCatalogo['tipo']; texto: string }[] = [{ valor: 'todo', texto: 'Todo' }, { valor: 'belleza', texto: 'Cuidado de la piel' }, { valor: 'perfume', texto: 'Perfumes' }];
  protected readonly generos: { valor: NonNullable<FiltrosCatalogo['genero']>; texto: string }[] = [{ valor: 'women', texto: 'Mujer' }, { valor: 'men', texto: 'Hombre' }, { valor: 'unisex', texto: 'Unisex' }];
  protected readonly ocasiones: { valor: NonNullable<FiltrosCatalogo['ocasion']>; texto: string }[] = [{ valor: 'dia', texto: 'Día' }, { valor: 'noche', texto: 'Noche' }, { valor: 'versatil', texto: 'Versátil' }];
  protected readonly entregas: { valor: FiltrosCatalogo['disponibilidad']; texto: string }[] = [{ valor: 'inmediata', texto: 'Entrega inmediata' }, { valor: 'encargo', texto: 'Por encargo' }, { valor: 'promos', texto: 'Promociones' }];

  protected readonly grupos = computed<Grupo[]>(() => {
    const x = this.l.facetas();
    const orden: [FiltroLista, string][] = [['categorias', 'Categoría'], ['pasos', 'Paso de la rutina'], ['texturas', 'Textura'],
      ['ingredientes', 'Ingrediente'], ['marcas', 'Marca'], ['familias', 'Familia olfativa'], ['estaciones', 'Estación']];
    return orden.filter(([c]) => !this.ocultar().includes(c))
      .map(([campo, titulo]) => ({ campo, titulo, opciones: x[campo], activos: x[campo].filter((o) => o.activo).length }))
      .filter((g) => g.opciones.length > 1 || g.activos);
  });
  protected precio(ev: Event): number | null { return leerPrecio((ev.target as HTMLInputElement).value); }
}

/** Filtros puestos, cada uno con su forma de quitarlo. */
@Component({
  selector: 'n-filtros-activos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (l.etiquetas().length) {
      <ul>
        @for (e of l.etiquetas(); track e.grupo + e.nombre) { <li><button type="button" class="n-filtro" (click)="e.quitar()" [attr.aria-label]="'Quitar filtro ' + e.nombre">{{ e.nombre }}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg></button></li> }
        <li><button type="button" class="n-enlace" (click)="l.limpiar()">Quitar todos</button></li>
      </ul>
    }
  `,
  styles: `
    ul { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; list-style: none; padding: 0; }
    .n-filtro { background: var(--n-papel); border-color: var(--n-papel); } .n-enlace { margin-left: 6px; font-size: var(--n-t-chico); }
  `,
})
export class FiltrosActivosComponent { protected readonly l = inject(ListadoCatalogo); }
