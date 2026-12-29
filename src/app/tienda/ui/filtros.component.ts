import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { FiltroLista, FiltrosCatalogo } from '../nucleo/filtros';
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
        <header><h2 class="n-t2">Filtros</h2><button type="button" (click)="abierto.set(false)">Cerrar</button></header>
        <div class="cuerpo">
          @if (!soloPerfumes()) {
            <div class="tipo" role="group" aria-label="Tipo de producto">
              @for (o of tipos; track o.valor) { <button type="button" [attr.aria-pressed]="f().tipo === o.valor" (click)="l.cambiar({ tipo: o.valor })">{{ o.texto }}</button> }
            </div>
          }
          @for (g of grupos(); track g.campo) {
            <n-acordeon [titulo]="g.titulo + (g.activos ? ' (' + g.activos + ')' : '')" [abierto]="$first || g.activos > 0" [chico]="true">
              <div class="opciones">
                @for (o of g.opciones; track o.slug) {
                  <button type="button" [attr.aria-pressed]="o.activo" (click)="l.alternar(g.campo, o.slug)">{{ o.nombre }} <small>{{ o.total }}</small></button>
                }
              </div>
            </n-acordeon>
          }
          @if (conPerfumes()) {
            <n-acordeon titulo="Perfumes: para quién y cuándo" [abierto]="!!f().genero || !!f().ocasion" [chico]="true">
              <div class="opciones">
                @for (o of generos; track o.valor) { <button type="button" [attr.aria-pressed]="f().genero === o.valor" (click)="l.cambiar({ genero: f().genero === o.valor ? null : o.valor })">{{ o.texto }}</button> }
                @for (o of ocasiones; track o.valor) { <button type="button" [attr.aria-pressed]="f().ocasion === o.valor" (click)="l.cambiar({ ocasion: f().ocasion === o.valor ? null : o.valor })">{{ o.texto }}</button> }
              </div>
              <label class="nota">Nota que buscas <input type="text" [value]="f().nota" (change)="l.cambiar({ nota: $any($event.target).value })" placeholder="vainilla, oud…"></label>
            </n-acordeon>
            <n-acordeon titulo="Perfumes: entrega" [abierto]="f().disponibilidad !== 'todas'" [chico]="true">
              <div class="opciones">@for (o of entregas; track o.valor) { <button type="button" [attr.aria-pressed]="f().disponibilidad === o.valor" (click)="l.cambiar({ disponibilidad: f().disponibilidad === o.valor ? 'todas' : o.valor })">{{ o.texto }}</button> }</div>
            </n-acordeon>
          }
          <n-acordeon titulo="Precio por unidad" [abierto]="f().precioMin !== null || f().precioMax !== null" [chico]="true">
            <div class="precio">
              <label>Desde S/ <input inputmode="decimal" [value]="f().precioMin ?? ''" (change)="l.cambiar({ precioMin: precio($event) })"></label>
              <label>Hasta S/ <input inputmode="decimal" [value]="f().precioMax ?? ''" (change)="l.cambiar({ precioMax: precio($event) })"></label>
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
    dialog { margin: 0 0 0 auto; padding: 0; border: 0; width: min(480px, 100vw); max-width: none; height: 100dvh; max-height: none; background: #fff; color: var(--n-tinta); }
    dialog[open] { display: grid; grid-template-rows: auto 1fr auto; animation: entra var(--n-medio) var(--n-salida); }
    @keyframes entra { from { transform: translateX(16%); opacity: 0; } }
    dialog::backdrop { background: #30302480; }
    header, footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 22px; }
    header button { min-height: 44px; border: 0; background: none; color: inherit; font: inherit; font-weight: 560; cursor: pointer; }
    footer { border-top: 2px solid var(--n-tinta); padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px)); }
    footer .n-enlace { font: inherit; cursor: pointer; } footer .n-enlace:disabled { opacity: .45; cursor: default; }
    .cuerpo { overflow-y: auto; padding: 0 22px 30px; overscroll-behavior: contain; }
    .opciones, .tipo { display: flex; flex-wrap: wrap; gap: 6px; }
    .tipo { padding-bottom: 10px; }
    .opciones button, .tipo button { min-height: 44px; padding: 0 14px; border: 1.5px solid var(--n-tinta); background: none; color: inherit; font: 500 1rem/1 var(--n-letra); cursor: pointer; }
    [aria-pressed='true'] { background: var(--n-tinta) !important; color: var(--n-papel) !important; }
    small { font-size: var(--n-t-minimo); opacity: .75; margin-left: 4px; }
    input { min-height: 44px; border: 0; border-bottom: 2px solid var(--n-tinta); border-radius: 0; font: 560 1.125rem/1 var(--n-letra); color: inherit; background: none; padding: 0 2px; width: 100%; }
    .precio { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; } .nota { display: block; margin-top: 16px; }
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

  protected readonly tipos: { valor: FiltrosCatalogo['tipo']; texto: string }[] = [{ valor: 'todo', texto: 'Todo' }, { valor: 'belleza', texto: 'Cuidado de la piel' }, { valor: 'perfume', texto: 'Perfumes' }];
  protected readonly generos: { valor: NonNullable<FiltrosCatalogo['genero']>; texto: string }[] = [{ valor: 'women', texto: 'Mujer' }, { valor: 'men', texto: 'Hombre' }, { valor: 'unisex', texto: 'Unisex' }];
  protected readonly ocasiones: { valor: NonNullable<FiltrosCatalogo['ocasion']>; texto: string }[] = [{ valor: 'dia', texto: 'Día' }, { valor: 'noche', texto: 'Noche' }, { valor: 'versatil', texto: 'Versátil' }];
  protected readonly entregas: { valor: FiltrosCatalogo['disponibilidad']; texto: string }[] = [{ valor: 'inmediata', texto: 'Entrega inmediata' }, { valor: 'encargo', texto: 'Por encargo' }, { valor: 'promos', texto: 'Promociones' }];

  protected readonly grupos = computed<Grupo[]>(() => {
    const x = this.l.facetas();
    const orden: [FiltroLista, string][] = [['categorias', 'Categoría'], ['pasos', 'Paso de la rutina'], ['pieles', 'Tipo de piel'], ['texturas', 'Textura'],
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
        @for (e of l.etiquetas(); track e.grupo + e.nombre) { <li><button type="button" (click)="e.quitar()" [attr.aria-label]="'Quitar filtro ' + e.nombre">{{ e.nombre }}<i aria-hidden="true"></i></button></li> }
        <li><button type="button" class="n-enlace" (click)="l.limpiar()">Quitar todos</button></li>
      </ul>
    }
  `,
  styles: `
    ul { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; list-style: none; padding: 0; }
    button { font: 500 var(--n-t-chico)/1 var(--n-letra); cursor: pointer; color: inherit; }
    button:not(.n-enlace) { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px; border: 0; background: var(--n-papel); }
    .n-enlace { margin-left: 6px; } i { position: relative; width: 12px; height: 12px; }
    i::before, i::after { content: ''; position: absolute; inset: 5px 0 auto; height: 2px; background: currentColor; transform: rotate(45deg); } i::after { transform: rotate(-45deg); }
  `,
})
export class FiltrosActivosComponent { protected readonly l = inject(ListadoCatalogo); }
